(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const CHOICES = ["rock", "paper", "scissors"];
  const COUNTERS = { rock: "paper", paper: "scissors", scissors: "rock" };

  function handSvg(choice, color) {
    if (choice === "rock") {
      return `<svg viewBox="0 0 64 64" fill="none"><rect x="16" y="20" width="32" height="28" rx="12" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="3"/><path d="M22 24v-6a4 4 0 0 1 8 0v4m0-4a4 4 0 0 1 8 0v5m0-4a4 4 0 0 1 8 0v8" stroke="${color}" stroke-width="3" stroke-linecap="round"/></svg>`;
    }
    if (choice === "paper") {
      return `<svg viewBox="0 0 64 64" fill="none"><rect x="16" y="12" width="32" height="40" rx="8" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="3"/><path d="M24 24h16M24 32h16M24 40h10" stroke="${color}" stroke-width="3" stroke-linecap="round"/></svg>`;
    }
    if (choice === "scissors") {
      return `<svg viewBox="0 0 64 64" fill="none"><path d="m22 14 20 26m0-26-20 26" stroke="${color}" stroke-width="4.2" stroke-linecap="round"/><circle cx="21" cy="45" r="7" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="3"/><circle cx="43" cy="45" r="7" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="3"/></svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="18" stroke="#475569" stroke-width="3" stroke-dasharray="5 5"/><text x="32" y="38" text-anchor="middle" fill="#64748B" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="18">?</text></svg>`;
  }

  GZ.games.rps = {
    id: "rps",
    title: "Rock · Paper · Scissors Pro",
    genre: "Quick Duel",
    category: "classic",
    status: "Upgraded",
    accent: "#F59E0B",
    shortDesc: "Battle Fair Random or Adaptive Pattern-Predicting AI across Best-of-3, Best-of-5, or Endless Streak.",
    tags: ["Adaptive AI", "Best of 5", "Keyboard"],
    rules: [
      "Pick Rock (R / 1), Paper (P / 2), or Scissors (S / 3).",
      "Switch between Best of 3, Best of 5, or Endless Streak mode.",
      "Adaptive AI analyzes your move habits and tries to counter predictable patterns!"
    ],
    getBestLabel(stats) {
      return stats.bestStreak > 0 ? `Best Streak: ${stats.bestStreak}` : "Ready to duel";
    },
    mount(container) {
      let matchMode = "bo5"; // 'bo3' | 'bo5' | 'endless'
      let aiStyle = "adaptive"; // 'random' | 'adaptive'
      let playerScore = 0;
      let aiScore = 0;
      let streak = 0;
      let roundHistory = [];
      let playerHistory = [];
      let playerChoice = null;
      let aiChoice = null;
      let roundOutcome = null; // 'win' | 'lose' | 'draw' | null
      let busy = false;
      let matchFinished = false;
      let revealTimer = null;
      let rivalNote = "";
      let rivalBusy = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      function targetWins() {
        if (matchMode === "bo3") return 2;
        if (matchMode === "bo5") return 3;
        return Infinity;
      }

      function pickAiChoice() {
        if (aiStyle === "random" || playerHistory.length < 3) {
          return CHOICES[Math.floor(Math.random() * 3)];
        }
        // Adaptive AI: look at transitions from last player move + overall bias
        const last = playerHistory[playerHistory.length - 1];
        const nextCounts = { rock: 0, paper: 0, scissors: 0 };
        for (let i = 0; i < playerHistory.length - 1; i++) {
          if (playerHistory[i] === last) {
            nextCounts[playerHistory[i + 1]] += 1;
          }
        }
        const totalTrans = nextCounts.rock + nextCounts.paper + nextCounts.scissors;
        let predicted = null;
        if (totalTrans > 0 && Math.random() < 0.72) {
          predicted = Object.keys(nextCounts).reduce((a, b) => (nextCounts[a] >= nextCounts[b] ? a : b));
        } else {
          const freq = { rock: 0, paper: 0, scissors: 0 };
          playerHistory.slice(-8).forEach((m) => (freq[m] += 1));
          predicted = Object.keys(freq).reduce((a, b) => (freq[a] >= freq[b] ? a : b));
        }
        // Keep 20% randomness so AI isn't purely deterministic
        if (Math.random() < 0.2) {
          return CHOICES[Math.floor(Math.random() * 3)];
        }
        return COUNTERS[predicted];
      }

      function render() {
        const stored = GZ.storage.getState().stats.rps;
        const target = targetWins();
        root.innerHTML = `
          <div class="game-hud">
            <div class="hud-stats">
              <div class="hud-pill">
                <span class="hud-pill-label">You</span>
                <span class="hud-pill-value" style="color:#38BDF8">${playerScore}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">AI</span>
                <span class="hud-pill-value" style="color:#F43F5E">${aiScore}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Streak</span>
                <span class="hud-pill-value" style="color:#F59E0B">${streak}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Best Streak</span>
                <span class="hud-pill-value">${stored.bestStreak}</span>
              </div>
            </div>
            <div class="hud-controls">
              <div class="seg-group" role="group" aria-label="Match Length">
                <button type="button" class="seg-btn ${matchMode === "bo3" ? "active" : ""}" data-mm="bo3">Best of 3</button>
                <button type="button" class="seg-btn ${matchMode === "bo5" ? "active" : ""}" data-mm="bo5">Best of 5</button>
                <button type="button" class="seg-btn ${matchMode === "endless" ? "active" : ""}" data-mm="endless">Endless</button>
              </div>
              <div class="seg-group" role="group" aria-label="AI Style">
                <button type="button" class="seg-btn ${aiStyle === "adaptive" ? "active" : ""}" data-ai="adaptive">Adaptive AI</button>
                <button type="button" class="seg-btn ${aiStyle === "random" ? "active" : ""}" data-ai="random">Fair Random</button>
              </div>
            </div>
          </div>

          <div class="game-banner-status ${
            roundOutcome === "win" ? "win" : roundOutcome === "lose" ? "lose" : roundOutcome === "draw" ? "draw" : ""
          }" id="rps-status"></div>

          <div class="rps-arena">
            <div class="rps-fighter">
              <span class="rps-fighter-label">You</span>
              <div class="rps-hand-stage ${busy ? "shaking" : roundOutcome === "win" ? "winner" : roundOutcome === "lose" ? "loser" : ""}">
                ${handSvg(busy ? "rock" : playerChoice, "#38BDF8")}
              </div>
              <strong>${busy ? "..." : playerChoice ? playerChoice.toUpperCase() : "Choose"}</strong>
            </div>

            <div class="rps-vs">VS</div>

            <div class="rps-fighter">
              <span class="rps-fighter-label">${aiStyle === "adaptive" ? "Adaptive AI" : "Random AI"}</span>
              <div class="rps-hand-stage ${busy ? "shaking" : roundOutcome === "lose" ? "winner" : roundOutcome === "win" ? "loser" : ""}">
                ${handSvg(busy ? "rock" : aiChoice, "#F43F5E")}
              </div>
              <strong>${busy ? "..." : aiChoice ? aiChoice.toUpperCase() : "Waiting"}</strong>
            </div>
          </div>

          <div class="rps-choices">
            <button type="button" class="rps-btn" data-choice="rock" ${busy || matchFinished ? "disabled" : ""}>
              ${handSvg("rock", "#F59E0B")}
              <span class="rps-btn-name">Rock</span>
              <span class="rps-btn-key">Key: R / 1</span>
            </button>
            <button type="button" class="rps-btn" data-choice="paper" ${busy || matchFinished ? "disabled" : ""}>
              ${handSvg("paper", "#38BDF8")}
              <span class="rps-btn-name">Paper</span>
              <span class="rps-btn-key">Key: P / 2</span>
            </button>
            <button type="button" class="rps-btn" data-choice="scissors" ${busy || matchFinished ? "disabled" : ""}>
              ${handSvg("scissors", "#F43F5E")}
              <span class="rps-btn-name">Scissors</span>
              <span class="rps-btn-key">Key: S / 3</span>
            </button>
          </div>

          ${
            matchFinished
              ? `<button type="button" class="btn-primary" id="rps-play-again">Play New Match</button>`
              : ""
          }
          ${
            GZ.gemini && GZ.gemini.getStatus().ready && roundHistory.length > 0
              ? `<button type="button" class="btn-secondary" id="rps-ai-read" style="font-size:0.84rem;" ${rivalBusy ? "disabled" : ""}>${rivalBusy ? "Reading patterns..." : "Ask Gemini Rival Analysis"}</button>`
              : ""
          }
          ${rivalNote ? `<div class="ai-coach-card" style="max-width:560px"><span class="ai-coach-label">Gemini Rival Read</span><div>${rivalNote.replace(/</g, "&lt;")}</div></div>` : ""}

          <div class="rps-history">
            ${roundHistory
              .slice(-10)
              .map((r, i) => `<span class="rps-round-dot ${r.code}">${roundHistory.length > 10 ? roundHistory.length - 10 + i + 1 : i + 1}: ${r.label}</span>`)
              .join("")}
          </div>
        `;

        const statusEl = root.querySelector("#rps-status");
        if (busy) {
          statusEl.textContent = "Rock... Paper... Scissors... Shoot!";
        } else if (matchFinished) {
          statusEl.textContent = playerScore >= target ? `Match Victory! (${playerScore}–${aiScore})` : `Match Lost (${playerScore}–${aiScore})`;
        } else if (roundOutcome === "win") {
          statusEl.textContent = `You win the round! ${capitalize(playerChoice)} beats ${capitalize(aiChoice)}.`;
        } else if (roundOutcome === "lose") {
          statusEl.textContent = `AI wins the round! ${capitalize(aiChoice)} beats ${capitalize(playerChoice)}.`;
        } else if (roundOutcome === "draw") {
          statusEl.textContent = `Tie! Both chose ${capitalize(playerChoice)}.`;
        } else {
          statusEl.textContent =
            target === Infinity ? "Endless Streak Mode — Keep winning!" : `First to ${target} wins! Make your move.`;
        }

        root.querySelectorAll("[data-choice]").forEach((btn) =>
          btn.addEventListener("click", () => playRound(btn.dataset.choice))
        );
        root.querySelectorAll("[data-mm]").forEach((btn) =>
          btn.addEventListener("click", () => {
            GZ.audio.play("click");
            matchMode = btn.dataset.mm;
            resetMatch();
          })
        );
        root.querySelectorAll("[data-ai]").forEach((btn) =>
          btn.addEventListener("click", () => {
            GZ.audio.play("click");
            aiStyle = btn.dataset.ai;
            resetMatch();
          })
        );
        const playAgain = root.querySelector("#rps-play-again");
        if (playAgain) {
          playAgain.addEventListener("click", () => {
            GZ.audio.play("click");
            resetMatch();
          });
        }
        const rivalBtn = root.querySelector("#rps-ai-read");
        if (rivalBtn) {
          rivalBtn.addEventListener("click", async () => {
            rivalBusy = true;
            render();
            try {
              const res = await GZ.gemini.getCoachTip(
                "Rock Paper Scissors Pro",
                `Score You ${playerScore} - AI ${aiScore}, Streak ${streak}, Player moves: ${playerHistory.slice(-8).join(", ")}`
              );
              rivalNote = res.message;
            } catch (err) {
              rivalNote = err.message;
            }
            rivalBusy = false;
            render();
          });
        }
      }

      function capitalize(s) {
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
      }

      function playRound(choice) {
        if (busy || matchFinished) return;
        const chosenAi = pickAiChoice();
        playerHistory.push(choice);
        busy = true;
        GZ.audio.play("click");
        render();

        clearTimeout(revealTimer);
        revealTimer = setTimeout(() => {
          busy = false;
          playerChoice = choice;
          aiChoice = chosenAi;

          if (choice === chosenAi) {
            roundOutcome = "draw";
            roundHistory.push({ code: "d", label: "Draw" });
            GZ.audio.play("move");
            GZ.storage.recordResult("rps", {
              won: false,
              xp: 5,
              updateStats: (s) => {
                s.played += 1;
                s.draws += 1;
              }
            });
          } else if (
            (choice === "rock" && chosenAi === "scissors") ||
            (choice === "paper" && chosenAi === "rock") ||
            (choice === "scissors" && chosenAi === "paper")
          ) {
            roundOutcome = "win";
            playerScore += 1;
            streak += 1;
            roundHistory.push({ code: "w", label: "Win" });
            GZ.audio.play("match");
            GZ.storage.recordResult("rps", {
              won: true,
              xp: 16,
              updateStats: (s) => {
                s.played += 1;
                s.wins += 1;
                s.bestStreak = Math.max(s.bestStreak, streak);
              }
            });
          } else {
            roundOutcome = "lose";
            aiScore += 1;
            streak = 0;
            roundHistory.push({ code: "l", label: "Loss" });
            GZ.audio.play("wrong");
            GZ.storage.recordResult("rps", {
              won: false,
              xp: 6,
              updateStats: (s) => {
                s.played += 1;
                s.losses += 1;
              }
            });
          }

          const target = targetWins();
          if (playerScore >= target || aiScore >= target) {
            matchFinished = true;
            if (playerScore >= target) {
              GZ.audio.play("win");
            } else {
              GZ.audio.play("lose");
            }
          }
          render();
        }, 360);
      }

      function resetMatch() {
        clearTimeout(revealTimer);
        playerScore = 0;
        aiScore = 0;
        roundHistory = [];
        playerChoice = null;
        aiChoice = null;
        roundOutcome = null;
        busy = false;
        matchFinished = false;
        rivalNote = "";
        render();
      }

      function onKeyDown(e) {
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
        const k = e.key.toLowerCase();
        if (k === "r" || k === "1") playRound("rock");
        else if (k === "p" || k === "2") playRound("paper");
        else if (k === "s" || k === "3") playRound("scissors");
      }

      window.addEventListener("keydown", onKeyDown);
      GZ.storage.recordGameStart("rps");
      resetMatch();

      return () => {
        clearTimeout(revealTimer);
        window.removeEventListener("keydown", onKeyDown);
      };
    }
  };
})();
