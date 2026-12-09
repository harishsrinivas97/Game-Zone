(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  function emptyGrid() {
    return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  }

  function cloneGrid(g) {
    return g.map((row) => row.slice());
  }

  function tileClass(val) {
    if (!val) return "tile-2048";
    if (val === 2048) return "tile-2048 tile-2048-val";
    if (val > 2048) return "tile-2048 tile-super";
    return `tile-2048 tile-${val}`;
  }

  function slideRowLeft(row) {
    const nonZero = row.filter((v) => v !== 0);
    const result = [];
    let gained = 0;
    let i = 0;
    while (i < nonZero.length) {
      if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
        const merged = nonZero[i] * 2;
        result.push(merged);
        gained += merged;
        i += 2;
      } else {
        result.push(nonZero[i]);
        i += 1;
      }
    }
    while (result.length < 4) result.push(0);
    return { row: result, gained };
  }

  function rotateClockwise(g) {
    const out = emptyGrid();
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        out[c][3 - r] = g[r][c];
      }
    }
    return out;
  }

  function canMoveAny(g) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (g[r][c] === 0) return true;
        if (r < 3 && g[r][c] === g[r + 1][c]) return true;
        if (c < 3 && g[r][c] === g[r][c + 1]) return true;
      }
    }
    return false;
  }

  GZ.games.game2048 = {
    id: "game2048",
    title: "2048 Fusion",
    genre: "Number Puzzle",
    category: "puzzle",
    status: "New",
    accent: "#F59E0B",
    shortDesc: "Slide & merge matching tiles toward 2048 with Undo support, swipe gestures, and endless high-score chasing.",
    tags: ["Strategy", "Undo Support", "Swipe / Keys"],
    rules: [
      "Use Arrow keys, WASD, or swipe on the board to slide all tiles.",
      "Matching tiles collide and merge into double their value.",
      "You get up to 3 Undos per game. Reach 2048 — or keep pushing to 4096+!"
    ],
    getBestLabel(stats) {
      return stats.bestScore > 0 ? `Best: ${stats.bestScore} (Max ${stats.highestTile})` : "Reach 2048";
    },
    mount(container) {
      let grid = emptyGrid();
      let score = 0;
      let undoStack = [];
      let undosLeft = 3;
      let won2048 = false;
      let keepGoing = false;
      let gameOver = false;
      let recordedEnd = false;
      let lastSpawnKey = null;
      let coachTip = "";
      let coachBusy = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      function addRandomTile() {
        const empty = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (grid[r][c] === 0) empty.push([r, c]);
          }
        }
        if (empty.length === 0) return false;
        const [r, c] = empty[Math.floor(Math.random() * empty.length)];
        grid[r][c] = Math.random() < 0.9 ? 2 : 4;
        lastSpawnKey = `${r},${c}`;
        return true;
      }

      function highestTile() {
        let max = 0;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (grid[r][c] > max) max = grid[r][c];
          }
        }
        return max;
      }

      function startNewGame() {
        grid = emptyGrid();
        score = 0;
        undoStack = [];
        undosLeft = 3;
        won2048 = false;
        keepGoing = false;
        gameOver = false;
        recordedEnd = false;
        coachTip = "";
        addRandomTile();
        addRandomTile();
        render();
      }

      function move(direction) {
        if (gameOver || (won2048 && !keepGoing)) return;

        // Rotate grid so every direction becomes a left slide:
        // 0: left (0 rot), 1: down (1 rot), 2: right (2 rot), 3: up (3 rot)
        const rotMap = { left: 0, down: 1, right: 2, up: 3 };
        const rots = rotMap[direction];
        let working = cloneGrid(grid);
        for (let i = 0; i < rots; i++) working = rotateClockwise(working);

        let moved = false;
        let gainedTotal = 0;
        const nextWorking = working.map((row) => {
          const res = slideRowLeft(row);
          if (res.row.some((v, idx) => v !== row[idx])) moved = true;
          gainedTotal += res.gained;
          return res.row;
        });

        if (!moved) return;

        // Rotate back
        let finalGrid = nextWorking;
        for (let i = 0; i < (4 - rots) % 4; i++) finalGrid = rotateClockwise(finalGrid);

        undoStack.push({ grid: cloneGrid(grid), score });
        if (undoStack.length > 5) undoStack.shift();

        grid = finalGrid;
        score += gainedTotal;
        addRandomTile();

        const maxTile = highestTile();
        if (gainedTotal > 0) GZ.audio.play(gainedTotal >= 64 ? "bonus" : "eat");
        else GZ.audio.play("move");

        // Save peak tile / score dynamically so progress isn't lost mid-run
        const s = GZ.storage.getState().stats.game2048;
        if (score > s.bestScore || maxTile > s.highestTile) {
          GZ.storage.recordResult("game2048", {
            played: 0,
            won: maxTile >= 2048,
            xp: gainedTotal >= 64 ? 12 : 2,
            updateStats: (st) => {
              st.bestScore = Math.max(st.bestScore, score);
              st.highestTile = Math.max(st.highestTile, maxTile);
            }
          });
        }

        if (!won2048 && maxTile >= 2048) {
          won2048 = true;
          GZ.audio.play("win");
        }

        if (!canMoveAny(grid)) {
          gameOver = true;
          GZ.audio.play("lose");
          if (!recordedEnd) {
            recordedEnd = true;
            GZ.storage.recordResult("game2048", {
              won: maxTile >= 2048,
              xp: Math.max(10, Math.round(score / 40)),
              updateStats: (st) => {
                st.played += 1;
                if (maxTile >= 2048) st.wins += 1;
                st.bestScore = Math.max(st.bestScore, score);
                st.highestTile = Math.max(st.highestTile, maxTile);
              }
            });
          }
        }
        render();
      }

      function undoMove() {
        if (undosLeft <= 0 || undoStack.length === 0) return;
        const prev = undoStack.pop();
        grid = prev.grid;
        score = prev.score;
        undosLeft -= 1;
        gameOver = false;
        lastSpawnKey = null;
        GZ.audio.play("flip");
        render();
      }

      function render() {
        const stored = GZ.storage.getState().stats.game2048;
        const best = Math.max(score, stored.bestScore);
        const maxTile = highestTile();

        root.innerHTML = `
          <div class="game-hud" style="max-width:520px">
            <div class="hud-stats">
              <div class="hud-pill">
                <span class="hud-pill-label">Score</span>
                <span class="hud-pill-value" style="color:#F59E0B">${score}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Best</span>
                <span class="hud-pill-value">${best}</span>
              </div>
              <div class="hud-pill">
                <span class="hud-pill-label">Top Tile</span>
                <span class="hud-pill-value" style="color:#38BDF8">${maxTile}</span>
              </div>
            </div>
            <div class="hud-controls">
              <button type="button" class="btn-ghost" id="g2048-undo" ${undosLeft <= 0 || undoStack.length === 0 ? "disabled" : ""}>
                Undo (${undosLeft})
              </button>
              <button type="button" class="btn-ghost" id="g2048-new">New Game</button>
              ${
                GZ.gemini && GZ.gemini.getStatus().ready
                  ? `<button type="button" class="btn-ghost" id="g2048-ai" ${coachBusy ? "disabled" : ""}>${coachBusy ? "Thinking..." : "AI Tip"}</button>`
                  : ""
              }
            </div>
          </div>
          ${coachTip ? `<div class="ai-coach-card" style="max-width:520px"><span class="ai-coach-label">Gemini 2048 Strategist</span><div>${coachTip.replace(/</g, "&lt;")}</div></div>` : ""}

          ${
            won2048 && !keepGoing
              ? `<div class="game-banner-status win">
                  You forged 2048!
                  <button type="button" class="btn-primary" id="g2048-keep" style="margin-left:10px;padding:6px 12px;font-size:0.82rem;">Keep Going</button>
                </div>`
              : gameOver
              ? `<div class="game-banner-status lose">No moves left! Final Score: ${score}</div>`
              : ""
          }

          <div class="board-2048-wrap" id="board-2048-wrap">
            <div class="grid-2048">
              ${grid
                .map((row, r) =>
                  row
                    .map((val, c) => {
                      const pop = lastSpawnKey === `${r},${c}` ? "pop" : "";
                      return `<div class="${tileClass(val)} ${pop}">${val || ""}</div>`;
                    })
                    .join("")
                )
                .join("")}
            </div>
          </div>

          <div class="controls-caption">Controls: Arrow Keys / WASD · Swipe or Drag on Board</div>
        `;

        root.querySelector("#g2048-undo").addEventListener("click", undoMove);
        root.querySelector("#g2048-new").addEventListener("click", () => {
          GZ.audio.play("click");
          startNewGame();
        });
        const aiBtn = root.querySelector("#g2048-ai");
        if (aiBtn) {
          aiBtn.addEventListener("click", async () => {
            coachBusy = true;
            render();
            try {
              const rowsText = grid.map((r) => r.join(",")).join(" / ");
              const res = await GZ.gemini.getCoachTip(
                "2048 Fusion",
                `Score: ${score}, MaxTile: ${maxTile}, Grid rows: [${rowsText}]`
              );
              coachTip = res.message;
            } catch (err) {
              coachTip = err.message;
            }
            coachBusy = false;
            render();
          });
        }
        const keepBtn = root.querySelector("#g2048-keep");
        if (keepBtn) {
          keepBtn.addEventListener("click", () => {
            GZ.audio.play("click");
            keepGoing = true;
            render();
          });
        }

        const wrap = root.querySelector("#board-2048-wrap");
        let startPt = null;
        wrap.addEventListener("pointerdown", (e) => {
          startPt = { x: e.clientX, y: e.clientY };
        });
        wrap.addEventListener("pointerup", (e) => {
          if (!startPt) return;
          const dx = e.clientX - startPt.x;
          const dy = e.clientY - startPt.y;
          startPt = null;
          if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
          if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
          else move(dy > 0 ? "down" : "up");
        });
      }

      function onKeyDown(e) {
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
        const k = e.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
          e.preventDefault();
        }
        if (k === "arrowleft" || k === "a") move("left");
        else if (k === "arrowright" || k === "d") move("right");
        else if (k === "arrowup" || k === "w") move("up");
        else if (k === "arrowdown" || k === "s") move("down");
      }

      window.addEventListener("keydown", onKeyDown);
      GZ.storage.recordGameStart("game2048");
      startNewGame();

      return () => {
        window.removeEventListener("keydown", onKeyDown);
      };
    }
  };
})();
