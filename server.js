"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
loadDotEnv(path.join(ROOT_DIR, ".env"));

const PORT = Number(process.env.PORT || 4545);
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getApiKey(reqKey) {
  const candidate = String(reqKey || process.env.GEMINI_API_KEY || "").trim();
  return candidate && candidate !== "your_gemini_api_key_here" ? candidate : "";
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON request body"));
      }
    });
    req.on("error", reject);
  });
}

async function callGemini({ prompt, responseSchema, temperature = 0.7, apiKey, model }) {
  const key = getApiKey(apiKey);
  if (!key) {
    const err = new Error("Gemini API key is not configured.");
    err.status = 400;
    throw err;
  }

  const chosenModel = model || DEFAULT_MODEL;
  const modelsToTry = Array.from(new Set([chosenModel, ...FALLBACK_MODELS]));

  let lastErr = null;
  for (const m of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature
      }
    };
    if (responseSchema) {
      body.generationConfig.responseMimeType = "application/json";
      body.generationConfig.responseSchema = responseSchema;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timer);

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg = data?.error?.message || `Gemini HTTP ${response.status}`;
        lastErr = new Error(msg);
        lastErr.status = response.status;
        if ([404, 429, 500, 502, 503, 504].includes(response.status)) continue;
        throw lastErr;
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }

      return { text, modelUsed: m };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (err.name === "AbortError") {
        lastErr = new Error("Gemini request timed out.");
        lastErr.status = 504;
        continue;
      }
      if ([404, 429, 500, 502, 503, 504].includes(err.status)) continue;
      break;
    }
  }

  throw lastErr || new Error("Gemini request failed.");
}

function parseJsonSafely(text) {
  const cleaned = String(text)
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
}

