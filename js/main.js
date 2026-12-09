(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});

  const GAME_ORDER = [
    "brickbreaker",
    "snake",
    "game2048",
    "memory",
    "tictactoe",
    "rps",
    "quiz"
  ];

  let activeCategory = "all";
  let searchQuery = "";
  let currentGameId = null;
  let unmountCurrent = null;

  const els = {
    hubView: document.getElementById("hub-view"),
    gameView: document.getElementById("game-view"),
    gameStage: document.getElementById("game-stage"),
    gamesGrid: document.getElementById("games-grid"),
    emptySearch: document.getElementById("empty-search"),
    searchWrap: document.getElementById("hub-search-wrap"),
    searchInput: document.getElementById("game-search"),
    resultCount: document.getElementById("catalog-result-count"),
    spotlightCard: document.getElementById("spotlight-card"),
    arenaTitle: document.getElementById("arena-game-title"),
    arenaGenre: document.getElementById("arena-game-genre"),
    quickSelect: document.getElementById("quick-game-select"),
    modalOverlay: document.getElementById("modal-overlay"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    toastStack: document.getElementById("toast-stack"),
    aiBtn: document.getElementById("btn-ai-settings"),
    aiLabel: document.getElementById("ai-status-label")
  };

  GZ.showToast = function ({ title, body, tone = "cyan" }) {
    const toast = document.createElement("div");
    toast.className = `toast ${tone === "gold" ? "toast-gold" : ""}`;
    toast.innerHTML = `<div class="toast-title">${escapeHtml(title)}</div><div class="toast-body">${escapeHtml(body)}</div>`;
    els.toastStack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "opacity 0.25s, transform 0.25s";
      setTimeout(() => toast.remove(), 260);
    }, 3600);
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getOrderedGames() {
    return GAME_ORDER.map((id) => GZ.games[id]).filter(Boolean);
  }

  function syncHeaderAndHero() {
    const state = GZ.storage.getState();
    const lv = GZ.storage.getLevelInfo();

    document.getElementById("header-avatar").innerHTML = GZ.artwork.getAvatarSvg(state.profile.avatarId);
    document.getElementById("header-player-name").textContent = state.profile.name;
    document.getElementById("header-player-level").textContent = `Lv. ${lv.level} · ${lv.xp} XP`;

    document.getElementById("achievements-count").textContent = `${state.unlockedAchievements.length}/${GZ.storage.ACHIEVEMENTS.length}`;

    document.getElementById("stat-total-played").textContent = String(state.totals.gamesPlayed);
    document.getElementById("stat-total-wins").textContent = String(state.totals.wins);
    document.getElementById("stat-xp").textContent = `${lv.xp} XP`;
    document.getElementById("stat-level-label").textContent = `${lv.rank} · Lv. ${lv.level}`;

    const soundBtn = document.getElementById("btn-sound-toggle");
    const soundOn = GZ.storage.isSoundEnabled();
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.querySelector(".sound-on-icon").style.display = soundOn ? "block" : "none";
    soundBtn.querySelector(".sound-off-icon").style.display = soundOn ? "none" : "block";

    const continueBtn = document.getElementById("btn-continue-last");
    const lastId = state.profile.lastGameId;
    if (lastId && GZ.games[lastId]) {
      continueBtn.style.display = "inline-flex";
      document.getElementById("continue-last-label").textContent = `Resume ${GZ.games[lastId].title}`;
      continueBtn.onclick = () => launchGame(lastId);
    } else {
      continueBtn.style.display = "none";
    }
  }

  function renderSpotlight() {
    const games = getOrderedGames();
    const state = GZ.storage.getState();
    const featured = GZ.games.brickbreaker || games[0];
    if (!featured) return;

    const bestLabel = featured.getBestLabel(state.stats[featured.id]);
    els.spotlightCard.innerHTML = `
      <div class="spotlight-media">
        ${GZ.artwork.getGameThumbnail(featured.id)}
        <span class="spotlight-badge">Featured · ${featured.status}</span>
      </div>
      <div class="spotlight-body">
        <h3>${escapeHtml(featured.title)}</h3>
        <p>${escapeHtml(featured.shortDesc)}</p>
        <div class="spotlight-footer">
          <span class="spotlight-best">${escapeHtml(bestLabel)}</span>
          <button type="button" class="btn-primary" id="btn-spotlight-play" style="padding:8px 14px;font-size:0.84rem;">Play Now →</button>
        </div>
      </div>
    `;
    document.getElementById("btn-spotlight-play").addEventListener("click", () => launchGame(featured.id));
  }

  function renderCatalog() {
    const state = GZ.storage.getState();
    const q = searchQuery.trim().toLowerCase();
    const all = getOrderedGames();

    const filtered = all.filter((g) => {
      const catOk = activeCategory === "all" || g.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      const haystack = `${g.title} ${g.genre} ${g.shortDesc} ${g.tags.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });

    els.resultCount.textContent = `Showing ${filtered.length} of ${all.length} games`;
    els.gamesGrid.innerHTML = "";

    if (filtered.length === 0) {
      els.emptySearch.style.display = "block";
      return;
    }
    els.emptySearch.style.display = "none";

    filtered.forEach((game) => {
      const card = document.createElement("article");
      card.className = "game-card";
      card.style.setProperty("--card-accent", game.accent);
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Play ${game.title}`);

      const statusCls = game.status === "New" ? "badge-new" : "badge-upgraded";
      const bestText = game.getBestLabel(state.stats[game.id]);

      card.innerHTML = `
        <div class="game-card-thumb">
          ${GZ.artwork.getGameThumbnail(game.id)}
          <div class="card-badges">
            <span class="badge-status ${statusCls}">${escapeHtml(game.status)}</span>
            <span class="badge-status badge-genre">${escapeHtml(game.genre)}</span>
          </div>
        </div>
        <div class="game-card-body">
          <h3 class="game-card-title">${escapeHtml(game.title)}</h3>
          <p class="game-card-desc">${escapeHtml(game.shortDesc)}</p>
          <div class="game-card-tags">
            ${game.tags.map((t) => `<span class="mini-tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <div class="game-card-footer">
            <span class="personal-best"><strong>${escapeHtml(bestText)}</strong></span>
            <span class="play-cta">Play Now →</span>
          </div>
        </div>
      `;

      card.addEventListener("click", () => launchGame(game.id));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          launchGame(game.id);
        }
      });
      els.gamesGrid.appendChild(card);
    });
  }

  function populateQuickSwitcher() {
    const games = getOrderedGames();
    els.quickSelect.innerHTML = games
      .map((g) => `<option value="${g.id}">${escapeHtml(g.title)}</option>`)
      .join("");
  }

  function cleanupMountedGame() {
    if (typeof unmountCurrent === "function") {
      try {
        unmountCurrent();
      } catch {
        // Ignore cleanup exceptions
      }
      unmountCurrent = null;
    }
    els.gameStage.innerHTML = "";
  }

  function showHub(updateHash = true) {
    cleanupMountedGame();
    currentGameId = null;
    els.gameView.style.display = "none";
    els.hubView.style.display = "block";
    els.searchWrap.style.visibility = "visible";
    if (updateHash && window.location.hash !== "#/") {
      window.location.hash = "#/";
    }
    syncHeaderAndHero();
    renderSpotlight();
    renderCatalog();
  }

  function launchGame(gameId, updateHash = true) {
    const game = GZ.games[gameId];
    if (!game) {
      showHub(updateHash);
      return;
    }

    GZ.audio.play("click");
    cleanupMountedGame();
    currentGameId = gameId;

    els.hubView.style.display = "none";
    els.gameView.style.display = "block";
    els.searchWrap.style.visibility = "hidden";

    els.arenaTitle.textContent = game.title;
    els.arenaGenre.textContent = game.genre;
    els.quickSelect.value = gameId;

    if (updateHash && window.location.hash !== `#/game/${gameId}`) {
      window.location.hash = `#/game/${gameId}`;
    }

    unmountCurrent = game.mount(els.gameStage) || null;
    els.quickSelect.blur();
    els.gameStage.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (document.activeElement === els.quickSelect) {
        els.quickSelect.blur();
        els.gameStage.focus({ preventScroll: true });
      }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleHashRoute() {
    const hash = window.location.hash || "#/";
    const match = hash.match(/^#\/game\/([a-z0-9_-]+)$/i);
    if (match && GZ.games[match[1]]) {
      if (currentGameId !== match[1]) {
        launchGame(match[1], false);
      }
    } else if (currentGameId !== null) {
      showHub(false);
    } else {
      syncHeaderAndHero();
      renderSpotlight();
      renderCatalog();
    }
  }

  function openModal(title, htmlBuilder) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = "";
    htmlBuilder(els.modalBody);
    els.modalOverlay.style.display = "grid";
  }

  function closeModal() {
    els.modalOverlay.style.display = "none";
  }

  function openProfileModal() {
    const state = GZ.storage.getState();
    const lv = GZ.storage.getLevelInfo();
    let chosenAvatar = state.profile.avatarId;

    openModal("Player Profile", (body) => {
      body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding:12px 14px;background:rgba(11,15,25,0.65);border:1px solid var(--border-subtle);border-radius:12px;">
          <div>
            <div style="font-weight:700;">${escapeHtml(lv.rank)} · Level ${lv.level}</div>
            <div style="font-size:0.8rem;color:var(--text-secondary);">${lv.xp} XP (${lv.pct}% to Lv. ${lv.level + 1})</div>
          </div>
          <div style="font-family:var(--font-mono);color:var(--accent-cyan);font-size:0.9rem;">${state.totals.wins} Wins</div>
        </div>

        <label class="field-label" for="prof-name-input">Display Name</label>
        <input type="text" id="prof-name-input" class="text-input" maxlength="20" value="${escapeHtml(state.profile.name)}" />

        <span class="field-label">Choose Avatar</span>
        <div class="avatar-picker">
          ${GZ.artwork.AVATARS.map(
            (av) => `
            <button type="button" class="avatar-option ${av.id === chosenAvatar ? "selected" : ""}" data-av="${av.id}" title="${escapeHtml(av.label)}">
              ${av.svg}
            </button>`
          ).join("")}
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn-secondary" id="prof-cancel">Cancel</button>
          <button type="button" class="btn-primary" id="prof-save">Save Profile</button>
        </div>
      `;

      body.querySelectorAll(".avatar-option").forEach((btn) =>
        btn.addEventListener("click", () => {
          GZ.audio.play("click");
          chosenAvatar = btn.dataset.av;
          body.querySelectorAll(".avatar-option").forEach((b) => b.classList.toggle("selected", b === btn));
        })
      );
      body.querySelector("#prof-cancel").addEventListener("click", closeModal);
      body.querySelector("#prof-save").addEventListener("click", () => {
        GZ.audio.play("match");
        const val = body.querySelector("#prof-name-input").value;
        GZ.storage.updateProfile(val, chosenAvatar);
        closeModal();
        syncHeaderAndHero();
        GZ.showToast({ title: "Profile Updated", body: `Playing as ${GZ.storage.getState().profile.name}` });
      });
    });
  }

  function openStatsModal() {
    const state = GZ.storage.getState();
    openModal("Arcade Stats & Achievements", (body) => {
      body.innerHTML = `
        <div class="stats-table">
          <div class="stat-box"><div class="stat-box-title">Cyber Snake High Score</div><div class="stat-box-value">${state.stats.snake.bestScore} pts</div></div>
          <div class="stat-box"><div class="stat-box-title">Brick Breaker Best</div><div class="stat-box-value">${state.stats.brickbreaker.bestScore} pts (Lv.${state.stats.brickbreaker.highestLevel})</div></div>
          <div class="stat-box"><div class="stat-box-title">2048 Fusion Best</div><div class="stat-box-value">${state.stats.game2048.bestScore} (Tile ${state.stats.game2048.highestTile})</div></div>
          <div class="stat-box"><div class="stat-box-title">Memory 4×4 Record</div><div class="stat-box-value">${state.stats.memory.bestMoves4x4 ? state.stats.memory.bestMoves4x4 + " moves" : "—"}</div></div>
          <div class="stat-box"><div class="stat-box-title">Trivia Blitz Best</div><div class="stat-box-value">${state.stats.quiz.bestScore} pts (${state.stats.quiz.bestAccuracy}%)</div></div>
          <div class="stat-box"><div class="stat-box-title">TTT / RPS Wins</div><div class="stat-box-value">${state.stats.tictactoe.wins} / ${state.stats.rps.wins}</div></div>
        </div>

        <h4 style="margin:8px 0 4px;font-family:var(--font-display);">Achievements (${state.unlockedAchievements.length}/${GZ.storage.ACHIEVEMENTS.length})</h4>
        <div class="ach-grid">
          ${GZ.storage.ACHIEVEMENTS.map((ach) => {
            const ok = state.unlockedAchievements.includes(ach.id);
            return `
              <div class="ach-item ${ok ? "unlocked" : ""}">
                <div>
                  <div class="ach-title">${ok ? "★ " : ""}${escapeHtml(ach.title)}</div>
                  <div class="ach-desc">${escapeHtml(ach.desc)}</div>
                </div>
                <span class="ach-xp">+${ach.xp} XP</span>
              </div>
            `;
          }).join("")}
        </div>

        <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <button type="button" class="btn-ghost" id="btn-reset-all" style="color:#FDA4AF;border-color:rgba(244,63,94,0.35);">Reset Local Data</button>
          <button type="button" class="btn-primary" id="btn-stats-done">Close</button>
        </div>
      `;

      body.querySelector("#btn-stats-done").addEventListener("click", closeModal);
      const resetBtn = body.querySelector("#btn-reset-all");
      let armed = false;
      resetBtn.addEventListener("click", () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = "Click again to confirm reset";
          return;
        }
        GZ.storage.resetAll();
        closeModal();
        syncHeaderAndHero();
        renderSpotlight();
        renderCatalog();
        GZ.showToast({ title: "Progress Reset", body: "All local scores and achievements have been cleared." });
      });
    });
  }

  function openRulesModal() {
    const game = GZ.games[currentGameId];
    if (!game) return;
    openModal(`How to Play · ${game.title}`, (body) => {
      body.innerHTML = `
        <p style="margin-top:0;color:var(--text-secondary);">${escapeHtml(game.shortDesc)}</p>
        <ul style="padding-left:20px;display:grid;gap:8px;margin:14px 0 20px;">
          ${game.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
        </ul>
        <button type="button" class="btn-primary" id="rules-close">Got It!</button>
      `;
      body.querySelector("#rules-close").addEventListener("click", closeModal);
    });
  }

  function syncAiBadge() {
    if (!GZ.gemini || !els.aiBtn) return;
    const st = GZ.gemini.getStatus();
    els.aiBtn.classList.toggle("ready", st.ready);
    if (st.mode === "server") {
      els.aiLabel.textContent = "Gemini AI · Live";
    } else if (st.ready) {
      els.aiLabel.textContent = "Gemini AI · Ready";
    } else {
      els.aiLabel.textContent = "Setup Gemini AI";
    }
  }

  function openAiModal() {
    const st = GZ.gemini.getStatus();
    openModal("Gemini AI Integration", (body) => {
      body.innerHTML = `
        <div style="padding:12px 14px;border-radius:12px;margin-bottom:16px;background:rgba(11,15,25,0.68);border:1px solid ${st.ready ? "rgba(16,185,129,0.45)" : "var(--border-subtle)"};">
          <div style="font-weight:700;color:${st.ready ? "#6EE7B7" : "var(--text-primary)"}">
            ${st.mode === "server" ? "Connected via Secure Server Proxy (.env)" : st.ready ? "Configured (Browser Local Storage)" : "Offline / Fallback Mode"}
          </div>
          <div style="font-size:0.8rem;color:var(--text-secondary);margin-top:4px;">
            ${
              st.serverAvailable
                ? "Running with Node server proxy — API requests execute safely on localhost without exposing keys."
                : "Static mode detected. For full CORS-free Gemini access without storing keys in the browser, run <code>node server.js</code>."
            }
          </div>
        </div>

        <label class="field-label" for="ai-model-select">Gemini Model</label>
        <select id="ai-model-select" class="text-input">
          <option value="gemini-3.5-flash-lite" ${st.model === "gemini-3.5-flash-lite" ? "selected" : ""}>gemini-3.5-flash-lite (Recommended · Fast)</option>
          <option value="gemini-flash-latest" ${st.model === "gemini-flash-latest" ? "selected" : ""}>gemini-flash-latest</option>
          <option value="gemini-flash-lite-latest" ${st.model === "gemini-flash-lite-latest" ? "selected" : ""}>gemini-flash-lite-latest</option>
        </select>

        <label class="field-label" for="ai-key-input">Optional Browser Key Override (Saved in localStorage only)</label>
        <input type="password" id="ai-key-input" class="text-input" placeholder="${st.serverConfigured ? "Using server .env key (leave blank to keep)" : "Paste Gemini API key (e.g. AQ... or AIza...)"}" value="" autocomplete="off" />

        <div id="ai-test-result" style="font-size:0.84rem;min-height:20px;margin-bottom:12px;color:var(--text-secondary);"></div>

        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-secondary" id="ai-test-btn">Test Connection</button>
            ${GZ.gemini.hasLocalKey() ? `<button type="button" class="btn-ghost" id="ai-clear-btn">Clear Browser Key</button>` : ""}
          </div>
          <button type="button" class="btn-primary" id="ai-save-btn">Save Settings</button>
        </div>
      `;

      const testOut = body.querySelector("#ai-test-result");
      body.querySelector("#ai-test-btn").addEventListener("click", async () => {
        const typedKey = body.querySelector("#ai-key-input").value.trim();
        const chosenModel = body.querySelector("#ai-model-select").value;
        GZ.gemini.setPreferredModel(chosenModel);
        testOut.style.color = "var(--accent-cyan)";
        testOut.textContent = "Testing live Gemini API connection...";
        try {
          const res = await GZ.gemini.testConnection(typedKey || undefined);
          testOut.style.color = "#6EE7B7";
          testOut.textContent = `Connected! Model responded (${res.model}).`;
          GZ.audio.play("match");
        } catch (err) {
          testOut.style.color = "#FDA4AF";
          testOut.textContent = err.message;
          GZ.audio.play("wrong");
        }
      });

      const clearBtn = body.querySelector("#ai-clear-btn");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          GZ.gemini.setLocalKey("");
          closeModal();
          syncAiBadge();
          GZ.showToast({ title: "Browser Key Cleared", body: "Reverted to server/fallback configuration." });
        });
      }

      body.querySelector("#ai-save-btn").addEventListener("click", () => {
        const typedKey = body.querySelector("#ai-key-input").value.trim();
        const chosenModel = body.querySelector("#ai-model-select").value;
        GZ.gemini.setPreferredModel(chosenModel);
        if (typedKey) GZ.gemini.setLocalKey(typedKey);
        closeModal();
        syncAiBadge();
        GZ.audio.play("click");
        GZ.showToast({ title: "Gemini Settings Saved", body: `Active model: ${chosenModel}` });
      });
    });
  }

  // Event wiring
  document.getElementById("brand-home").addEventListener("click", (e) => {
    e.preventDefault();
    GZ.audio.play("click");
    showHub();
  });

  document.getElementById("btn-back-hub").addEventListener("click", () => {
    GZ.audio.play("click");
    showHub();
  });

  document.getElementById("btn-restart-game").addEventListener("click", () => {
    if (currentGameId) launchGame(currentGameId, false);
  });

  document.getElementById("btn-how-to-play").addEventListener("click", () => {
    GZ.audio.play("click");
    openRulesModal();
  });

  els.quickSelect.addEventListener("change", (e) => {
    e.target.blur();
    launchGame(e.target.value);
  });

  document.getElementById("btn-sound-toggle").addEventListener("click", () => {
    const on = GZ.storage.toggleSound();
    syncHeaderAndHero();
    if (on) GZ.audio.play("click");
  });

  document.getElementById("btn-ai-settings").addEventListener("click", () => {
    GZ.audio.play("click");
    openAiModal();
  });

  document.getElementById("btn-profile-modal").addEventListener("click", () => {
    GZ.audio.play("click");
    openProfileModal();
  });

  document.getElementById("btn-stats-modal").addEventListener("click", () => {
    GZ.audio.play("click");
    openStatsModal();
  });

  document.getElementById("btn-modal-close").addEventListener("click", closeModal);
  els.modalOverlay.addEventListener("click", (e) => {
    if (e.target === els.modalOverlay) closeModal();
  });

  document.getElementById("btn-random-game").addEventListener("click", () => {
    const games = getOrderedGames();
    const pick = games[Math.floor(Math.random() * games.length)];
    if (pick) launchGame(pick.id);
  });

  document.querySelectorAll("#category-filters .filter-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      GZ.audio.play("click");
      activeCategory = pill.dataset.category;
      document.querySelectorAll("#category-filters .filter-pill").forEach((p) => {
        const active = p === pill;
        p.classList.toggle("active", active);
        p.setAttribute("aria-selected", String(active));
      });
      renderCatalog();
    });
  });

  els.searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderCatalog();
  });

  document.getElementById("btn-reset-filters").addEventListener("click", () => {
    activeCategory = "all";
    searchQuery = "";
    els.searchInput.value = "";
    document.querySelectorAll("#category-filters .filter-pill").forEach((p) => {
      const active = p.dataset.category === "all";
      p.classList.toggle("active", active);
      p.setAttribute("aria-selected", String(active));
    });
    renderCatalog();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "/" && !currentGameId && document.activeElement !== els.searchInput && e.target.tagName !== "INPUT") {
      e.preventDefault();
      els.searchInput.focus();
    } else if (e.key === "Escape" && els.modalOverlay.style.display !== "none") {
      closeModal();
    }
  });

  window.addEventListener("hashchange", handleHashRoute);
  GZ.storage.subscribe(() => syncHeaderAndHero());
  if (GZ.gemini) {
    GZ.gemini.subscribe(() => syncAiBadge());
    GZ.gemini.init().then(() => syncAiBadge());
  }

  // Boot
  populateQuickSwitcher();
  syncHeaderAndHero();
  renderSpotlight();
  renderCatalog();
  handleHashRoute();
})();
