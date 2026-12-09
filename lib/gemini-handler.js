"use strict";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];
const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

function getApiKey(reqKey) {
  const candidate = String(reqKey || process.env.GEMINI_API_KEY || "").trim();
  return candidate && candidate !== "your_gemini_api_key_here" ? candidate : "";
}

function getStatusPayload() {
  return {
    ok: true,
    serverMode: true,
    configured: Boolean(getApiKey()),
    model: DEFAULT_MODEL
  };
}

function parseJsonSafely(text) {
  const cleaned = String(text)
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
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
      generationConfig: { temperature }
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
        if (RETRYABLE_STATUSES.has(response.status)) continue;
        throw lastErr;
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!text) {
        const emptyErr = new Error("Gemini returned an empty response.");
        emptyErr.status = 502;
        lastErr = emptyErr;
        continue;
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
      if (RETRYABLE_STATUSES.has(err.status)) continue;
      break;
    }
  }

  throw lastErr || new Error("Gemini request failed.");
}

async function handleGeminiAction({ method, action, body = {} }) {
  if (method === "GET" && action === "status") {
    return { status: 200, data: getStatusPayload() };
  }

  if (method !== "POST") {
    return { status: 405, data: { ok: false, error: "Method not allowed" } };
  }

  const overrideKey = body.apiKey;
  const overrideModel = body.model;

  try {
    if (action === "test") {
      const result = await callGemini({
        prompt: 'Reply with the exact JSON object {"status":"connected"}',
        responseSchema: {
          type: "OBJECT",
          properties: { status: { type: "STRING" } },
          required: ["status"]
        },
        temperature: 0,
        apiKey: overrideKey,
        model: overrideModel
      });
      return {
        status: 200,
        data: { ok: true, model: result.modelUsed, data: parseJsonSafely(result.text) }
      };
    }

    if (action === "quiz") {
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

      return {
        status: 200,
        data: {
          ok: true,
          model: result.modelUsed,
          title: parsed.title || `${topic} Quiz`,
          questions: validQuestions
        }
      };
    }

    if (action === "brick-level") {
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
      if (rows.join("").replace(/0/g, "").length < 10) {
        rows[0] = "2111221112";
        rows[1] = "1121111211";
      }

      return {
        status: 200,
        data: {
          ok: true,
          model: result.modelUsed,
          level: { name: parsed.name || theme, rows }
        }
      };
    }

    if (action === "memory-deck") {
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
      const validPairs = (parsed.pairs || []).filter((p) => p.term && p.match).slice(0, pairs);
      if (validPairs.length < pairs) {
        throw new Error("Insufficient memory pairs generated.");
      }

      return {
        status: 200,
        data: {
          ok: true,
          model: result.modelUsed,
          deckName: parsed.deckName || theme,
          pairs: validPairs
        }
      };
    }

    if (action === "coach") {
      const game = String(body.game || "Arcade").slice(0, 40);
      const summary = String(body.summary || "").slice(0, 500);
      const prompt = [
        "You are an upbeat, sharp arcade & strategy coach for GameZone.",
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
      return {
        status: 200,
        data: {
          ok: true,
          model: result.modelUsed,
          message: result.text.trim()
        }
      };
    }

    return { status: 404, data: { ok: false, error: "Unknown API route" } };
  } catch (err) {
    return {
      status: err.status || 500,
      data: { ok: false, error: err.message || "Gemini API error" }
    };
  }
}

module.exports = {
  DEFAULT_MODEL,
  getApiKey,
  getStatusPayload,
  handleGeminiAction
};
