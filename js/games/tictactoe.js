(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const WIN_PATTERNS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function checkWinner(board) {
    for (const pattern of WIN_PATTERNS) {
      const [a, b, c] = pattern;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], pattern };
      }
    }
    if (board.every((cell) => cell !== "")) {
      return { winner: "DRAW", pattern: null };
    }
    return null;
  }

  function minimax(board, depth, isMax, aiMark, humanMark) {
    const res = checkWinner(board);
    if (res) {
      if (res.winner === aiMark) return 10 - depth;
      if (res.winner === humanMark) return depth - 10;
      return 0;
    }

    if (isMax) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] === "") {
          board[i] = aiMark;
          best = Math.max(best, minimax(board, depth + 1, false, aiMark, humanMark));
          board[i] = "";
        }
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] === "") {
          board[i] = humanMark;
          best = Math.min(best, minimax(board, depth + 1, true, aiMark, humanMark));
          board[i] = "";
        }
      }
      return best;
    }
  }

  function pickAiMove(board, difficulty, aiMark, humanMark) {
    const empty = [];
    for (let i = 0; i < 9; i++) {
      if (board[i] === "") empty.push(i);
    }
    if (empty.length === 0) return -1;

    // Opening optimization if center is free on unbeatable/smart
    if (empty.length === 9 && difficulty === "unbeatable") {
      const openings = [0, 2, 4, 6, 8];
      return openings[Math.floor(Math.random() * openings.length)];
    }

    if (difficulty === "casual" && Math.random() < 0.55) {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    if (difficulty === "smart") {
      // Win immediately if possible
      for (const idx of empty) {
        board[idx] = aiMark;
        if (checkWinner(board)?.winner === aiMark) {
          board[idx] = "";
          return idx;
        }
        board[idx] = "";
      }
      // Block immediate win 80% of the time
      if (Math.random() < 0.85) {
        for (const idx of empty) {
          board[idx] = humanMark;
          if (checkWinner(board)?.winner === humanMark) {
            board[idx] = "";
            return idx;
          }
          board[idx] = "";
        }
      }
      if (board[4] === "" && Math.random() < 0.6) return 4;
      return empty[Math.floor(Math.random() * empty.length)];
    }

    // Unbeatable depth-aware minimax with randomized tie-breaking
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const idx of empty) {
      board[idx] = aiMark;
      const score = minimax(board, 0, false, aiMark, humanMark);
      board[idx] = "";
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function svgMark(mark) {
    if (mark === "X") {
      return `<svg class="ttt-mark" viewBox="0 0 60 60" fill="none"><path d="M14 14 46 46M46 14 14 46" stroke="#38BDF8" stroke-width="6.5" stroke-linecap="round"/></svg>`;
    }
    return `<svg class="ttt-mark" viewBox="0 0 60 60" fill="none"><circle cx="30" cy="30" r="17" stroke="#F43F5E" stroke-width="6.5"/></svg>`;
  }

  GZ.games.tictactoe = {
    id: "tictactoe",
    title: "Tic-Tac-Toe Arena",
    genre: "Strategy",
    category: "classic",
    status: "Upgraded",
    accent: "#38BDF8",
    shortDesc: "Classic 3x3 strategy with Casual, Smart, or Unbeatable Minimax AI plus local 2-Player Pass & Play.",
    tags: ["1P vs AI", "2P Local", "Minimax"],
    rules: [
      "Choose between Solo vs AI (Casual, Smart, or Unbeatable Minimax) or 2-Player Pass & Play.",
      "In AI mode, you can play as X (moves first) or O (AI opens).",
      "Align 3 marks horizontally, vertically, or diagonally to win the round."
    ],
    getBestLabel(stats) {
      return stats.wins > 0 ? `${stats.wins} Wins · Streak ${stats.bestStreak}` : "Ready to play";
    },
    mount(container) {
      let mode = "ai"; // 'ai' | 'pvp'
      let difficulty = "smart"; // 'casual' | 'smart' | 'unbeatable'
      let humanMark = "X";
      let board = Array(9).fill("");
      let currentTurn = "X";
      let gameActive = true;
      let aiThinking = false;
      let aiTimer = null;
      let session = { x: 0, o: 0, draws: 0 };
      let coachHint = "";
      let coachBusy = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      function render() {
        const stored = GZ.storage.getState().stats.tictactoe;
        root.innerHTML = `
          <div class="game-hud">
            <div class="hud-stats">
              <div class="hud-pill">
                <span class="hud-pill-label">${mode === "ai" ? (humanMark === "X" ? "You (X)" : "AI (X)") : "Player X"}</span>
                <span class="hud-pill-value" style="color:#38BDF8">${session.x}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Draws</span>
                <span class="hud-pill-value" style="color:#F59E0B">${session.draws}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">${mode === "ai" ? (humanMark === "O" ? "You (O)" : "AI (O)") : "Player O"}</span>
                <span class="hud-pill-value" style="color:#F43F5E">${session.o}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">All-Time Streak</span>
                <span class="hud-pill-value">${stored.bestStreak}</span>
              </div>
            </div>
            <div class="hud-controls">
              <div class="seg-group" role="group" aria-label="Game Mode">
                <button type="button" class="seg-btn ${mode === "ai" ? "active" : ""}" data-mode="ai">vs AI</button>
                <button type="button" class="seg-btn ${mode === "pvp" ? "active" : ""}" data-mode="pvp">2 Players</button>
              </div>
              ${
                mode === "ai"
                  ? `<div class="seg-group" role="group" aria-label="AI Difficulty">
                      <button type="button" class="seg-btn ${difficulty === "casual" ? "active" : ""}" data-diff="casual">Casual</button>
                      <button type="button" class="seg-btn ${difficulty === "smart" ? "active" : ""}" data-diff="smart">Smart</button>
                      <button type="button" class="seg-btn ${difficulty === "unbeatable" ? "active" : ""}" data-diff="unbeatable">Unbeatable</button>
                    </div>
                    <div class="seg-group" role="group" aria-label="Play Side">
                      <button type="button" class="seg-btn ${humanMark === "X" ? "active" : ""}" data-side="X">Play X</button>
                      <button type="button" class="seg-btn ${humanMark === "O" ? "active" : ""}" data-side="O">Play O</button>
                    </div>`
                  : ""
              }
            </div>
          </div>

          <div class="game-banner-status" id="ttt-status"></div>

          <div class="ttt-board-wrap">
            <div class="ttt-board" id="ttt-board"></div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="btn-primary" id="ttt-new-round">New Round</button>
            <button type="button" class="btn-secondary" id="ttt-reset-session">Reset Scoreboard</button>
            ${
              GZ.gemini && GZ.gemini.getStatus().ready
                ? `<button type="button" class="btn-secondary" id="ttt-ai-hint" ${coachBusy ? "disabled" : ""}>${coachBusy ? "Thinking..." : "Ask Gemini Coach"}</button>`
                : ""
            }
          </div>
          ${coachHint ? `<div class="ai-coach-card" style="max-width:460px"><span class="ai-coach-label">Gemini Tactical Coach</span><div>${coachHint.replace(/</g, "&lt;")}</div></div>` : ""}
        `;

        const boardEl = root.querySelector("#ttt-board");
        const statusEl = root.querySelector("#ttt-status");
        const result = checkWinner(board);

        if (result) {
          if (result.winner === "DRAW") {
            statusEl.textContent = "Stalemate — It's a Draw!";
            statusEl.className = "game-banner-status draw";
          } else if (mode === "ai") {
            const humanWon = result.winner === humanMark;
            statusEl.textContent = humanWon ? `Victory! You (${humanMark}) outsmarted the AI` : `AI (${result.winner}) takes this round`;
            statusEl.className = `game-banner-status ${humanWon ? "win" : "lose"}`;
          } else {
            statusEl.textContent = `Player ${result.winner} Wins!`;
            statusEl.className = "game-banner-status win";
          }
        } else if (aiThinking) {
          statusEl.textContent = "AI is calculating its move...";
          statusEl.className = "game-banner-status";
        } else if (mode === "ai") {
          statusEl.textContent = currentTurn === humanMark ? `Your Turn (${humanMark})` : `AI's Turn (${currentTurn})`;
          statusEl.className = "game-banner-status";
        } else {
          statusEl.textContent = `Player ${currentTurn}'s Turn`;
          statusEl.className = "game-banner-status";
        }

        const winSet = new Set(result?.pattern || []);
        for (let i = 0; i < 9; i++) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `ttt-cell ${winSet.has(i) ? "win-cell" : ""}`;
          btn.setAttribute("aria-label", `Square ${i + 1}${board[i] ? ` (${board[i]})` : ""}`);
          if (board[i]) {
            btn.innerHTML = svgMark(board[i]);
            btn.disabled = true;
          } else if (!gameActive || aiThinking) {
            btn.disabled = true;
          }
          btn.addEventListener("click", () => handleMove(i));
          boardEl.appendChild(btn);
        }

        root.querySelectorAll("[data-mode]").forEach((b) =>
          b.addEventListener("click", () => {
            GZ.audio.play("click");
            mode = b.dataset.mode;
            session = { x: 0, o: 0, draws: 0 };
            startRound();
          })
        );
        root.querySelectorAll("[data-diff]").forEach((b) =>
          b.addEventListener("click", () => {
            GZ.audio.play("click");
            difficulty = b.dataset.diff;
            startRound();
          })
        );
        root.querySelectorAll("[data-side]").forEach((b) =>
          b.addEventListener("click", () => {
            GZ.audio.play("click");
            humanMark = b.dataset.side;
            startRound();
          })
        );
        root.querySelector("#ttt-new-round").addEventListener("click", () => {
          GZ.audio.play("click");
          startRound();
        });
        root.querySelector("#ttt-reset-session").addEventListener("click", () => {
          GZ.audio.play("click");
          session = { x: 0, o: 0, draws: 0 };
          startRound();
        });
        const hintBtn = root.querySelector("#ttt-ai-hint");
        if (hintBtn) {
          hintBtn.addEventListener("click", async () => {
            coachBusy = true;
            render();
            try {
              const boardStr = board.map((c, idx) => c || idx).join("|");
              const res = await GZ.gemini.getCoachTip(
                "Tic-Tac-Toe Arena",
                `Mode: ${mode}, Difficulty: ${difficulty}, CurrentTurn: ${currentTurn}, Board (0-8): ${boardStr}`
              );
              coachHint = res.message;
            } catch (err) {
              coachHint = err.message;
            }
            coachBusy = false;
            render();
          });
        }
      }

      function finishRound(res) {
        gameActive = false;
        if (res.winner === "DRAW") {
          session.draws += 1;
          GZ.audio.play("move");
          GZ.storage.recordResult("tictactoe", {
            won: false,
            xp: 12,
            updateStats: (s) => {
              s.played += 1;
              s.draws += 1;
            }
          });
        } else {
          if (res.winner === "X") session.x += 1;
          else session.o += 1;

          const humanWon = mode === "pvp" || res.winner === humanMark;
          GZ.audio.play(humanWon ? "win" : "lose");
          const diffBonus = mode === "ai" && humanWon ? (difficulty === "unbeatable" ? 45 : difficulty === "smart" ? 30 : 20) : 20;

          GZ.storage.recordResult("tictactoe", {
            won: humanWon,
            xp: humanWon ? diffBonus : 10,
            updateStats: (s) => {
              s.played += 1;
              if (humanWon) {
                s.wins += 1;
                s.currentStreak += 1;
                s.bestStreak = Math.max(s.bestStreak, s.currentStreak);
              } else {
                s.losses += 1;
                s.currentStreak = 0;
              }
            }
          });
        }
        render();
      }

      function handleMove(index) {
        if (!gameActive || aiThinking || board[index] !== "") return;
        board[index] = currentTurn;
        GZ.audio.play("move");

        const res = checkWinner(board);
        if (res) {
          finishRound(res);
          return;
        }

        currentTurn = currentTurn === "X" ? "O" : "X";

        if (mode === "ai" && currentTurn !== humanMark) {
          scheduleAiTurn();
        } else {
          render();
        }
      }

      function scheduleAiTurn() {
        aiThinking = true;
        render();
        clearTimeout(aiTimer);
        aiTimer = setTimeout(() => {
          aiThinking = false;
          if (!gameActive) return;
          const aiMark = humanMark === "X" ? "O" : "X";
          const move = pickAiMove(board, difficulty, aiMark, humanMark);
          if (move >= 0) {
            board[move] = aiMark;
            GZ.audio.play("move");
          }
          const res = checkWinner(board);
          if (res) {
            finishRound(res);
          } else {
            currentTurn = humanMark;
            render();
          }
        }, 380);
      }

      function startRound() {
        clearTimeout(aiTimer);
        board = Array(9).fill("");
        currentTurn = "X";
        gameActive = true;
        aiThinking = false;
        coachHint = "";
        if (mode === "ai" && humanMark === "O") {
          scheduleAiTurn();
        } else {
          render();
        }
      }

      GZ.storage.recordGameStart("tictactoe");
      startRound();

      return () => {
        clearTimeout(aiTimer);
      };
    }
  };
})();