async function handleApi(req, res, urlPath) {
  if (req.method === "GET" && urlPath === "/api/gemini/status") {
    return sendJson(res, 200, {
      ok: true,
      serverMode: true,
      configured: Boolean(getApiKey()),
      model: DEFAULT_MODEL
    });
  }

  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const overrideKey = body.apiKey;
  const overrideModel = body.model;

  try {
    if (urlPath === "/api/gemini/test") {
      const result = await callGemini({
        prompt: "Reply with the exact JSON object {\"status\":\"connected\"}",
        responseSchema: {
          type: "OBJECT",
          properties: { status: { type: "STRING" } },
          required: ["status"]
        },
        temperature: 0,
        apiKey: overrideKey,
        model: overrideModel
      });
      return sendJson(res, 200, { ok: true, model: result.modelUsed, data: parseJsonSafely(result.text) });
    }

    if (urlPath === "/api/gemini/quiz") {
      const topic = String(body.topic || "General Knowledge").slice(0, 120);
      const difficulty = ["easy", "medium", "hard"].includes(body.difficulty) ? body.difficulty : "medium";
      const amount = Math.min(15, Math.max(3, Number(body.amount) || 5));

      const prompt = [
        `Create ${amount} high-quality multiple-choice quiz questions on the topic "${topic}" at "${difficulty}" difficulty.`,
        "Requirements:",
        "- Each question must be factually accurate, clear, and unambiguous.",
        "- Provide exactly 4 distinct answer choices (no 'All of the above' or 'None of the above').",
        "- Set correctIndex (0 to 3) accurately matching the single correct option in options.",
        "- Include a concise 1-sentence hint (without giving away the answer directly) and a clear 1-2 sentence explanation of why the correct option is right."
      ].join("\n");

      const schema = {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                question: { type: "STRING" },
                options: { type: "ARRAY", items: { type: "STRING" } },
                correctIndex: { type: "INTEGER" },
                hint: { type: "STRING" },
                explanation: { type: "STRING" }
              },
              required: ["question", "options", "correctIndex", "hint", "explanation"]
            }
          }
        },
        required: ["title", "questions"]
      };

      const result = await callGemini({
        prompt,
        responseSchema: schema,
        temperature: 0.7,
        apiKey: overrideKey,
        model: overrideModel
      });
      const parsed = parseJsonSafely(result.text);
      const validQuestions = (parsed.questions || [])
        .filter((q) => Array.isArray(q.options) && q.options.length === 4 && q.correctIndex >= 0 && q.correctIndex < 4)
        .slice(0, amount);

      if (validQuestions.length === 0) {
        throw new Error("Gemini generated an invalid quiz payload.");
      }

      return sendJson(res, 200, {
        ok: true,
        model: result.modelUsed,
        title: parsed.title || `${topic} Quiz`,
        questions: validQuestions
      });
    }

    if (urlPath === "/api/gemini/brick-level") {
      const theme = String(body.theme || "Cyber Fortress").slice(0, 60);
      const prompt = [
        `Design a balanced, visually appealing 5-row by 10-column Brick Breaker level inspired by the theme "${theme}".`,
        "Use digits in each 10-character row string:",
        "'0' = empty space (leave interesting gaps/channels for the ball!),",
        "'1' = standard 1-HP brick,",
        "'2' = armored 2-HP brick,",
        "'3' = titanium 3-HP brick (use sparingly, max 6 total).",
        "Every row MUST be exactly 10 characters of 0, 1, 2, or 3, and at least 22 bricks total must exist."
      ].join("\n");

      const schema = {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          rows: { type: "ARRAY", items: { type: "STRING" } }
        },
        required: ["name", "rows"]
      };

      const result = await callGemini({
        prompt,
        responseSchema: schema,
        temperature: 0.85,
        apiKey: overrideKey,
        model: overrideModel
      });
      const parsed = parseJsonSafely(result.text);
      const rows = (parsed.rows || [])
        .slice(0, 5)
        .map((r) => String(r).replace(/[^0-3]/g, "0").padEnd(10, "0").slice(0, 10));

      while (rows.length < 5) rows.push("1110000111");
      const brickCount = rows.join("").replace(/0/g, "").length;
      if (brickCount < 10) {
        rows[0] = "2111221112";
        rows[1] = "1121111211";
      }

      return sendJson(res, 200, {
        ok: true,
        model: result.modelUsed,
        level: {
          name: parsed.name || theme,
          rows
        }
      });
    }

    if (urlPath === "/api/gemini/memory-deck") {
      const theme = String(body.theme || "Space & Science").slice(0, 60);
      const pairs = Math.min(12, Math.max(6, Number(body.pairs) || 8));
      const prompt = [
        `Generate ${pairs} distinct, concise Concept-to-Clue matching pairs for a memory card game on the theme "${theme}".`,
        "Keep both 'term' (1-2 short words, max 16 chars) and 'match' (1-3 short words, max 20 chars) super crisp so they fit nicely on small square cards."
      ].join("\n");

      const schema = {
        type: "OBJECT",
        properties: {
          deckName: { type: "STRING" },
          pairs: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                term: { type: "STRING" },
                match: { type: "STRING" }
              },
              required: ["term", "match"]
            }
          }
        },
        required: ["deckName", "pairs"]
      };

      const result = await callGemini({
        prompt,
        responseSchema: schema,
        temperature: 0.75,
        apiKey: overrideKey,
        model: overrideModel
      });
      const parsed = parseJsonSafely(result.text);
      const validPairs = (parsed.pairs || [])
        .filter((p) => p.term && p.match)
        .slice(0, pairs);

      if (validPairs.length < pairs) {
        throw new Error("Insufficient memory pairs generated.");
      }

      return sendJson(res, 200, {
        ok: true,
        model: result.modelUsed,
        deckName: parsed.deckName || theme,
        pairs: validPairs
      });
    }

    if (urlPath === "/api/gemini/coach") {
      const game = String(body.game || "Arcade").slice(0, 40);
      const summary = String(body.summary || "").slice(0, 500);
      const prompt = [
        `You are an upbeat, sharp arcade & strategy coach for GameZone.`,
        `Game: ${game}.`,
        `Context / stats: ${summary}`,
        "Give a punchy 2-sentence tactical tip or insight (under 45 words total) tailored to this exact game state."
      ].join("\n");

      const result = await callGemini({
        prompt,
        temperature: 0.75,
        apiKey: overrideKey,
        model: overrideModel
      });
      return sendJson(res, 200, {
        ok: true,
        model: result.modelUsed,
        message: result.text.trim()
      });
    }

    return sendJson(res, 404, { ok: false, error: "Unknown API route" });
  } catch (err) {
    return sendJson(res, err.status || 500, {
      ok: false,
      error: err.message || "Gemini API error"
    });
  }
}

function serveStatic(req, res, urlPath) {
  let cleanPath = urlPath === "/" ? "/index.html" : urlPath;
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  const resolved = path.resolve(ROOT_DIR, "." + cleanPath);
  if (!resolved.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  // Never serve .env or hidden dotfiles
  const base = path.basename(resolved);
  if (base.startsWith(".env") || base === ".gitignore") {
    res.writeHead(404);
    return res.end("Not found");
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-store, no-cache, must-revalidate" : "no-cache"
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (reqUrl.pathname.startsWith("/api/gemini/")) {
    return handleApi(req, res, reqUrl.pathname);
  }
  return serveStatic(req, res, reqUrl.pathname);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use by another app. Try running with another port, e.g. PORT=4600 node server.js`);
  } else {
    console.error("Server error:", err.message);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`GameZone Arcade server running at http://127.0.0.1:${PORT}/ (or http://localhost:${PORT}/)`);
  console.log(`Gemini API proxy: ${getApiKey() ? "Configured (" + DEFAULT_MODEL + ")" : "Not configured (add GEMINI_API_KEY in .env or in-app AI Settings)"}`);
});
