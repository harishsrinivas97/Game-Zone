"use strict";

const { handleGeminiAction } = require("../lib/gemini-handler");

function readRawBody(req, maxBytes = 64 * 1024) {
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

async function extractBody(req) {
  if (req.method !== "POST") return {};
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      const txt = req.body.toString("utf8");
      return txt ? JSON.parse(txt) : {};
    }
    if (typeof req.body === "string") {
      return req.body ? JSON.parse(req.body) : {};
    }
    if (typeof req.body === "object") {
      return req.body;
    }
  }
  return readRawBody(req);
}

module.exports = async function handler(req, res) {
  const parsedUrl = new URL(req.url || "/api/gemini", "http://localhost");
  const action =
    (req.query && req.query.action) ||
    parsedUrl.searchParams.get("action") ||
    parsedUrl.pathname.replace(/^\/api\/gemini\/?/, "").split("/")[0];

  let body = {};
  try {
    body = await extractBody(req);
  } catch (err) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({ ok: false, error: err.message || "Invalid JSON body" }));
  }

  const result = await handleGeminiAction({
    method: req.method,
    action,
    body
  });

  res.statusCode = result.status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(result.data));
};
