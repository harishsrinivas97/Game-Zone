(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const GRID = 20;
  const SIZE = 480;
  const CELL = SIZE / GRID;

  const SPEED_PRESETS = {
    chill: { label: "Relaxed", baseMs: 230, minMs: 165, stepDec: 0.8 },
    arcade: { label: "Normal", baseMs: 175, minMs: 118, stepDec: 1.0 },
    turbo: { label: "Fast", baseMs: 122, minMs: 85, stepDec: 0.7 }
  };

  function buildArenaObstacles(level) {
    const blocks = [];
    if (level <= 1) return blocks;
    if (level === 2) {
      // Corner guard pillars (safe from center y=10)
      [
        [4, 4], [5, 4], [4, 5],
        [15, 4], [14, 4], [15, 5],
        [4, 15], [5, 15], [4, 14],
        [15, 15], [14, 15], [15, 14]
      ].forEach(([x, y]) => blocks.push({ x, y }));
    } else if (level === 3) {
      for (let x = 5; x <= 14; x++) {
        if (x !== 9 && x !== 10) {
          blocks.push({ x, y: 4 });
          blocks.push({ x, y: 15 });
        }
      }
    } else {
      for (let y = 3; y <= 6; y++) {
        blocks.push({ x: 4, y });
        blocks.push({ x: 15, y });
      }
      for (let y = 13; y <= 16; y++) {
        blocks.push({ x: 4, y });
        blocks.push({ x: 15, y });
      }
    }
    return blocks;
  }

  GZ.games.snake = {
    id: "snake",
    title: "Cyber Snake",
    genre: "Arcade Classic",
    category: "arcade",
    status: "New",
    accent: "#10B981",
    shortDesc: "Balanced Neon Snake with Relaxed/Normal/Fast speeds, progressive levels, optional Obstacle Arenas, and AI Run Coaching.",
    tags: ["Balanced Speed", "Level Arenas", "AI Coach"],
    rules: [
      "Steer with Arrow keys, WASD, touch swipe, or the on-screen D-Pad.",
      "Choose Relaxed, Normal (default), or Fast speed — speeds scale gently as you level up every 50 points.",
      "Switch between Open Grid or Level Arenas (which introduce symmetric neon barriers from Level 2+)."
    ],
    getBestLabel(stats) {
      return stats.bestScore > 0 ? `High Score: ${stats.bestScore}` : "Ready to slither";
    },
    mount(container) {
      let speedMode = "arcade";
      let wrapWalls = false;
      let arenaMode = "open"; // 'open' | 'arenas'
      let level = 1;
      let levelBannerUntil = 0;
      let obstacles = [];
      let state = "ready"; // 'ready' | 'playing' | 'paused' | 'over'
      let score = 0;
      let snake = [];
      let dir = { x: 1, y: 0 };
      let dirQueue = [];
      let food = { x: 14, y: 10 };
      let bonus = null;
      let particles = [];
      let lastTick = 0;
      let rafId = null;
      let recordedThisRun = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      root.innerHTML = `
        <div class="game-hud">
          <div class="hud-stats">
            <div class="hud-pill">
              <span class="hud-pill-label">Score</span>
              <span class="hud-pill-value" id="snk-score" style="color:#10B981">0</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Level</span>
              <span class="hud-pill-value" id="snk-level" style="color:#38BDF8">1</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Length</span>
              <span class="hud-pill-value" id="snk-len">3</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Best</span>
              <span class="hud-pill-value" id="snk-best">${GZ.storage.getState().stats.snake.bestScore}</span>
            </div>
          </div>
          <div class="hud-controls">
            <div class="seg-group" aria-label="Speed">
              <button type="button" class="seg-btn" data-spd="chill">Relaxed</button>
              <button type="button" class="seg-btn active" data-spd="arcade">Normal</button>
              <button type="button" class="seg-btn" data-spd="turbo">Fast</button>
            </div>
            <div class="seg-group" aria-label="Arena">
              <button type="button" class="seg-btn active" data-arena="open">Open Grid</button>
              <button type="button" class="seg-btn" data-arena="arenas">Level Arenas</button>
            </div>
            <div class="seg-group" aria-label="Walls">
              <button type="button" class="seg-btn active" data-wall="solid">Solid</button>
              <button type="button" class="seg-btn" data-wall="wrap">Wrap</button>
            </div>
            <button type="button" class="btn-ghost" id="snk-pause-btn">Pause</button>
          </div>
        </div>

        <div class="canvas-stage-wrap">
          <canvas id="snk-canvas" class="arcade-canvas" width="${SIZE}" height="${SIZE}"></canvas>
          <div class="canvas-overlay" id="snk-overlay">
            <h3 id="snk-ov-title">Cyber Snake</h3>
            <p id="snk-ov-desc">Smooth, balanced speed! Collect orbs to level up every 50 points.</p>
            <button type="button" class="btn-primary" id="snk-start-btn">Start Run</button>
            <div id="snk-coach-wrap" style="display:none;max-width:380px;"></div>
          </div>
        </div>

        <div class="touch-dpad" aria-label="Directional Controls">
          <div></div>
          <button type="button" class="dpad-btn" data-d="up">▲</button>
          <div></div>
          <button type="button" class="dpad-btn" data-d="left">◀</button>
          <button type="button" class="dpad-btn" data-d="down">▼</button>
          <button type="button" class="dpad-btn" data-d="right">▶</button>
        </div>
        <div class="controls-caption">Controls: Arrow Keys / WASD · Space or P to Pause</div>
      `;

      const canvas = root.querySelector("#snk-canvas");
      const ctx = canvas.getContext("2d");
      const overlay = root.querySelector("#snk-overlay");
      const ovTitle = root.querySelector("#snk-ov-title");
      const ovDesc = root.querySelector("#snk-ov-desc");
      const startBtn = root.querySelector("#snk-start-btn");
      const pauseBtn = root.querySelector("#snk-pause-btn");
      const coachWrap = root.querySelector("#snk-coach-wrap");
      const scoreEl = root.querySelector("#snk-score");
      const levelEl = root.querySelector("#snk-level");
      const lenEl = root.querySelector("#snk-len");
      const bestEl = root.querySelector("#snk-best");

      function spawnEmptyCell() {
        const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
        obstacles.forEach((o) => occupied.add(`${o.x},${o.y}`));
        if (bonus) occupied.add(`${bonus.x},${bonus.y}`);
        const free = [];
        for (let x = 0; x < GRID; x++) {
          for (let y = 0; y < GRID; y++) {
            if (!occupied.has(`${x},${y}`)) free.push({ x, y });
          }
        }
        return free.length > 0 ? free[Math.floor(Math.random() * free.length)] : { x: 0, y: 0 };
      }

      function refreshObstaclesForLevel() {
        if (arenaMode !== "arenas") {
          obstacles = [];
          return;
        }
        const raw = buildArenaObstacles(level);
        const snakeSet = new Set(snake.map((s) => `${s.x},${s.y}`));
        // Keep immediate front of snake head clear
        const head = snake[0];
        if (head) {
          for (let step = 1; step <= 3; step++) {
            snakeSet.add(`${(head.x + dir.x * step + GRID) % GRID},${(head.y + dir.y * step + GRID) % GRID}`);
          }
        }
        obstacles = raw.filter((o) => !snakeSet.has(`${o.x},${o.y}`));
      }

      function resetWorld() {
        snake = [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 }
        ];
        dir = { x: 1, y: 0 };
        dirQueue = [];
        score = 0;
        level = 1;
        levelBannerUntil = 0;
        bonus = null;
        particles = [];
        recordedThisRun = false;
        refreshObstaclesForLevel();
        food = spawnEmptyCell();
        coachWrap.style.display = "none";
        coachWrap.innerHTML = "";
        updateHud();
      }

      function updateHud() {
        scoreEl.textContent = String(score);
        levelEl.textContent = String(level);
        lenEl.textContent = String(snake.length);
        const best = Math.max(score, GZ.storage.getState().stats.snake.bestScore);
        bestEl.textContent = String(best);
      }

      function showOverlay(title, desc, btnLabel) {
        ovTitle.textContent = title;
        ovDesc.textContent = desc;
        startBtn.textContent = btnLabel;
        overlay.style.display = "flex";
      }

      function hideOverlay() {
        overlay.style.display = "none";
      }

      function startGame() {
        GZ.audio.play("click");
        resetWorld();
        state = "playing";
        lastTick = performance.now();
        hideOverlay();
      }

      function togglePause() {
        if (state === "playing") {
          state = "paused";
          coachWrap.style.display = "none";
          showOverlay("Paused", "Take a breather. Ready when you are.", "Resume");
        } else if (state === "paused") {
          state = "playing";
          lastTick = performance.now();
          hideOverlay();
        }
      }

      function queueDirection(nx, ny) {
        if (state !== "playing") return;
        const lastPlanned = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
        if (nx === -lastPlanned.x && ny === -lastPlanned.y) return;
        if (nx === lastPlanned.x && ny === lastPlanned.y) return;
        if (dirQueue.length < 2) {
          dirQueue.push({ x: nx, y: ny });
          GZ.audio.play("move");
        }
      }

      function emitBurst(gx, gy, color, count = 12) {
        const cx = gx * CELL + CELL / 2;
        const cy = gy * CELL + CELL / 2;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
          const speed = 1.4 + Math.random() * 2.4;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            color
          });
        }
      }

      function currentStepMs() {
        const preset = SPEED_PRESETS[speedMode];
        const eaten = Math.max(0, snake.length - 3);
        return Math.max(preset.minMs, preset.baseMs - eaten * preset.stepDec);
      }

      function stepSimulation(now) {
        if (dirQueue.length > 0) {
          dir = dirQueue.shift();
        }

        let nx = snake[0].x + dir.x;
        let ny = snake[0].y + dir.y;

        if (wrapWalls) {
          nx = (nx + GRID) % GRID;
          ny = (ny + GRID) % GRID;
        } else if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) {
          endRun();
          return;
        }

        if (obstacles.some((o) => o.x === nx && o.y === ny)) {
          endRun();
          return;
        }

        const willEatFood = nx === food.x && ny === food.y;
        const bodyToCheck = willEatFood ? snake : snake.slice(0, -1);
        if (bodyToCheck.some((seg) => seg.x === nx && seg.y === ny)) {
          endRun();
          return;
        }

        const head = { x: nx, y: ny };
        snake.unshift(head);

        let gainedPoints = false;
        if (willEatFood) {
          score += 10;
          gainedPoints = true;
          GZ.audio.play("eat");
          emitBurst(nx, ny, "#FB7185", 14);
          food = spawnEmptyCell();
          if (!bonus && Math.random() < 0.25) {
            const spot = spawnEmptyCell();
            bonus = { x: spot.x, y: spot.y, expiresAt: now + 8000 };
          }
        } else {
          snake.pop();
        }

        if (bonus) {
          if (head.x === bonus.x && head.y === bonus.y) {
            score += 40;
            gainedPoints = true;
            GZ.audio.play("bonus");
            emitBurst(bonus.x, bonus.y, "#FBBF24", 20);
            bonus = null;
          } else if (now >= bonus.expiresAt) {
            bonus = null;
          }
        }

        if (gainedPoints) {
          const newLevel = Math.floor(score / 50) + 1;
          if (newLevel > level) {
            level = newLevel;
            levelBannerUntil = now + 2200;
            GZ.audio.play("powerup");
            refreshObstaclesForLevel();
            if (obstacles.some((o) => o.x === food.x && o.y === food.y)) {
              food = spawnEmptyCell();
            }
          }
        }

        updateHud();
      }

      function endRun() {
        state = "over";
        GZ.audio.play("lose");
        emitBurst(snake[0].x, snake[0].y, "#F43F5E", 22);
        if (!recordedThisRun) {
          recordedThisRun = true;
          GZ.storage.recordResult("snake", {
            won: score >= 100,
            xp: Math.max(8, Math.round(score / 4)),
            updateStats: (s) => {
              s.played += 1;
              s.bestScore = Math.max(s.bestScore, score);
              s.longestLength = Math.max(s.longestLength, snake.length);
            }
          });
        }
        updateHud();
        showOverlay("Game Over", `Final Score: ${score} pts · Level ${level} · Length: ${snake.length}`, "Play Again");

        if (GZ.gemini && GZ.gemini.getStatus().ready) {
          coachWrap.style.display = "block";
          coachWrap.innerHTML = `<button type="button" class="btn-secondary" id="snk-ai-tip" style="font-size:0.8rem;padding:7px 12px;">Get Gemini AI Run Analysis</button>`;
          coachWrap.querySelector("#snk-ai-tip").addEventListener("click", async (e) => {
            e.target.disabled = true;
            e.target.textContent = "Analyzing...";
            try {
              const res = await GZ.gemini.getCoachTip(
                "Cyber Snake",
                `Score: ${score}, Level: ${level}, Length: ${snake.length}, Speed: ${SPEED_PRESETS[speedMode].label}, Arena: ${arenaMode}, Walls: ${wrapWalls ? "Wrap" : "Solid"}`
              );
              coachWrap.innerHTML = `<div class="ai-coach-card"><span class="ai-coach-label">Gemini Coach</span><div>${res.message.replace(/</g, "&lt;")}</div></div>`;
            } catch (err) {
              coachWrap.textContent = err.message;
            }
          });
        }
      }

      function draw(now) {
        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.fillStyle = "#060A14";
        ctx.fillRect(0, 0, SIZE, SIZE);

        ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
        ctx.lineWidth = 1;
        for (let i = 1; i < GRID; i++) {
          const p = i * CELL;
          ctx.beginPath();
          ctx.moveTo(p, 0);
          ctx.lineTo(p, SIZE);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, p);
          ctx.lineTo(SIZE, p);
          ctx.stroke();
        }

        // Arena Obstacles
        obstacles.forEach((o) => {
          ctx.fillStyle = "#334155";
          roundRect(ctx, o.x * CELL + 2, o.y * CELL + 2, CELL - 4, CELL - 4, 5);
          ctx.fill();
          ctx.strokeStyle = "#8B5CF6";
          ctx.lineWidth = 1.5;
          roundRect(ctx, o.x * CELL + 2, o.y * CELL + 2, CELL - 4, CELL - 4, 5);
          ctx.stroke();
        });

        // Food
        const pulse = 1 + Math.sin(now * 0.008) * 0.14;
        const fx = food.x * CELL + CELL / 2;
        const fy = food.y * CELL + CELL / 2;
        ctx.fillStyle = "rgba(244, 63, 94, 0.24)";
        ctx.beginPath();
        ctx.arc(fx, fy, CELL * 0.48 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FB7185";
        ctx.beginPath();
        ctx.arc(fx, fy, CELL * 0.31, 0, Math.PI * 2);
        ctx.fill();

        // Bonus
        if (bonus) {
          const bx = bonus.x * CELL + CELL / 2;
          const by = bonus.y * CELL + CELL / 2;
          const frac = Math.max(0, (bonus.expiresAt - now) / 8000);
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(bx, by, CELL * 0.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();
          ctx.fillStyle = "#FCD34D";
          ctx.beginPath();
          ctx.arc(bx, by, CELL * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }

        // Snake
        for (let i = snake.length - 1; i >= 0; i--) {
          const seg = snake[i];
          const isHead = i === 0;
          const t = 1 - i / Math.max(snake.length, 1);
          const pad = isHead ? 1.5 : 2.5;
          const r = isHead ? 7 : 6;
          ctx.fillStyle = isHead ? "#6EE7B7" : `rgba(16, 185, 129, ${0.45 + t * 0.55})`;
          roundRect(ctx, seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, r);
          ctx.fill();

          if (isHead) {
            ctx.fillStyle = "#064E3B";
            const cx = seg.x * CELL + CELL / 2;
            const cy = seg.y * CELL + CELL / 2;
            ctx.beginPath();
            ctx.arc(cx + dir.x * 4 - dir.y * 4, cy + dir.y * 4 + dir.x * 4, 2.3, 0, Math.PI * 2);
            ctx.arc(cx + dir.x * 4 + dir.y * 4, cy + dir.y * 4 - dir.x * 4, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Level Up Canvas Banner
        if (now < levelBannerUntil && state === "playing") {
          ctx.save();
          ctx.fillStyle = "rgba(11, 15, 25, 0.8)";
          roundRect(ctx, SIZE / 2 - 80, 14, 160, 32, 16);
          ctx.fill();
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1.5;
          roundRect(ctx, SIZE / 2 - 80, 14, 160, 32, 16);
          ctx.stroke();
          ctx.fillStyle = "#38BDF8";
          ctx.font = "bold 14px Space Grotesk, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`LEVEL ${level}!`, SIZE / 2, 30);
          ctx.restore();
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 0.045;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
      }

      function loop(now) {
        if (state === "playing") {
          if (now - lastTick >= currentStepMs()) {
            lastTick = now;
            stepSimulation(now);
          }
        }
        draw(now);
        rafId = requestAnimationFrame(loop);
      }

      function onKeyDown(e) {
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
        const k = e.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
          e.preventDefault();
        }
        if (k === "arrowup" || k === "w") queueDirection(0, -1);
        else if (k === "arrowdown" || k === "s") queueDirection(0, 1);
        else if (k === "arrowleft" || k === "a") queueDirection(-1, 0);
        else if (k === "arrowright" || k === "d") queueDirection(1, 0);
        else if (k === " " || k === "p") {
          if (state === "ready" || state === "over") startGame();
          else togglePause();
        }
      }

      let touchStart = null;
      function onTouchStart(e) {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      function onTouchEnd(e) {
        if (!touchStart) return;
        const dx = e.changedTouches[0].clientX - touchStart.x;
        const dy = e.changedTouches[0].clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
        if (Math.abs(dx) > Math.abs(dy)) queueDirection(dx > 0 ? 1 : -1, 0);
        else queueDirection(0, dy > 0 ? 1 : -1);
      }

      startBtn.addEventListener("click", () => {
        if (state === "paused") togglePause();
        else startGame();
      });
      pauseBtn.addEventListener("click", togglePause);

      root.querySelectorAll("[data-spd]").forEach((btn) =>
        btn.addEventListener("click", () => {
          GZ.audio.play("click");
          speedMode = btn.dataset.spd;
          root.querySelectorAll("[data-spd]").forEach((b) => b.classList.toggle("active", b === btn));
        })
      );

      root.querySelectorAll("[data-arena]").forEach((btn) =>
        btn.addEventListener("click", () => {
          GZ.audio.play("click");
          arenaMode = btn.dataset.arena;
          root.querySelectorAll("[data-arena]").forEach((b) => b.classList.toggle("active", b === btn));
          refreshObstaclesForLevel();
        })
      );

      root.querySelectorAll("[data-wall]").forEach((btn) =>
        btn.addEventListener("click", () => {
          GZ.audio.play("click");
          wrapWalls = btn.dataset.wall === "wrap";
          root.querySelectorAll("[data-wall]").forEach((b) => b.classList.toggle("active", b === btn));
        })
      );

      root.querySelectorAll("[data-d]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = btn.dataset.d;
          if (d === "up") queueDirection(0, -1);
          else if (d === "down") queueDirection(0, 1);
          else if (d === "left") queueDirection(-1, 0);
          else if (d === "right") queueDirection(1, 0);
        })
      );

      window.addEventListener("keydown", onKeyDown);
      canvas.addEventListener("touchstart", onTouchStart, { passive: true });
      canvas.addEventListener("touchend", onTouchEnd, { passive: true });

      GZ.storage.recordGameStart("snake");
      resetWorld();
      showOverlay("Cyber Snake", "Smooth balanced speed! Collect orbs and level up every 50 points.", "Start Run");
      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener("keydown", onKeyDown);
        canvas.removeEventListener("touchstart", onTouchStart);
        canvas.removeEventListener("touchend", onTouchEnd);
      };
    }
  };
})();
