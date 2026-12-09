(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const W = 640;
  const H = 440;

  const BASE_LEVELS = [
    {
      name: "1 · Neon Cascade",
      rows: [
        "1111111111",
        "2222222222",
        "1111111111",
        "1111111111"
      ]
    },
    {
      name: "2 · Armored Vault",
      rows: [
        "2222222222",
        "1122112211",
        "1221111221",
        "1111221111",
        "1111111111"
      ]
    },
    {
      name: "3 · Twin Citadels",
      rows: [
        "2222002222",
        "2112002112",
        "2122112212",
        "1111111111",
        "1101111011"
      ]
    },
    {
      name: "4 · Cyber Matrix",
      rows: [
        "2121212121",
        "1212121212",
        "2221111222",
        "1122222211",
        "1111111111"
      ]
    },
    {
      name: "5 · Titanium Core",
      rows: [
        "3222332223",
        "2112112112",
        "2132222312",
        "1111111111",
        "1011111101"
      ]
    },
    {
      name: "6 · Hypernova Finale",
      rows: [
        "3322332233",
        "2232112322",
        "2122332212",
        "1121221211",
        "1111001111"
      ]
    }
  ];

  const ROW_COLORS = ["#F43F5E", "#FB923C", "#FBBF24", "#34D399", "#38BDF8"];
  const POWERUP_TYPES = [
    { type: "wide", label: "WIDE", color: "#38BDF8" },
    { type: "multi", label: "x3", color: "#A78BFA" },
    { type: "slow", label: "SLOW", color: "#34D399" },
    { type: "life", label: "+1♥", color: "#FB7185" }
  ];

  GZ.games.brickbreaker = {
    id: "brickbreaker",
    title: "Neon Brick Breaker",
    genre: "Action Physics",
    category: "arcade",
    status: "New",
    accent: "#F43F5E",
    shortDesc: "6 progressive levels with 3-HP Titanium bricks, level selector, power-ups, and a Gemini AI Level Architect.",
    tags: ["6 Levels", "AI Level Gen", "Power-Ups"],
    rules: [
      "Move the paddle with your Mouse, Touch drag, or Arrow / A-D keys. Press Space or Click to launch.",
      "Pick any starting level (1–6) from the selector, or use Gemini AI Level Architect to generate a custom themed level!",
      "Catch falling power-ups: WIDE (bigger paddle), x3 (Multi-Ball), SLOW (steady ball), and +1♥ (extra life)."
    ],
    getBestLabel(stats) {
      return stats.bestScore > 0 ? `Best: ${stats.bestScore} · Lv.${stats.highestLevel}` : "6 Levels + AI Gen";
    },
    mount(container) {
      let levels = BASE_LEVELS.map((l) => ({ ...l, rows: l.rows.slice() }));
      let state = "ready"; // 'ready' | 'playing' | 'paused' | 'over' | 'victory'
      let levelIndex = 0;
      let score = 0;
      let lives = 3;
      let combo = 0;
      let paddle = { x: W / 2 - 54, y: H - 28, w: 108, baseW: 108, h: 14, speed: 460 };
      let balls = [];
      let bricks = [];
      let powerups = [];
      let particles = [];
      let wideTimer = 0;
      let slowTimer = 0;
      let keys = { left: false, right: false };
      let rafId = null;
      let lastTime = performance.now();
      let recordedThisRun = false;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      const aiReady = GZ.gemini && GZ.gemini.getStatus().ready;

      root.innerHTML = `
        <div class="game-hud">
          <div class="hud-stats">
            <div class="hud-pill">
              <span class="hud-pill-label">Score</span>
              <span class="hud-pill-value" id="bb-score" style="color:#38BDF8">0</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Level</span>
              <span class="hud-pill-value" id="bb-level">1/${levels.length}</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Lives</span>
              <span class="hud-pill-value" id="bb-lives" style="color:#F43F5E">♥♥♥</span>
            </div>
            <div class="hud-pill">
              <span class="hud-pill-label">Combo</span>
              <span class="hud-pill-value" id="bb-combo" style="color:#F59E0B">0x</span>
            </div>
          </div>
          <div class="hud-controls">
            <select id="bb-level-select" class="quick-select" aria-label="Select Level"></select>
            <button type="button" class="btn-ghost" id="bb-pause-btn">Pause</button>
          </div>
        </div>

        <div class="ai-bar">
          <div class="ai-bar-input-row">
            <input type="text" id="bb-ai-theme" class="ai-inline-input" placeholder="AI Level Theme (e.g., Dragon Gate, Space Crown, Skull)..." maxlength="50" />
            <button type="button" class="btn-secondary" id="bb-ai-gen" style="padding:8px 13px;font-size:0.82rem;">
              ${aiReady ? "Generate AI Level" : "Generate Custom Level"}
            </button>
          </div>
          <span class="mini-tag" id="bb-level-name-tag">Neon Cascade</span>
        </div>

        <div class="canvas-stage-wrap">
          <canvas id="bb-canvas" class="arcade-canvas" width="${W}" height="${H}"></canvas>
          <div class="canvas-overlay" id="bb-overlay">
            <h3 id="bb-ov-title">Neon Brick Breaker</h3>
            <p id="bb-ov-desc">6 progressive levels + AI Level Architect. Catch power-ups and clear the grid!</p>
            <button type="button" class="btn-primary" id="bb-start-btn">Launch Game</button>
          </div>
        </div>

        <div class="touch-paddle-bar">
          <button type="button" id="bb-touch-left">◀ Left</button>
          <button type="button" id="bb-touch-launch">Launch</button>
          <button type="button" id="bb-touch-right">Right ▶</button>
        </div>
        <div class="controls-caption">Controls: Mouse / Touch Drag or A / D / Arrow Keys · Space to Launch · P to Pause</div>
      `;

      const canvas = root.querySelector("#bb-canvas");
      const ctx = canvas.getContext("2d");
      const overlay = root.querySelector("#bb-overlay");
      const ovTitle = root.querySelector("#bb-ov-title");
      const ovDesc = root.querySelector("#bb-ov-desc");
      const startBtn = root.querySelector("#bb-start-btn");
      const pauseBtn = root.querySelector("#bb-pause-btn");
      const levelSelect = root.querySelector("#bb-level-select");
      const levelNameTag = root.querySelector("#bb-level-name-tag");
      const aiThemeInput = root.querySelector("#bb-ai-theme");
      const aiGenBtn = root.querySelector("#bb-ai-gen");
      const scoreEl = root.querySelector("#bb-score");
      const levelEl = root.querySelector("#bb-level");
      const livesEl = root.querySelector("#bb-lives");
      const comboEl = root.querySelector("#bb-combo");

      function syncLevelSelect() {
        levelSelect.innerHTML = levels
          .map((l, idx) => `<option value="${idx}" ${idx === levelIndex ? "selected" : ""}>${l.name}</option>`)
          .join("");
        levelNameTag.textContent = levels[levelIndex]?.name || `Level ${levelIndex + 1}`;
      }

      function buildLevel(idx) {
        const map = levels[idx % levels.length];
        bricks = [];
        const cols = 10;
        const padX = 28;
        const gap = 6;
        const bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        const bh = 20;
        map.rows.forEach((rowStr, r) => {
          for (let c = 0; c < cols; c++) {
            const hp = Number(rowStr[c] || "0");
            if (hp > 0) {
              bricks.push({
                x: padX + c * (bw + gap),
                y: 48 + r * (bh + gap),
                w: bw,
                h: bh,
                hp,
                maxHp: hp,
                color: hp === 3 ? "#E2E8F0" : ROW_COLORS[r % ROW_COLORS.length]
              });
            }
          }
        });
        syncLevelSelect();
      }

      function spawnDockedBall() {
        balls = [
          {
            x: paddle.x + paddle.w / 2,
            y: paddle.y - 9,
            vx: 0,
            vy: 0,
            r: 7.5,
            speed: 275 + Math.min(levelIndex, 6) * 16,
            docked: true
          }
        ];
      }

      function launchDockedBalls() {
        if (state !== "playing") return;
        let launched = false;
        balls.forEach((b) => {
          if (b.docked) {
            const angle = -Math.PI / 2 + (Math.random() * 0.54 - 0.27);
            b.vx = Math.cos(angle) * b.speed;
            b.vy = Math.sin(angle) * b.speed;
            b.docked = false;
            launched = true;
          }
        });
        if (launched) GZ.audio.play("paddle");
      }

      function updateHud() {
        scoreEl.textContent = String(score);
        levelEl.textContent = `${levelIndex + 1}/${levels.length}`;
        livesEl.textContent = "♥".repeat(Math.max(0, lives)) || "0";
        comboEl.textContent = `${combo}x`;
      }

      function showOverlay(title, desc, btnLabel) {
        ovTitle.textContent = title;
        ovDesc.textContent = desc;
        startBtn.textContent = btnLabel;
        overlay.style.display = "flex";
      }

      function resetToLevel(startIdx = 0) {
        levelIndex = startIdx;
        score = 0;
        lives = 3;
        combo = 0;
        wideTimer = 0;
        slowTimer = 0;
        paddle.w = paddle.baseW;
        paddle.x = W / 2 - paddle.w / 2;
        powerups = [];
        particles = [];
        recordedThisRun = false;
        buildLevel(levelIndex);
        spawnDockedBall();
        updateHud();
      }

      function startNewGame(startIdx = levelIndex) {
        GZ.audio.play("click");
        resetToLevel(startIdx);
        state = "playing";
        overlay.style.display = "none";
        launchDockedBalls();
      }

      function emitParticles(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 140;
          particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            color
          });
        }
      }

      function applyPowerup(p) {
        GZ.audio.play("powerup");
        score += 35;
        if (p.type === "wide") {
          wideTimer = 12;
          paddle.w = 156;
          paddle.x = Math.min(paddle.x, W - paddle.w - 4);
        } else if (p.type === "slow") {
          slowTimer = 10;
        } else if (p.type === "life") {
          lives = Math.min(5, lives + 1);
        } else if (p.type === "multi") {
          const source = balls[0];
          if (source && !source.docked) {
            [-0.4, 0.4].forEach((delta) => {
              if (balls.length >= 5) return;
              const baseAng = Math.atan2(source.vy, source.vx) + delta;
              balls.push({
                x: source.x,
                y: source.y,
                vx: Math.cos(baseAng) * source.speed,
                vy: Math.sin(baseAng) * source.speed,
                r: source.r,
                speed: source.speed,
                docked: false
              });
            });
          }
        }
        updateHud();
      }

      function finalizeRun(wonAll) {
        state = wonAll ? "victory" : "over";
        GZ.audio.play(wonAll ? "win" : "lose");
        if (!recordedThisRun) {
          recordedThisRun = true;
          GZ.storage.recordResult("brickbreaker", {
            won: wonAll || levelIndex >= 1,
            xp: Math.max(12, Math.round(score / 18)),
            updateStats: (s) => {
              s.played += 1;
              if (wonAll) s.wins += 1;
              s.bestScore = Math.max(s.bestScore, score);
              s.highestLevel = Math.max(s.highestLevel, levelIndex + 1);
            }
          });
        }
        showOverlay(
          wonAll ? "All Levels Cleared!" : "Out of Lives",
          wonAll ? `Incredible! Final Score: ${score} pts` : `Score: ${score} pts · Level ${levelIndex + 1}`,
          "Play Again"
        );
      }

      function update(dt) {
        if (state !== "playing") return;

        if (wideTimer > 0) {
          wideTimer -= dt;
          if (wideTimer <= 0) {
            paddle.w = paddle.baseW;
            paddle.x = Math.min(paddle.x, W - paddle.w - 4);
          }
        }
        if (slowTimer > 0) slowTimer -= dt;
        const speedFactor = slowTimer > 0 ? 0.74 : 1;

        if (keys.left) paddle.x -= paddle.speed * dt;
        if (keys.right) paddle.x += paddle.speed * dt;
        paddle.x = Math.max(6, Math.min(W - paddle.w - 6, paddle.x));

        for (let bi = balls.length - 1; bi >= 0; bi--) {
          const b = balls[bi];
          if (b.docked) {
            b.x = paddle.x + paddle.w / 2;
            b.y = paddle.y - b.r - 1;
            continue;
          }

          b.x += b.vx * speedFactor * dt;
          b.y += b.vy * speedFactor * dt;

          if (b.x - b.r < 0) {
            b.x = b.r;
            b.vx = Math.abs(b.vx);
            GZ.audio.play("move");
          } else if (b.x + b.r > W) {
            b.x = W - b.r;
            b.vx = -Math.abs(b.vx);
            GZ.audio.play("move");
          }
          if (b.y - b.r < 0) {
            b.y = b.r;
            b.vy = Math.abs(b.vy);
            GZ.audio.play("move");
          }

          if (
            b.vy > 0 &&
            b.y + b.r >= paddle.y &&
            b.y - b.r <= paddle.y + paddle.h &&
            b.x + b.r >= paddle.x &&
            b.x - b.r <= paddle.x + paddle.w
          ) {
            const hitRel = (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
            const clamped = Math.max(-0.92, Math.min(0.92, hitRel));
            const bounceAngle = clamped * (Math.PI / 3) - Math.PI / 2;
            b.vx = Math.cos(bounceAngle) * b.speed;
            b.vy = Math.sin(bounceAngle) * b.speed;
            b.y = paddle.y - b.r - 1;
            combo = 0;
            GZ.audio.play("paddle");
            updateHud();
          }

          for (let i = bricks.length - 1; i >= 0; i--) {
            const br = bricks[i];
            const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
            const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
            const dx = b.x - closestX;
            const dy = b.y - closestY;
            if (dx * dx + dy * dy <= b.r * b.r) {
              const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (overlapX < overlapY) b.vx = -b.vx;
              else b.vy = -b.vy;

              if (Math.abs(b.vy) < 75) b.vy = (b.vy >= 0 ? 1 : -1) * 90;

              br.hp -= 1;
              combo += 1;
              score += 20 + Math.min(combo, 10) * 5;
              GZ.audio.play("brick");
              emitParticles(br.x + br.w / 2, br.y + br.h / 2, br.color, 9);

              if (br.hp <= 0) {
                if (Math.random() < 0.24) {
                  const pSpec = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
                  powerups.push({
                    x: br.x + br.w / 2 - 20,
                    y: br.y + br.h / 2,
                    w: 40,
                    h: 18,
                    vy: 140,
                    ...pSpec
                  });
                }
                bricks.splice(i, 1);
              }
              updateHud();
              break;
            }
          }

          if (b.y - b.r > H) balls.splice(bi, 1);
        }

        if (balls.length === 0) {
          lives -= 1;
          combo = 0;
          updateHud();
          if (lives <= 0) {
            finalizeRun(false);
            return;
          }
          GZ.audio.play("wrong");
          spawnDockedBall();
        }

        if (bricks.length === 0) {
          score += 150;
          GZ.audio.play("win");
          if (levelIndex + 1 >= levels.length) {
            finalizeRun(true);
            return;
          }
          levelIndex += 1;
          powerups = [];
          buildLevel(levelIndex);
          spawnDockedBall();
          updateHud();
        }

        for (let i = powerups.length - 1; i >= 0; i--) {
          const p = powerups[i];
          p.y += p.vy * dt;
          if (
            p.x + p.w >= paddle.x &&
            p.x <= paddle.x + paddle.w &&
            p.y + p.h >= paddle.y &&
            p.y <= paddle.y + paddle.h
          ) {
            applyPowerup(p);
            powerups.splice(i, 1);
          } else if (p.y > H) {
            powerups.splice(i, 1);
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt * 2.2;
          if (pt.life <= 0) particles.splice(i, 1);
        }
      }

      function draw() {
        ctx.fillStyle = "#070B16";
        ctx.fillRect(0, 0, W, H);

        bricks.forEach((br) => {
          ctx.fillStyle = br.color;
          ctx.globalAlpha = br.hp >= 2 ? 1 : 0.85;
          roundRect(ctx, br.x, br.y, br.w, br.h, 5);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (br.hp >= 2) {
            ctx.strokeStyle = br.hp === 3 ? "#38BDF8" : "#F8FAFC";
            ctx.lineWidth = br.hp === 3 ? 2.2 : 1.5;
            roundRect(ctx, br.x + 1, br.y + 1, br.w - 2, br.h - 2, 4);
            ctx.stroke();
          }
        });

        powerups.forEach((p) => {
          ctx.fillStyle = p.color;
          roundRect(ctx, p.x, p.y, p.w, p.h, 9);
          ctx.fill();
          ctx.fillStyle = "#08111F";
          ctx.font = "bold 11px JetBrains Mono, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2 + 0.5);
        });

        const grad = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.w, paddle.y);
        grad.addColorStop(0, "#38BDF8");
        grad.addColorStop(1, "#8B5CF6");
        ctx.fillStyle = grad;
        roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 7);
        ctx.fill();

        balls.forEach((b) => {
          ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#F8FAFC";
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        });

        particles.forEach((pt) => {
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2);
          ctx.fill();
        });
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
        const dt = Math.min(0.03, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;
        update(dt);
        draw();
        rafId = requestAnimationFrame(loop);
      }

      function movePaddleToClientX(clientX) {
        const rect = canvas.getBoundingClientRect();
        const cx = (clientX - rect.left) * (W / rect.width);
        paddle.x = Math.max(6, Math.min(W - paddle.w - 6, cx - paddle.w / 2));
      }

      function onMouseMove(e) {
        if (state === "playing") movePaddleToClientX(e.clientX);
      }
      function onTouchMove(e) {
        if (state === "playing" && e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
      }

      function togglePause() {
        if (state === "playing") {
          state = "paused";
          showOverlay("Paused", "Press Resume to continue breaking bricks.", "Resume");
        } else if (state === "paused") {
          state = "playing";
          lastTime = performance.now();
          overlay.style.display = "none";
        }
      }

      function onKeyDown(e) {
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
        const k = e.key.toLowerCase();
        if (k === "arrowleft" || k === "a") keys.left = true;
        else if (k === "arrowright" || k === "d") keys.right = true;
        else if (k === " ") {
          e.preventDefault();
          if (state === "ready" || state === "over" || state === "victory") startNewGame(levelIndex);
          else launchDockedBalls();
        } else if (k === "p") togglePause();
      }

      function onKeyUp(e) {
        const k = e.key.toLowerCase();
        if (k === "arrowleft" || k === "a") keys.left = false;
        else if (k === "arrowright" || k === "d") keys.right = false;
      }

      levelSelect.addEventListener("change", (e) => {
        const idx = Number(e.target.value);
        e.target.blur();
        GZ.audio.play("click");
        resetToLevel(idx);
        state = "ready";
        showOverlay(levels[idx].name, "Ready to break this grid! Click Launch Game to begin.", "Launch Game");
      });

      aiGenBtn.addEventListener("click", async () => {
        const theme = aiThemeInput.value.trim() || "Cyber Fortress";
        aiGenBtn.disabled = true;
        const prevText = aiGenBtn.textContent;
        aiGenBtn.textContent = "Designing...";
        try {
          let customLv;
          if (GZ.gemini && GZ.gemini.getStatus().ready) {
            const res = await GZ.gemini.generateBrickLevel(theme);
            customLv = { name: `AI · ${res.level.name}`, rows: res.level.rows };
          } else {
            // Procedural themed fallback
            const rows = Array.from({ length: 5 }, (_, r) =>
              Array.from({ length: 10 }, (__, c) => {
                if ((r + c) % 4 === 0) return "0";
                return r === 0 ? "3" : r === 1 ? "2" : "1";
              }).join("")
            );
            customLv = { name: `Custom · ${theme}`, rows };
          }
          levels.push(customLv);
          const newIdx = levels.length - 1;
          resetToLevel(newIdx);
          state = "ready";
          GZ.audio.play("powerup");
          showOverlay(customLv.name, "Custom brick matrix forged! Click Launch Game to play it.", "Launch Game");
        } catch (err) {
          if (typeof GZ.showToast === "function") {
            GZ.showToast({ title: "AI Level Notice", body: err.message });
          }
        } finally {
          aiGenBtn.disabled = false;
          aiGenBtn.textContent = prevText;
        }
      });

      startBtn.addEventListener("click", () => {
        if (state === "paused") togglePause();
        else startNewGame(levelIndex);
      });
      pauseBtn.addEventListener("click", togglePause);
      canvas.addEventListener("mousemove", onMouseMove);
      canvas.addEventListener("touchmove", onTouchMove, { passive: true });
      canvas.addEventListener("click", launchDockedBalls);
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);

      const tLeft = root.querySelector("#bb-touch-left");
      const tRight = root.querySelector("#bb-touch-right");
      const tLaunch = root.querySelector("#bb-touch-launch");
      tLeft.addEventListener("pointerdown", () => (keys.left = true));
      tLeft.addEventListener("pointerup", () => (keys.left = false));
      tLeft.addEventListener("pointerleave", () => (keys.left = false));
      tRight.addEventListener("pointerdown", () => (keys.right = true));
      tRight.addEventListener("pointerup", () => (keys.right = false));
      tRight.addEventListener("pointerleave", () => (keys.right = false));
      tLaunch.addEventListener("click", launchDockedBalls);

      GZ.storage.recordGameStart("brickbreaker");
      resetToLevel(0);
      showOverlay("Neon Brick Breaker", "6 progressive levels + AI Level Architect. Clear the grid and catch power-ups!", "Launch Game");
      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
        canvas.removeEventListener("mousemove", onMouseMove);
        canvas.removeEventListener("touchmove", onTouchMove);
        canvas.removeEventListener("click", launchDockedBalls);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
      };
    }
  };
})();
