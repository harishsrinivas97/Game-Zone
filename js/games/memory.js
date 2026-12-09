(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const EMBLEMS = [
    { id: "rocket", color: "#38BDF8", path: `<path d="M24 6c6 4 10 11 10 19l-6 4H20l-6-4c0-8 4-15 10-19Z" stroke="#38BDF8" stroke-width="2.6"/><circle cx="24" cy="19" r="3.5" fill="#38BDF8"/><path d="M18 33l-2 6m14-6 2 6" stroke="#F59E0B" stroke-width="2.6" stroke-linecap="round"/>` },
    { id: "gem", color: "#A78BFA", path: `<polygon points="14,12 34,12 41,21 24,39 7,21" fill="#8B5CF6" fill-opacity="0.22" stroke="#A78BFA" stroke-width="2.6" stroke-linejoin="round"/><path d="M7 21h34M14 12l5 9 5 18 5-18 5-9" stroke="#C4B5FD" stroke-width="1.8"/>` },
    { id: "bolt", color: "#FBBF24", path: `<polygon points="26,6 11,26 23,26 20,42 37,21 25,21" fill="#F59E0B" fill-opacity="0.25" stroke="#FBBF24" stroke-width="2.5" stroke-linejoin="round"/>` },
    { id: "planet", color: "#34D399", path: `<circle cx="24" cy="24" r="10" fill="#10B981" fill-opacity="0.25" stroke="#34D399" stroke-width="2.5"/><ellipse cx="24" cy="24" rx="19" ry="6" transform="rotate(-22 24 24)" stroke="#6EE7B7" stroke-width="2.2"/>` },
    { id: "shield", color: "#FB7185", path: `<path d="M24 7 38 13v10c0 9-6 15-14 18-8-3-14-9-14-18V13l14-6Z" fill="#F43F5E" fill-opacity="0.22" stroke="#FB7185" stroke-width="2.5"/><path d="m18 24 4 4 8-8" stroke="#FDA4AF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` },
    { id: "crown", color: "#F59E0B", path: `<path d="m9 34 3-17 12 7 12-7 3 17H9Z" fill="#F59E0B" fill-opacity="0.24" stroke="#FBBF24" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="13" r="2.5" fill="#FDE68A"/>` },
    { id: "gamepad", color: "#60A5FA", path: `<rect x="8" y="16" width="32" height="17" rx="8" fill="#3B82F6" fill-opacity="0.22" stroke="#60A5FA" stroke-width="2.5"/><path d="M16 21v7m-3.5-3.5h7" stroke="#93C5FD" stroke-width="2.4" stroke-linecap="round"/><circle cx="31" cy="22.5" r="1.8" fill="#F43F5E"/><circle cx="34.5" cy="26" r="1.8" fill="#34D399"/>` },
    { id: "compass", color: "#2DD4BF", path: `<circle cx="24" cy="24" r="16" fill="#14B8A6" fill-opacity="0.18" stroke="#2DD4BF" stroke-width="2.5"/><polygon points="29,19 21,21 19,29 27,27" fill="#5EEAD4"/>` },
    { id: "star", color: "#FDE047", path: `<polygon points="24,7 29,18 41,19.5 32,27.5 34.5,39.5 24,33.5 13.5,39.5 16,27.5 7,19.5 19,18" fill="#FACC15" fill-opacity="0.25" stroke="#FDE047" stroke-width="2.4" stroke-linejoin="round"/>` },
    { id: "atom", color: "#38BDF8", path: `<circle cx="24" cy="24" r="3" fill="#38BDF8"/><ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(35 24 24)" stroke="#38BDF8" stroke-width="2"/><ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(-35 24 24)" stroke="#8B5CF6" stroke-width="2"/>` },
    { id: "flame", color: "#FB923C", path: `<path d="M24 7c5 6 10 11 10 18a10 10 0 1 1-20 0c0-4 2-8 5-11 0 3 2 5 4 5-1-4 0-8 1-12Z" fill="#F97316" fill-opacity="0.25" stroke="#FB923C" stroke-width="2.5" stroke-linejoin="round"/>` },
    { id: "trophy", color: "#FBBF24", path: `<path d="M16 11h16v9a8 8 0 0 1-16 0v-9Zm8 17v8m-6 0h12M16 14h-4v4a4 4 0 0 0 4 4m16-8h4v4a4 4 0 0 1-4 4" stroke="#FBBF24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` }
  ];

  const FALLBACK_CONCEPTS = [
    { term: "Mars", match: "Red Planet" },
    { term: "H2O", match: "Water" },
    { term: "CPU", match: "Processor" },
    { term: "Tokyo", match: "Japan Capital" },
    { term: "Python", match: "Programming" },
    { term: "Photon", match: "Light Particle" },
    { term: "DNA", match: "Genetic Code" },
    { term: "Jupiter", match: "Gas Giant" },
    { term: "HTML", match: "Web Markup" },
    { term: "Gravity", match: "Orbital Force" },
    { term: "Prism", match: "Splits Light" },
    { term: "Compass", match: "North Finder" }
  ];

  const SIZES = {
    "3x4": { label: "Lv.1 · 3×4", pairs: 6, cls: "size-3x4" },
    "4x4": { label: "Lv.2 · 4×4", pairs: 8, cls: "size-4x4" },
    "5x4": { label: "Lv.3 · 5×4", pairs: 10, cls: "size-4x4" },
    "6x4": { label: "Lv.4 · 6×4", pairs: 12, cls: "size-6x4" }
  };

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  GZ.games.memory = {
    id: "memory",
    title: "3D Memory Matrix",
    genre: "Visual & AI Memory",
    category: "puzzle",
    status: "New",
    accent: "#6366F1",
    shortDesc: "4 memory levels with 3D card flips, vector emblems, or Gemini AI Concept-Pair matching decks.",
    tags: ["4 Levels", "AI Concept Pairs", "3D Flip"],
    rules: [
      "Flip two cards per turn to match pairs across 4 difficulty levels (3×4 up to 6×4).",
      "Switch to AI Concept Match and enter a topic so Gemini generates Term ↔ Clue pairs!",
      "Consecutive matches build your Combo Multiplier for higher scores and 3-Star ratings."
    ],
    getBestLabel(stats) {
      return stats.bestMoves4x4 ? `4×4 Best: ${stats.bestMoves4x4} moves` : "4 Levels + AI Decks";
    },
    mount(container) {
      let sizeKey = "4x4";
      let deckMode = "emblems"; // 'emblems' | 'concepts'
      let aiTheme = "Space & Science";
      let customPairs = null;
      let activeDeckName = "Vector Emblems";
      let cards = [];
      let flippedIds = [];
      let lockBoard = false;
      let moves = 0;
      let matches = 0;
      let combo = 0;
      let score = 0;
      let elapsedSec = 0;
      let timerStarted = false;
      let timerId = null;
      let mismatchTimer = null;
      let won = false;
      let generatingDeck = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      function stopClock() {
        clearInterval(timerId);
        timerId = null;
      }

      function startClock() {
        if (timerStarted) return;
        timerStarted = true;
        timerId = setInterval(() => {
          elapsedSec += 1;
          const timeEl = root.querySelector("#mem-time");
          if (timeEl) timeEl.textContent = formatSec(elapsedSec);
        }, 1000);
      }

      function formatSec(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${String(s).padStart(2, "0")}`;
      }

      function setupBoard() {
        stopClock();
        clearTimeout(mismatchTimer);
        const cfg = SIZES[sizeKey];

        let deck = [];
        if (deckMode === "concepts") {
          const sourcePairs = (customPairs && customPairs.length >= cfg.pairs ? customPairs : FALLBACK_CONCEPTS).slice(0, cfg.pairs);
          const rawCards = [];
          sourcePairs.forEach((p, idx) => {
            rawCards.push({ pairId: `p-${idx}`, text: p.term, kind: "TERM" });
            rawCards.push({ pairId: `p-${idx}`, text: p.match, kind: "CLUE" });
          });
          deck = shuffle(rawCards).map((c, uid) => ({
            uid,
            emblemId: c.pairId,
            conceptText: c.text,
            conceptKind: c.kind,
            flipped: false,
            matched: false
          }));
        } else {
          activeDeckName = "Vector Emblems";
          const chosen = shuffle(EMBLEMS).slice(0, cfg.pairs);
          deck = shuffle([...chosen, ...chosen]).map((emb, uid) => ({
            uid,
            emblemId: emb.id,
            path: emb.path,
            flipped: false,
            matched: false
          }));
        }

        cards = deck;
        flippedIds = [];
        lockBoard = false;
        moves = 0;
        matches = 0;
        combo = 0;
        score = 0;
        elapsedSec = 0;
        timerStarted = false;
        won = false;
        render();
      }

      function handleCardClick(uid) {
        if (lockBoard || won) return;
        const card = cards[uid];
        if (!card || card.flipped || card.matched) return;

        startClock();
        card.flipped = true;
        flippedIds.push(uid);
        GZ.audio.play("flip");
        updateCardClasses(uid);

        if (flippedIds.length === 2) {
          moves += 1;
          const movesEl = root.querySelector("#mem-moves");
          if (movesEl) movesEl.textContent = String(moves);

          const [aId, bId] = flippedIds;
          const cardA = cards[aId];
          const cardB = cards[bId];

          if (cardA.emblemId === cardB.emblemId) {
            cardA.matched = true;
            cardB.matched = true;
            matches += 1;
            combo += 1;
            score += 100 + (combo - 1) * 40;
            flippedIds = [];
            GZ.audio.play("match");
            updateCardClasses(aId);
            updateCardClasses(bId);
            updateScoreHud();

            if (matches === SIZES[sizeKey].pairs) {
              finishRound();
            }
          } else {
            combo = 0;
            lockBoard = true;
            updateScoreHud();
            mismatchTimer = setTimeout(() => {
              cardA.flipped = false;
              cardB.flipped = false;
              flippedIds = [];
              lockBoard = false;
              updateCardClasses(aId);
              updateCardClasses(bId);
            }, 720);
          }
        }
      }

      function finishRound() {
        stopClock();
        won = true;
        const pairs = SIZES[sizeKey].pairs;
        const timeBonus = Math.max(0, pairs * 25 - elapsedSec * 3);
        score += timeBonus;
        const stars = moves <= pairs * 1.7 ? 3 : moves <= pairs * 2.4 ? 2 : 1;
        GZ.audio.play("win");

        GZ.storage.recordResult("memory", {
          won: true,
          xp: Math.max(20, Math.round(score / 22)),
          updateStats: (s) => {
            s.played += 1;
            s.wins += 1;
            s.bestScore = Math.max(s.bestScore, score);
            if (sizeKey === "4x4") {
              s.bestMoves4x4 = s.bestMoves4x4 === null ? moves : Math.min(s.bestMoves4x4, moves);
              s.bestTime4x4 = s.bestTime4x4 === null ? elapsedSec : Math.min(s.bestTime4x4, elapsedSec);
            }
          }
        });

        render();
        const status = root.querySelector("#mem-status");
        if (status) {
          status.textContent = `Board Cleared! ${"★".repeat(stars)}${"☆".repeat(3 - stars)} · Score: ${score} (${moves} moves in ${formatSec(elapsedSec)})`;
          status.className = "game-banner-status win";
        }
      }

      function updateScoreHud() {
        const sEl = root.querySelector("#mem-score");
        const cEl = root.querySelector("#mem-combo");
        if (sEl) sEl.textContent = String(score);
        if (cEl) cEl.textContent = `${combo}x`;
      }

      function updateCardClasses(uid) {
        const el = root.querySelector(`[data-uid="${uid}"]`);
        if (!el) return;
        const c = cards[uid];
        el.classList.toggle("flipped", c.flipped);
        el.classList.toggle("matched", c.matched);
      }

      async function generateAiConceptDeck() {
        const cfg = SIZES[sizeKey];
        generatingDeck = true;
        render();
        try {
          if (GZ.gemini && GZ.gemini.getStatus().ready) {
            const res = await GZ.gemini.generateMemoryDeck(aiTheme || "Space & Science", cfg.pairs);
            customPairs = res.pairs;
            activeDeckName = `AI · ${res.deckName}`;
          } else {
            customPairs = shuffle(FALLBACK_CONCEPTS);
            activeDeckName = "Curated Concept Pairs";
          }
          deckMode = "concepts";
          GZ.audio.play("powerup");
        } catch (err) {
          customPairs = shuffle(FALLBACK_CONCEPTS);
          activeDeckName = "Curated Concept Pairs";
          deckMode = "concepts";
          if (typeof GZ.showToast === "function") {
            GZ.showToast({ title: "Using Curated Concept Deck", body: err.message });
          }
        }
        generatingDeck = false;
        setupBoard();
      }

      function render() {
        const cfg = SIZES[sizeKey];
        const stored = GZ.storage.getState().stats.memory;
        const aiReady = GZ.gemini && GZ.gemini.getStatus().ready;

        root.innerHTML = `
          <div class="game-hud" style="max-width:720px">
            <div class="hud-stats">
              <div class="hud-pill">
                <span class="hud-pill-label">Score</span>
                <span class="hud-pill-value" id="mem-score" style="color:#38BDF8">${score}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Moves</span>
                <span class="hud-pill-value" id="mem-moves">${moves}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Time</span>
                <span class="hud-pill-value" id="mem-time">${formatSec(elapsedSec)}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Combo</span>
                <span class="hud-pill-value" id="mem-combo" style="color:#F59E0B">${combo}x</span>
              </div>
            </div>
            <div class="hud-controls">
              <div class="seg-group" aria-label="Deck Type">
                <button type="button" class="seg-btn ${deckMode === "emblems" ? "active" : ""}" data-dk="emblems">Emblems</button>
                <button type="button" class="seg-btn ${deckMode === "concepts" ? "active" : ""}" data-dk="concepts">Concept Pairs</button>
              </div>
              <div class="seg-group" aria-label="Grid Level">
                ${Object.keys(SIZES)
                  .map(
                    (k) =>
                      `<button type="button" class="seg-btn ${sizeKey === k ? "active" : ""}" data-sz="${k}">${SIZES[k].label}</button>`
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <div class="ai-bar">
            <div class="ai-bar-input-row">
              <input type="text" id="mem-ai-theme" class="ai-inline-input" placeholder="AI Concept Theme (e.g., JavaScript, Solar System, Capitals)..." value="${escapeHtml(aiTheme)}" maxlength="45" />
              <button type="button" class="btn-secondary" id="mem-ai-gen" style="padding:8px 13px;font-size:0.82rem;" ${generatingDeck ? "disabled" : ""}>
                ${generatingDeck ? "Generating..." : aiReady ? "Generate AI Deck" : "Load Concept Deck"}
              </button>
            </div>
            <span class="mini-tag">${escapeHtml(activeDeckName)}</span>
          </div>

          <div class="game-banner-status" id="mem-status">
            ${
              won
                ? `Completed in ${moves} moves!`
                : `Match all ${cfg.pairs} pairs${stored.bestMoves4x4 ? ` · 4×4 Best: ${stored.bestMoves4x4} moves` : ""}`
            }
          </div>

          <div class="memory-grid ${cfg.cls}">
            ${cards
              .map(
                (c) => `
                <button type="button" class="mem-card ${c.flipped ? "flipped" : ""} ${c.matched ? "matched" : ""}" data-uid="${c.uid}" aria-label="Memory card ${c.uid + 1}">
                  <span class="mem-face mem-front">
                    <svg viewBox="0 0 40 40" width="24" height="24" fill="none">
                      <rect x="8" y="8" width="24" height="24" rx="6" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>
                    </svg>
                  </span>
                  <span class="mem-face mem-back">
                    ${
                      c.conceptText
                        ? `<span class="mem-concept-badge">${escapeHtml(c.conceptKind)}</span><span class="mem-concept-term">${escapeHtml(c.conceptText)}</span>`
                        : `<svg viewBox="0 0 48 48" fill="none">${c.path}</svg>`
                    }
                  </span>
                </button>`
              )
              .join("")}
          </div>

          <button type="button" class="btn-secondary" id="mem-reset">Shuffle New Board</button>
        `;

        root.querySelectorAll(".mem-card").forEach((btn) =>
          btn.addEventListener("click", () => handleCardClick(Number(btn.dataset.uid)))
        );
        root.querySelectorAll("[data-sz]").forEach((btn) =>
          btn.addEventListener("click", () => {
            GZ.audio.play("click");
            sizeKey = btn.dataset.sz;
            setupBoard();
          })
        );
        root.querySelectorAll("[data-dk]").forEach((btn) =>
          btn.addEventListener("click", () => {
            GZ.audio.play("click");
            deckMode = btn.dataset.dk;
            if (deckMode === "concepts" && !customPairs) activeDeckName = "Curated Concept Pairs";
            setupBoard();
          })
        );
        root.querySelector("#mem-ai-theme").addEventListener("input", (e) => (aiTheme = e.target.value));
        root.querySelector("#mem-ai-gen").addEventListener("click", generateAiConceptDeck);
        root.querySelector("#mem-reset").addEventListener("click", () => {
          GZ.audio.play("click");
          setupBoard();
        });
      }

      GZ.storage.recordGameStart("memory");
      setupBoard();

      return () => {
        stopClock();
        clearTimeout(mismatchTimer);
      };
    }
  };
})();
