(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  const LOCAL_KEY_STORAGE = "gamezone_gemini_local_key";
  const LOCAL_MODEL_STORAGE = "gamezone_gemini_model";
  const DEFAULT_MODEL = "gemini-3.5-flash-lite";

  let serverAvailable = false;
  let serverConfigured = false;
  let serverModel = DEFAULT_MODEL;
  const listeners = new Set();

  function getLocalKey() {
    try {
      return localStorage.getItem(LOCAL_KEY_STORAGE) || "";
    } catch {
      return "";
    }
  }

  function setLocalKey(key) {
    try {
      const cleaned = String(key || "").trim();
      if (cleaned) localStorage.setItem(LOCAL_KEY_STORAGE, cleaned);
      else localStorage.removeItem(LOCAL_KEY_STORAGE);
    } catch {
      // Ignore storage failures
    }
    notify();
  }

  function getPreferredModel() {
    try {
      return localStorage.getItem(LOCAL_MODEL_STORAGE) || serverModel || DEFAULT_MODEL;
    } catch {
      return serverModel || DEFAULT_MODEL;
    }
  }

  function setPreferredModel(model) {
    try {
      if (model) localStorage.setItem(LOCAL_MODEL_STORAGE, model);
    } catch {
      // Ignore
    }
    notify();
  }

  function notify() {
    const st = getStatus();
    listeners.forEach((cb) => cb(st));
  }

  function getStatus() {
    const localKey = getLocalKey();
    if (serverAvailable && (serverConfigured || localKey)) {
      return {
        ready: true,
        mode: serverConfigured && !localKey ? "server" : "server-override",
        serverAvailable: true,
        serverConfigured,
        hasLocalKey: Boolean(localKey),
        model: getPreferredModel()
      };
    }
    if (localKey) {
      return {
        ready: true,
        mode: "direct",
        serverAvailable,
        serverConfigured,
        hasLocalKey: true,
        model: getPreferredModel()
      };
    }
    return {
      ready: false,
      mode: "offline",
      serverAvailable,
      serverConfigured,
      hasLocalKey: false,
      model: getPreferredModel()
    };
  }

  async function init() {
    if (window.location.protocol === "file:") {
      serverAvailable = false;
      serverConfigured = false;
      notify();
      return getStatus();
    }

    try {
      const res = await fetch("/api/gemini/status", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && data.serverMode) {
          serverAvailable = true;
          serverConfigured = Boolean(data.configured);
          if (data.model) serverModel = data.model;
        }
      }
    } catch {
      serverAvailable = false;
      serverConfigured = false;
    }
    notify();
    return getStatus();
  }

  async function postToProxy(endpoint, payload) {
    const body = { ...payload, model: getPreferredModel() };
    const localKey = getLocalKey();
    if (localKey) body.apiKey = localKey;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function directGeminiCall({ prompt, responseSchema, temperature = 0.7, apiKey }) {
    const key = String(apiKey || getLocalKey()).trim();
    if (!key) throw new Error("No Gemini API key configured.");
    const model = getPreferredModel();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature }
    };
    if (responseSchema) {
      body.generationConfig.responseMimeType = "application/json";
      body.generationConfig.responseSchema = responseSchema;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini HTTP ${res.status} (Note: run 'node server.js' for full CORS-free proxy support)`);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!text) throw new Error("Empty Gemini response.");
    return { text, model };
  }

  function parseJson(text) {
    const cleaned = String(text)
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "");
    return JSON.parse(cleaned);
  }

  GZ.gemini = {
    init,
    getStatus,
    subscribe: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    setLocalKey,
    hasLocalKey: () => Boolean(getLocalKey()),
    setPreferredModel,
    getPreferredModel,

    async testConnection(testKey) {
      if (serverAvailable) {
        return postToProxy("/api/gemini/test", testKey ? { apiKey: testKey } : {});
      }
      const res = await directGeminiCall({
        prompt: 'Reply with {"status":"connected"}',
        responseSchema: {
          type: "OBJECT",
          properties: { status: { type: "STRING" } },
          required: ["status"]
        },
        temperature: 0,
        apiKey: testKey
      });
      return { ok: true, model: res.model, data: parseJson(res.text) };
    },

    async generateQuiz({ topic, difficulty, amount }) {
      if (serverAvailable) {
        return postToProxy("/api/gemini/quiz", { topic, difficulty, amount });
      }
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
      const res = await directGeminiCall({
        prompt: `Create ${amount} multiple-choice quiz questions on "${topic}" (${difficulty} difficulty), each with 4 options, correctIndex (0-3), 1-sentence hint, and 1-2 sentence explanation.`,
        responseSchema: schema,
        temperature: 0.7
      });
      const parsed = parseJson(res.text);
      return { ok: true, model: res.model, title: parsed.title, questions: parsed.questions };
    },

    async generateBrickLevel(theme) {
      if (serverAvailable) {
        return postToProxy("/api/gemini/brick-level", { theme });
      }
      const schema = {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          rows: { type: "ARRAY", items: { type: "STRING" } }
        },
        required: ["name", "rows"]
      };
      const res = await directGeminiCall({
        prompt: `Design a 5-row by 10-column Brick Breaker level for theme "${theme}" using '0' (empty), '1' (1-HP), '2' (2-HP), '3' (3-HP).`,
        responseSchema: schema,
        temperature: 0.85
      });
      const parsed = parseJson(res.text);
      return { ok: true, model: res.model, level: parsed };
    },

    async generateMemoryDeck(theme, pairs) {
      if (serverAvailable) {
        return postToProxy("/api/gemini/memory-deck", { theme, pairs });
      }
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
      const res = await directGeminiCall({
        prompt: `Generate ${pairs} crisp Concept-to-Clue pairs on "${theme}" (short 1-3 word strings).`,
        responseSchema: schema,
        temperature: 0.75
      });
      const parsed = parseJson(res.text);
      return { ok: true, model: res.model, deckName: parsed.deckName, pairs: parsed.pairs };
    },

    async getCoachTip(game, summary) {
      if (serverAvailable) {
        return postToProxy("/api/gemini/coach", { game, summary });
      }
      const res = await directGeminiCall({
        prompt: `As an upbeat GameZone arcade coach for ${game}, give a sharp 2-sentence tip (<45 words) for: ${summary}`,
        temperature: 0.75
      });
      return { ok: true, model: res.model, message: res.text.trim() };
    }
  };
})();
