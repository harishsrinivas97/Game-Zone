"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
loadDotEnv(path.join(ROOT_DIR, ".env"));

const { DEFAULT_MODEL, getApiKey, handleGeminiAction } = require("./lib/gemini-handler");

const PORT = Number(process.env.PORT || 4545);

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

async function handleApi(req, res, urlPath) {
  const action = urlPath.replace(/^\/api\/gemini\/?/, "").split("/")[0];
  let body = {};
  if (req.method === "POST") {
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }
  const result = await handleGeminiAction({ method: req.method, action, body });
  return sendJson(res, result.status, result.data);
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

  const rel = path.relative(ROOT_DIR, resolved).replace(/\\/g, "/");
  const base = path.basename(resolved);
  if (
    base.startsWith(".") ||
    rel === "server.js" ||
    rel === "package.json" ||
    rel === "vercel.json" ||
    rel.startsWith("lib/") ||
    rel.startsWith("api/")
  ) {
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
