(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  GZ.games = GZ.games || {};

  const CATEGORIES = [
    { id: "17", label: "Science & Nature" },
    { id: "18", label: "Computers & Tech" },
    { id: "23", label: "World History" },
    { id: "21", label: "Sports" },
    { id: "22", label: "Geography" },
    { id: "11", label: "Movies & Entertainment" },
    { id: "19", label: "Mathematics & Logic" },
    { id: "9", label: "General Knowledge" }
  ];

  const FALLBACK_BANK = {
    "17": [
      { q: "Which planet has the highest surface temperature due to a dense CO2 greenhouse effect?", a: "Venus", wrong: ["Mercury", "Mars", "Jupiter"], hint: "It is the second planet from the Sun, wrapped in thick sulfuric clouds.", explain: "Although Mercury is closer to the Sun, Venus traps heat under a thick carbon dioxide atmosphere, pushing temperatures above 460°C." },
      { q: "What is the chemical symbol for Tungsten?", a: "W", wrong: ["Tu", "Tg", "Tn"], hint: "Its symbol comes from its older mineral name, Wolfram.", explain: "W comes from 'Wolfram', derived from the mineral wolframite from which tungsten was isolated." },
      { q: "Which organelle produces most of a eukaryotic cell's ATP?", a: "Mitochondrion", wrong: ["Golgi apparatus", "Lysosome", "Ribosome"], hint: "Often nicknamed the powerhouse of the cell.", explain: "Mitochondria generate ATP through oxidative phosphorylation during cellular respiration." },
      { q: "Which gas makes up roughly 78% of Earth's atmosphere?", a: "Nitrogen", wrong: ["Oxygen", "Argon", "Carbon Dioxide"], hint: "Oxygen is second at around 21%.", explain: "Dry air is approximately 78% nitrogen (N2), 21% oxygen, and 1% argon and trace gases." },
      { q: "What is the hardest naturally occurring mineral on the Mohs scale?", a: "Diamond", wrong: ["Corundum", "Quartz", "Topaz"], hint: "It scores a perfect 10 on the Mohs scale.", explain: "Diamond's rigid tetrahedral carbon crystal lattice gives it the top rating of 10 on the Mohs hardness scale." }
    ],
    "18": [
      { q: "Which data structure operates strictly on a Last-In, First-Out (LIFO) principle?", a: "Stack", wrong: ["Queue", "Hash Table", "Binary Heap"], hint: "Think of a pile of plates where you remove the top one first.", explain: "A stack pushes and pops elements from the top only, enforcing LIFO order." },
      { q: "What is the time complexity of binary search on a sorted array of N elements?", a: "O(log N)", wrong: ["O(N)", "O(N log N)", "O(1)"], hint: "Each comparison cuts the remaining search range in half.", explain: "Halving the search space each step takes at most log2(N) comparisons." },
      { q: "Which port number is standard for HTTPS web traffic?", a: "443", wrong: ["80", "22", "8080"], hint: "Plain HTTP uses 80; SSH uses 22.", explain: "HTTPS (HTTP over TLS) uses TCP port 443 by default." },
      { q: "In binary notation, what decimal number does 10110 represent?", a: "22", wrong: ["18", "24", "26"], hint: "Add the powers of two: 16 + 4 + 2.", explain: "1×16 + 0×8 + 1×4 + 1×2 + 0×1 equals 22." },
      { q: "What does HTTP status code 429 indicate?", a: "Too Many Requests", wrong: ["Unauthorized", "Not Found", "Bad Gateway"], hint: "Triggered when a client hits an API rate limit.", explain: "429 Too Many Requests informs clients they exceeded allowed request rates in a given timeframe." }
    ],
    "23": [
      { q: "In which year did Apollo 11 achieve the first crewed Moon landing?", a: "1969", wrong: ["1965", "1971", "1967"], hint: "It happened right at the end of the 1960s.", explain: "Neil Armstrong and Buzz Aldrin landed the Lunar Module Eagle on July 20, 1969." },
      { q: "Which ancient civilization constructed Machu Picchu in the Andes?", a: "Inca", wrong: ["Maya", "Aztec", "Olmec"], hint: "Their empire stretched along western South America in Peru.", explain: "Machu Picchu was built in the 15th century under the Inca emperor Pachacuti." },
      { q: "Who was the first woman to win a Nobel Prize?", a: "Marie Curie", wrong: ["Rosalind Franklin", "Ada Yonath", "Jane Addams"], hint: "She won in Physics in 1903 and Chemistry in 1911.", explain: "Marie Curie shared the 1903 Nobel Prize in Physics for radioactivity research before winning Chemistry in 1911." },
      { q: "In what year did the Berlin Wall fall?", a: "1989", wrong: ["1985", "1991", "1979"], hint: "Two years before the dissolution of the Soviet Union.", explain: "The Berlin Wall opened on November 9, 1989, symbolizing the end of Cold War division in Europe." },
      { q: "Which city served as the imperial capital of Japan prior to Tokyo?", a: "Kyoto", wrong: ["Osaka", "Sapporo", "Nagasaki"], hint: "Its name translates roughly to 'Capital City'.", explain: "Kyoto was Japan's imperial capital for over a thousand years until 1868." }
    ],
    "9": [
      { q: "Which ocean is both the largest and deepest on Earth?", a: "Pacific Ocean", wrong: ["Atlantic Ocean", "Indian Ocean", "Southern Ocean"], hint: "It contains the Mariana Trench.", explain: "Covering nearly a third of Earth's surface, the Pacific holds the deepest point at Challenger Deep." },
      { q: "What is the longest bone in the human body?", a: "Femur", wrong: ["Tibia", "Humerus", "Fibula"], hint: "Located in the upper leg.", explain: "The femur (thigh bone) is both the longest and strongest bone in the human skeleton." },
      { q: "Which metal is liquid at standard room temperature?", a: "Mercury", wrong: ["Gallium", "Lead", "Zinc"], hint: "Traditionally used in old glass thermometers.", explain: "Mercury melts at -38.8°C, making it the only elemental metal liquid at normal room temperature." },
      { q: "How many sides does a dodecagon have?", a: "12", wrong: ["10", "14", "8"], hint: "'Dodeca-' combines two plus ten in Greek.", explain: "A dodecagon is a 12-sided polygon." },
      { q: "What is the capital city of Canada?", a: "Ottawa", wrong: ["Toronto", "Vancouver", "Montreal"], hint: "Located in eastern Ontario along the Ottawa River.", explain: "Though Toronto is Canada's largest city, Ottawa is the federal capital." }
    ]
  };

  function decodeHtml(str) {
    const doc = new DOMParser().parseFromString(String(str), "text/html");
    return doc.documentElement.textContent || String(str);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function loadQuizQuestions({ topicText, categoryId, difficulty, amount }) {
    const catLabel = CATEGORIES.find((c) => c.id === categoryId)?.label || "General Knowledge";
    const effectiveTopic = topicText.trim() || catLabel;

    // 1. Primary: Gemini AI Quiz Engine (Real structured questions + hints + explanations)
    if (GZ.gemini && GZ.gemini.getStatus().ready) {
      try {
        const res = await GZ.gemini.generateQuiz({
          topic: effectiveTopic,
          difficulty,
          amount
        });
        const formatted = (res.questions || []).map((q) => {
          const correctRaw = q.options[q.correctIndex];
          const paired = shuffle(
            q.options.map((text, idx) => ({
              text,
              isCorrect: idx === q.correctIndex
            }))
          );
          return {
            question: q.question,
            options: paired,
            correctText: correctRaw,
            hint: q.hint || "Eliminate options that clash with core facts.",
            explanation: q.explanation || `The correct answer is ${correctRaw}.`
          };
        });
        if (formatted.length > 0) {
          return {
            source: `Gemini AI (${res.model || "Flash"})`,
            quizTitle: res.title || effectiveTopic,
            questions: formatted,
            usedFallback: false
          };
        }
      } catch (err) {
        if (typeof GZ.showToast === "function") {
          GZ.showToast({
            title: "Gemini Fallback Used",
            body: err.message || "Switched to standard question bank."
          });
        }
      }
    }

    // 2. Secondary: OpenTDB API (when not using custom non-preset topic)
    if (!topicText.trim()) {
      const url = `https://opentdb.com/api.php?amount=${amount}&category=${categoryId}&difficulty=${difficulty}&type=multiple`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          const data = await res.json();
          if (data?.response_code === 0 && Array.isArray(data.results) && data.results.length > 0) {
            return {
              source: "Live OpenTDB",
              quizTitle: catLabel,
              usedFallback: false,
              questions: data.results.map((q) => {
                const correctText = decodeHtml(q.correct_answer);
                return {
                  question: decodeHtml(q.question),
                  options: shuffle([
                    { text: correctText, isCorrect: true },
                    ...q.incorrect_answers.map((ans) => ({ text: decodeHtml(ans), isCorrect: false }))
                  ]),
                  correctText,
                  hint: "Focus on eliminating clearly out-of-era or mismatched choices.",
                  explanation: `Verified trivia answer: ${correctText}.`
                };
              })
            };
          }
        }
      } catch {
        clearTimeout(timeoutId);
      }
    }

    // 3. Curated Offline Bank (expanded cleanly to requested amount)
    const basePool = FALLBACK_BANK[categoryId] || FALLBACK_BANK["9"];
    const extraPool = Object.values(FALLBACK_BANK).flat();
    const combined = shuffle([...basePool, ...extraPool.filter((x) => !basePool.includes(x))]).slice(0, amount);
    return {
      source: "Curated Offline Bank",
      quizTitle: effectiveTopic,
      usedFallback: true,
      questions: combined.map((item) => ({
        question: item.q,
        options: shuffle([
          { text: item.a, isCorrect: true },
          ...item.wrong.map((w) => ({ text: w, isCorrect: false }))
        ]),
        correctText: item.a,
        hint: item.hint,
        explanation: item.explain
      }))
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  GZ.games.quiz = {
    id: "quiz",
    title: "AI Quiz Studio",
    genre: "AI Quiz & Trivia",
    category: "classic",
    status: "Upgraded",
    accent: "#8B5CF6",
    shortDesc: "Real Exam & Arcade Quiz model powered by Gemini AI: custom topics, question navigator, flagging, hints, and full answer explanations.",
    tags: ["Gemini AI", "Exam Model", "Explanations"],
    rules: [
      "Choose Real Exam Mode (navigate freely across questions, flag for review, submit for graded breakdown) or Arcade Blitz Mode (20s speed timer + streaks).",
      "Type any custom topic for Gemini AI to generate a tailored quiz, or choose a preset category.",
      "Every question includes hints and clear explanations after submission."
    ],
    getBestLabel(stats) {
      return stats.bestScore > 0 ? `Best: ${stats.bestScore} pts (${stats.bestAccuracy}%)` : "AI Quiz & Exam";
    },
    mount(container) {
      let phase = "setup"; // 'setup' | 'loading' | 'play' | 'summary'
      let quizMode = "exam"; // 'exam' | 'blitz'
      let selectedCategory = "18";
      let customTopic = "";
      let selectedDifficulty = "medium";
      let questionCount = 5;

      let questions = [];
      let quizTitle = "";
      let sourceLabel = "";
      let currentIndex = 0;

      // Exam state
      let selections = []; // chosen option index or null
      let flagged = []; // boolean[]
      let hintRevealed = []; // boolean[]
      let examRemainingSec = 0;
      let totalElapsedSec = 0;

      // Blitz state
      let score = 0;
      let streak = 0;
      let bestStreak = 0;
      let blitzTimeLeft = 20;
      let blitzAnswered = false;
      let used5050 = false;
      let eliminatedIdx = new Set();

      let aiCoachText = "";
      let aiCoachLoading = false;
      let timerId = null;

      const root = document.createElement("div");
      root.className = "game-shell";
      container.innerHTML = "";
      container.appendChild(root);

      function stopTimer() {
        clearInterval(timerId);
        timerId = null;
      }

      function startExamClock() {
        stopTimer();
        examRemainingSec = questionCount * 35;
        totalElapsedSec = 0;
        timerId = setInterval(() => {
          examRemainingSec -= 1;
          totalElapsedSec += 1;
          const el = root.querySelector("#qz-exam-clock");
          if (el) {
            el.textContent = formatDuration(Math.max(0, examRemainingSec));
            el.style.color = examRemainingSec <= 30 ? "#F43F5E" : "#38BDF8";
          }
          if (examRemainingSec <= 0) {
            submitExam();
          }
        }, 1000);
      }

      function startBlitzClock() {
        stopTimer();
        blitzTimeLeft = 20;
        timerId = setInterval(() => {
          blitzTimeLeft -= 1;
          totalElapsedSec += 1;
          const fill = root.querySelector("#quiz-timer-fill");
          const label = root.querySelector("#quiz-timer-text");
          if (fill) {
            fill.style.width = `${Math.max(0, (blitzTimeLeft / 20) * 100)}%`;
            fill.classList.toggle("warn", blitzTimeLeft <= 6);
          }
          if (label) label.textContent = `${blitzTimeLeft}s`;
          if (blitzTimeLeft <= 3 && blitzTimeLeft > 0) GZ.audio.play("tick");
          if (blitzTimeLeft <= 0) {
            stopTimer();
            handleBlitzTimeout();
          }
        }, 1000);
      }

      function handleBlitzTimeout() {
        if (blitzAnswered) return;
        blitzAnswered = true;
        streak = 0;
        GZ.audio.play("wrong");
        render();
      }

      function handleBlitzPick(optIdx) {
        if (blitzAnswered) return;
        blitzAnswered = true;
        stopTimer();
        selections[currentIndex] = optIdx;
        const opt = questions[currentIndex].options[optIdx];
        if (opt.isCorrect) {
          streak += 1;
          bestStreak = Math.max(bestStreak, streak);
          const mult = 1 + Math.min(streak - 1, 4) * 0.25;
          score += Math.round((100 + blitzTimeLeft * 8) * mult);
          GZ.audio.play("match");
        } else {
          streak = 0;
          GZ.audio.play("wrong");
        }
        render();
      }

      function submitExam() {
        stopTimer();
        phase = "summary";

        let correctCount = 0;
        questions.forEach((q, idx) => {
          const picked = selections[idx];
          if (picked !== null && q.options[picked]?.isCorrect) {
            correctCount += 1;
          }
        });

        const accuracy = Math.round((correctCount / questions.length) * 100);
        if (quizMode === "exam") {
          const timeBonus = Math.min(150, Math.round(examRemainingSec * 0.6));
          score = correctCount * 120 + (correctCount > 0 ? timeBonus : 0);
        }

        const won = accuracy >= 60;
        GZ.audio.play(won ? "win" : "lose");
        GZ.storage.recordResult("quiz", {
          won,
          xp: Math.max(15, Math.round(score / 20)),
          updateStats: (s) => {
            s.played += 1;
            if (won) s.wins += 1;
            s.bestScore = Math.max(s.bestScore, score);
            s.bestAccuracy = Math.max(s.bestAccuracy, accuracy);
          }
        });

        aiCoachText = "";
        aiCoachLoading = false;
        render();
      }

      async function beginQuiz() {
        phase = "loading";
        render();
        const res = await loadQuizQuestions({
          topicText: customTopic,
          categoryId: selectedCategory,
          difficulty: selectedDifficulty,
          amount: questionCount
        });

        questions = res.questions;
        quizTitle = res.quizTitle;
        sourceLabel = res.source;
        currentIndex = 0;
        selections = Array(questions.length).fill(null);
        flagged = Array(questions.length).fill(false);
        hintRevealed = Array(questions.length).fill(false);
        score = 0;
        streak = 0;
        bestStreak = 0;
        used5050 = false;
        eliminatedIdx = new Set();
        blitzAnswered = false;
        totalElapsedSec = 0;
        phase = "play";
        render();

        if (quizMode === "exam") startExamClock();
        else startBlitzClock();
      }

      function gradeLabel(acc) {
        if (acc >= 90) return { grade: "A+", title: "Mastery Achieved!" };
        if (acc >= 80) return { grade: "A", title: "Excellent Performance!" };
        if (acc >= 70) return { grade: "B", title: "Solid Knowledge!" };
        if (acc >= 55) return { grade: "C", title: "Passed — Keep Reviewing!" };
        return { grade: "D", title: "Needs Another Round!" };
      }

      function render() {
        const stored = GZ.storage.getState().stats.quiz;
        const aiReady = GZ.gemini && GZ.gemini.getStatus().ready;

        if (phase === "setup") {
          root.innerHTML = `
            <div class="quiz-setup-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                <div>
                  <h3 style="margin:0 0 4px;font-family:var(--font-display);font-size:1.45rem;">AI Quiz Studio</h3>
                  <p style="margin:0;color:var(--text-secondary);font-size:0.88rem;">
                    Best Score: <strong>${stored.bestScore} pts</strong> · Best Accuracy: <strong>${stored.bestAccuracy}%</strong>
                  </p>
                </div>
                <span class="mini-tag" style="border-color:${aiReady ? "rgba(16,185,129,0.5)" : "var(--border-subtle)"};color:${aiReady ? "#6EE7B7" : "var(--text-secondary)"}">
                  ${aiReady ? "Gemini AI Active" : "Standard Bank Mode"}
                </span>
              </div>

              <div style="margin:14px 0;">
                <span class="field-label">Quiz Format</span>
                <div class="seg-group">
                  <button type="button" class="seg-btn ${quizMode === "exam" ? "active" : ""}" data-qmode="exam">Real Exam / Practice Model</button>
                  <button type="button" class="seg-btn ${quizMode === "blitz" ? "active" : ""}" data-qmode="blitz">Timed Arcade Blitz</button>
                </div>
              </div>

              <div>
                <label class="field-label" for="qz-custom-topic">Custom AI Topic (Optional — overrides preset category)</label>
                <input type="text" id="qz-custom-topic" class="text-input" placeholder="e.g., Python Async, Space Exploration, Indian History, Cyber Security..." value="${escapeHtml(customTopic)}" />
              </div>

              <div class="quiz-setup-grid" style="margin-top:0">
                <div>
                  <label class="field-label" for="qz-cat">Preset Category</label>
                  <select id="qz-cat" class="text-input" style="margin:0">
                    ${CATEGORIES.map(
                      (c) => `<option value="${c.id}" ${c.id === selectedCategory ? "selected" : ""}>${c.label}</option>`
                    ).join("")}
                  </select>
                </div>
                <div>
                  <label class="field-label" for="qz-diff">Difficulty</label>
                  <select id="qz-diff" class="text-input" style="margin:0">
                    <option value="easy" ${selectedDifficulty === "easy" ? "selected" : ""}>Easy</option>
                    <option value="medium" ${selectedDifficulty === "medium" ? "selected" : ""}>Medium</option>
                    <option value="hard" ${selectedDifficulty === "hard" ? "selected" : ""}>Hard</option>
                  </select>
                </div>
              </div>

              <div style="margin-bottom:20px;">
                <span class="field-label">Number of Questions</span>
                <div class="seg-group">
                  <button type="button" class="seg-btn ${questionCount === 5 ? "active" : ""}" data-qcount="5">5 Questions</button>
                  <button type="button" class="seg-btn ${questionCount === 10 ? "active" : ""}" data-qcount="10">10 Questions</button>
                  <button type="button" class="seg-btn ${questionCount === 15 ? "active" : ""}" data-qcount="15">15 Questions</button>
                </div>
              </div>

              <button type="button" class="btn-primary" id="qz-start" style="width:100%">
                ${aiReady ? "Generate AI Quiz & Start" : "Start Quiz"}
              </button>
            </div>
          `;

          root.querySelectorAll("[data-qmode]").forEach((b) =>
            b.addEventListener("click", () => {
              GZ.audio.play("click");
              quizMode = b.dataset.qmode;
              render();
            })
          );
          root.querySelector("#qz-custom-topic").addEventListener("input", (e) => {
            customTopic = e.target.value;
          });
          root.querySelector("#qz-cat").addEventListener("change", (e) => (selectedCategory = e.target.value));
          root.querySelector("#qz-diff").addEventListener("change", (e) => (selectedDifficulty = e.target.value));
          root.querySelectorAll("[data-qcount]").forEach((b) =>
            b.addEventListener("click", () => {
              GZ.audio.play("click");
              questionCount = Number(b.dataset.qcount);
              render();
            })
          );
          root.querySelector("#qz-start").addEventListener("click", () => {
            GZ.audio.play("click");
            beginQuiz();
          });
          return;
        }

        if (phase === "loading") {
          root.innerHTML = `
            <div class="quiz-setup-card" style="text-align:center;padding:44px 24px;">
              <h3 style="margin:0 0 8px;font-family:var(--font-display);">Generating Quiz...</h3>
              <p style="margin:0;color:var(--text-secondary);">
                ${aiReady ? "Gemini AI is crafting custom questions, hints, and explanations..." : "Loading quiz questions..."}
              </p>
            </div>
          `;
          return;
        }

        if (phase === "play") {
          const q = questions[currentIndex];
          const letters = ["A", "B", "C", "D"];

          if (quizMode === "exam") {
            const answeredCount = selections.filter((v) => v !== null).length;
            const flaggedCount = flagged.filter(Boolean).length;

            root.innerHTML = `
              <div class="game-hud" style="max-width:960px">
                <div class="hud-stats">
                  <div class="hud-pill">
                    <span class="hud-pill-label">Topic</span>
                    <span class="hud-pill-value" style="font-size:0.9rem">${escapeHtml(quizTitle)}</span>
                  </div>
                  <div class="hud-pill">
                    <span class="hud-pill-label">Time Left</span>
                    <span class="hud-pill-value" id="qz-exam-clock" style="color:#38BDF8">${formatDuration(Math.max(0, examRemainingSec))}</span>
                  </div>
                  <div class="hud-pill">
                    <span class="hud-pill-label">Answered</span>
                    <span class="hud-pill-value" style="color:#10B981">${answeredCount}/${questions.length}</span>
                  </div>
                </div>
                <span class="mini-tag">${escapeHtml(sourceLabel)}</span>
              </div>

              <div class="quiz-exam-layout">
                <div class="quiz-play-card" style="max-width:none">
                  <div class="quiz-meta-bar">
                    <span>Question <strong>${currentIndex + 1}</strong> of ${questions.length} · ${selectedDifficulty.toUpperCase()}</span>
                    <button type="button" class="btn-ghost" id="qz-flag-btn" style="padding:5px 10px;font-size:0.78rem;${flagged[currentIndex] ? "border-color:#F59E0B;color:#FCD34D" : ""}">
                      ${flagged[currentIndex] ? "⚑ Flagged" : "⚐ Flag Question"}
                    </button>
                  </div>

                  <h3 class="quiz-question-text">${escapeHtml(q.question)}</h3>

                  <div class="quiz-answers-grid">
                    ${q.options
                      .map(
                        (opt, idx) => `
                      <button type="button" class="quiz-option ${selections[currentIndex] === idx ? "selected" : ""}" data-opt-idx="${idx}">
                        <span class="quiz-option-letter">${letters[idx]}</span>
                        <span>${escapeHtml(opt.text)}</span>
                      </button>`
                      )
                      .join("")}
                  </div>

                  ${hintRevealed[currentIndex] ? `<div class="quiz-hint-box"><strong>Hint:</strong> ${escapeHtml(q.hint)}</div>` : ""}

                  <div class="quiz-footer-actions">
                    <div style="display:flex;gap:8px;">
                      <button type="button" class="btn-ghost" id="qz-prev" ${currentIndex === 0 ? "disabled" : ""}>← Previous</button>
                      <button type="button" class="btn-ghost" id="qz-hint" ${hintRevealed[currentIndex] ? "disabled" : ""}>Show Hint</button>
                    </div>
                    <div style="display:flex;gap:8px;">
                      ${
                        currentIndex < questions.length - 1
                          ? `<button type="button" class="btn-primary" id="qz-next">Next →</button>`
                          : `<button type="button" class="btn-primary" id="qz-submit-exam">Submit Quiz</button>`
                      }
                    </div>
                  </div>
                </div>

                <aside class="quiz-nav-panel">
                  <div style="font-family:var(--font-display);font-weight:700;font-size:0.95rem;">Question Navigator</div>
                  <div class="quiz-nav-grid">
                    ${questions
                      .map((_, i) => {
                        const cls = [
                          "qnav-btn",
                          selections[i] !== null ? "answered" : "",
                          i === currentIndex ? "current" : "",
                          flagged[i] ? "flagged" : ""
                        ]
                          .filter(Boolean)
                          .join(" ");
                        return `<button type="button" class="${cls}" data-jump="${i}">${i + 1}</button>`;
                      })
                      .join("")}
                  </div>
                  <div style="font-size:0.78rem;color:var(--text-secondary);display:grid;gap:4px;">
                    <span>Green: Answered (${answeredCount})</span>
                    <span>Amber dot: Flagged (${flaggedCount})</span>
                  </div>
                  <button type="button" class="btn-secondary" id="qz-submit-side" style="width:100%">Finish &amp; Grade Quiz</button>
                </aside>
              </div>
            `;

            root.querySelectorAll(".quiz-option").forEach((btn) =>
              btn.addEventListener("click", () => {
                GZ.audio.play("click");
                selections[currentIndex] = Number(btn.dataset.optIdx);
                render();
              })
            );
            root.querySelectorAll("[data-jump]").forEach((btn) =>
              btn.addEventListener("click", () => {
                GZ.audio.play("click");
                currentIndex = Number(btn.dataset.jump);
                render();
              })
            );
            root.querySelector("#qz-flag-btn").addEventListener("click", () => {
              GZ.audio.play("click");
              flagged[currentIndex] = !flagged[currentIndex];
              render();
            });
            root.querySelector("#qz-hint").addEventListener("click", () => {
              GZ.audio.play("powerup");
              hintRevealed[currentIndex] = true;
              render();
            });
            root.querySelector("#qz-prev").addEventListener("click", () => {
              if (currentIndex > 0) {
                GZ.audio.play("click");
                currentIndex -= 1;
                render();
              }
            });
            const nextBtn = root.querySelector("#qz-next");
            if (nextBtn) {
              nextBtn.addEventListener("click", () => {
                GZ.audio.play("click");
                currentIndex += 1;
                render();
              });
            }
            const subMain = root.querySelector("#qz-submit-exam");
            if (subMain) subMain.addEventListener("click", submitExam);
            root.querySelector("#qz-submit-side").addEventListener("click", submitExam);
            return;
          }

          // Arcade Blitz Mode
          const chosenIdx = selections[currentIndex];
          root.innerHTML = `
            <div class="game-hud" style="max-width:680px">
              <div class="hud-stats">
                <div class="hud-pill">
                  <span class="hud-pill-label">Question</span>
                  <span class="hud-pill-value">${currentIndex + 1}/${questions.length}</span>
                </div>
                <div class="hud-pill">
                  <span class="hud-pill-label">Score</span>
                  <span class="hud-pill-value" style="color:#38BDF8">${score}</span>
                </div>
                <div class="hud-pill">
                  <span class="hud-pill-label">Streak</span>
                  <span class="hud-pill-value" style="color:#F59E0B">${streak}x</span>
                </div>
              </div>
              <span class="mini-tag">${escapeHtml(sourceLabel)}</span>
            </div>

            <div class="quiz-play-card">
              <div class="quiz-meta-bar">
                <span>${escapeHtml(quizTitle)} · ${selectedDifficulty.toUpperCase()}</span>
                <strong id="quiz-timer-text" style="font-family:var(--font-mono);color:var(--accent-cyan)">${blitzTimeLeft}s</strong>
              </div>
              <div class="quiz-timer-track">
                <div class="quiz-timer-fill ${blitzTimeLeft <= 6 ? "warn" : ""}" id="quiz-timer-fill" style="width:${Math.max(0, (blitzTimeLeft / 20) * 100)}%"></div>
              </div>

              <h3 class="quiz-question-text">${escapeHtml(q.question)}</h3>

              <div class="quiz-answers-grid">
                ${q.options
                  .map((opt, idx) => {
                    let extraCls = "";
                    if (eliminatedIdx.has(idx)) extraCls = "eliminated";
                    if (blitzAnswered) {
                      if (opt.isCorrect) extraCls = "correct";
                      else if (idx === chosenIdx) extraCls = "wrong";
                    }
                    return `
                    <button type="button" class="quiz-option ${extraCls}" data-opt-idx="${idx}" ${blitzAnswered || eliminatedIdx.has(idx) ? "disabled" : ""}>
                      <span class="quiz-option-letter">${letters[idx]}</span>
                      <span>${escapeHtml(opt.text)}</span>
                    </button>`;
                  })
                  .join("")}
              </div>

              ${hintRevealed[currentIndex] ? `<div class="quiz-hint-box"><strong>Hint:</strong> ${escapeHtml(q.hint)}</div>` : ""}
              ${blitzAnswered ? `<div class="quiz-explain-box"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</div>` : ""}

              <div class="quiz-footer-actions">
                <div class="lifelines">
                  <button type="button" class="btn-ghost" id="qz-5050" ${used5050 || blitzAnswered ? "disabled" : ""}>50 / 50</button>
                  <button type="button" class="btn-ghost" id="qz-hint" ${hintRevealed[currentIndex] || blitzAnswered ? "disabled" : ""}>Hint</button>
                </div>
                ${
                  blitzAnswered
                    ? `<button type="button" class="btn-primary" id="quiz-next-btn">${currentIndex + 1 >= questions.length ? "Finish & View Results" : "Next Question →"}</button>`
                    : ""
                }
              </div>
            </div>
          `;

          root.querySelectorAll(".quiz-option").forEach((btn) =>
            btn.addEventListener("click", () => handleBlitzPick(Number(btn.dataset.optIdx)))
          );
          root.querySelector("#qz-5050").addEventListener("click", () => {
            if (used5050 || blitzAnswered) return;
            used5050 = true;
            GZ.audio.play("powerup");
            const wrongIndices = q.options.map((o, i) => (o.isCorrect ? -1 : i)).filter((i) => i !== -1);
            shuffle(wrongIndices)
              .slice(0, 2)
              .forEach((i) => eliminatedIdx.add(i));
            render();
          });
          root.querySelector("#qz-hint").addEventListener("click", () => {
            if (hintRevealed[currentIndex] || blitzAnswered) return;
            GZ.audio.play("powerup");
            hintRevealed[currentIndex] = true;
            render();
          });
          const nextBtn = root.querySelector("#quiz-next-btn");
          if (nextBtn) {
            nextBtn.addEventListener("click", () => {
              GZ.audio.play("click");
              if (currentIndex + 1 < questions.length) {
                currentIndex += 1;
                blitzAnswered = false;
                eliminatedIdx = new Set();
                render();
                startBlitzClock();
              } else {
                submitExam();
              }
            });
          }
          return;
        }

        // Summary View
        let correctCount = 0;
        questions.forEach((q, idx) => {
          const picked = selections[idx];
          if (picked !== null && q.options[picked]?.isCorrect) correctCount += 1;
        });
        const accuracy = Math.round((correctCount / questions.length) * 100);
        const g = gradeLabel(accuracy);

        root.innerHTML = `
          <div class="quiz-summary-card" style="max-width:740px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;font-family:var(--font-display);font-size:1.55rem;">${g.title}</h3>
                <p style="margin:0;color:var(--text-secondary);">Topic: <strong>${escapeHtml(quizTitle)}</strong> · Source: ${escapeHtml(sourceLabel)}</p>
              </div>
              <div style="padding:10px 18px;border-radius:14px;background:rgba(139,92,246,0.16);border:1px solid rgba(139,92,246,0.45);font-family:var(--font-display);font-size:1.5rem;font-weight:800;color:#C4B5FD;">
                Grade ${g.grade}
              </div>
            </div>

            <div class="stats-table" style="grid-template-columns:repeat(3,1fr)">
              <div class="stat-box">
                <div class="stat-box-title">Total Score</div>
                <div class="stat-box-value" style="color:var(--accent-cyan)">${score}</div>
              </div>
              <div class="stat-box">
                <div class="stat-box-title">Accuracy</div>
                <div class="stat-box-value" style="color:var(--accent-emerald)">${correctCount}/${questions.length} (${accuracy}%)</div>
              </div>
              <div class="stat-box">
                <div class="stat-box-title">Time Taken</div>
                <div class="stat-box-value" style="color:var(--accent-amber)">${formatDuration(totalElapsedSec)}</div>
              </div>
            </div>

            ${
              aiCoachText
                ? `<div class="ai-coach-card" style="max-width:none;margin-bottom:14px;"><span class="ai-coach-label">Gemini AI Study Coach</span><div>${escapeHtml(aiCoachText)}</div></div>`
                : aiReady
                ? `<button type="button" class="btn-secondary" id="qz-ai-coach" style="margin-bottom:14px;" ${aiCoachLoading ? "disabled" : ""}>${aiCoachLoading ? "Analyzing Results..." : "Get Gemini AI Study Feedback"}</button>`
                : ""
            }

            <div class="review-list" style="max-height:310px">
              ${questions
                .map((q, i) => {
                  const picked = selections[i];
                  const chosenText = picked !== null ? q.options[picked]?.text : "Unanswered";
                  const ok = picked !== null && Boolean(q.options[picked]?.isCorrect);
                  return `
                    <div class="review-item ${ok ? "ok" : ""}">
                      <div><strong>Q${i + 1}:</strong> ${escapeHtml(q.question)}</div>
                      <div style="color:var(--text-secondary);margin-top:3px;">
                        Your answer: <strong>${escapeHtml(chosenText)}</strong>${
                          ok ? "" : ` · Correct: <strong style="color:#6EE7B7">${escapeHtml(q.correctText)}</strong>`
                        }
                      </div>
                      <div style="color:#94A3B8;margin-top:4px;"><em>Explanation:</em> ${escapeHtml(q.explanation)}</div>
                    </div>`;
                })
                .join("")}
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn-primary" id="qz-replay">Retake / New Set</button>
              <button type="button" class="btn-secondary" id="qz-change">Configure New Quiz</button>
            </div>
          </div>
        `;

        const coachBtn = root.querySelector("#qz-ai-coach");
        if (coachBtn) {
          coachBtn.addEventListener("click", async () => {
            aiCoachLoading = true;
            render();
            try {
              const wrongTopics = questions
                .filter((q, idx) => selections[idx] === null || !q.options[selections[idx]]?.isCorrect)
                .map((q) => q.question)
                .slice(0, 3)
                .join(" | ");
              const res = await GZ.gemini.getCoachTip(
                "AI Quiz Studio",
                `Topic: ${quizTitle}, Accuracy: ${accuracy}% (${correctCount}/${questions.length}), Missed: ${wrongTopics || "None"}`
              );
              aiCoachText = res.message;
            } catch (err) {
              aiCoachText = err.message;
            }
            aiCoachLoading = false;
            render();
          });
        }

        root.querySelector("#qz-replay").addEventListener("click", () => {
          GZ.audio.play("click");
          beginQuiz();
        });
        root.querySelector("#qz-change").addEventListener("click", () => {
          GZ.audio.play("click");
          phase = "setup";
          render();
        });
      }

      GZ.storage.recordGameStart("quiz");
      render();

      return () => {
        stopTimer();
      };
    }
  };
})();
