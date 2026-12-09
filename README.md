# GameZone Arcade

GameZone is a modern, responsive browser arcade featuring **7 playable games** built with HTML5, CSS3, HTML5 Canvas, synthesized Web Audio, and optional **Google Gemini AI integration** via a zero-dependency Node backend (`server.js`).

## Games Included

### Arcade, Action & Puzzle Games
1. **Neon Brick Breaker** — 6 progressive levels (including 3-HP Titanium bricks), level selector, falling power-ups (`WIDE`, `x3 Multi-Ball`, `SLOW`, `+1♥`), and a **Gemini AI Level Architect** that builds custom brick formations from any theme.
2. **Cyber Snake** — Smooth balanced speeds (`Relaxed`, `Normal`, `Fast`), progressive levels every 50 points, optional **Level Arenas** with obstacle barriers, Golden Bonus Cores, particle bursts, and Gemini AI post-run analysis.
3. **2048 Fusion** — 4×4 sliding number puzzle with Undo support, swipe/keyboard controls, endless play beyond 2048, and a Gemini 2048 Strategist tip button.
4. **3D Memory Matrix** — 4 grid levels (`3×4`, `4×4`, `5×4`, `6×4`) with 3D perspective card flips, vector emblems, or **Gemini AI Concept-Pair Decks** generated from any topic.

### Classic & AI Quiz Games
5. **AI Quiz Studio** — Full **Real Exam / Practice Mode** (question navigator palette, flagging, exam clock, grading, and explanations) + **Timed Arcade Blitz Mode**, powered by Gemini AI for custom topics or preset categories (with OpenTDB and curated offline backup).
6. **Tic-Tac-Toe Arena** — `vs AI` (`Casual`, `Smart`, `Unbeatable` depth-aware Minimax) or `2 Players` local pass-and-play, plus Gemini Tactical Coach hints.
7. **Rock · Paper · Scissors Pro** — Best of 3, Best of 5, or Endless Streak modes with Fair Random or Adaptive pattern-predicting AI and Gemini Rival Analysis.

## Running with Gemini AI (Recommended)

1. Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   PORT=4545
   ```
   *(`.env` is listed in `.gitignore` so your key is never committed to GitHub.)*

2. Start the zero-dependency Node server:
   ```bash
   node server.js
   ```
3. Open `http://127.0.0.1:4545/` in your browser. The header badge will display **Gemini AI · Live**.

## Deploying to Vercel

This repository is pre-configured for **Vercel** (`vercel.json` + serverless `/api/gemini` function in `api/gemini.js`):

1. Go to [vercel.com/new](https://vercel.com/new) and import `harishsrinivas97/Game-Zone`.
2. Keep Framework Preset as **Other** (`vercel.json` handles routing automatically).
3. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Gemini API key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (optional)
4. Click **Deploy**. Your frontend and `/api/gemini/*` backend routes go live together.

> Static-only mode (`index.html` via `file://` or GitHub Pages) also works with full offline/fallback gameplay.

## Project Structure

```text
Game-Zone/
├── index.html                 # Main Arcade Hub & Game Arena
├── GameZone.html              # Redirects cleanly to index.html
├── server.js                  # Built-in Node HTTP server & /api/gemini/* proxy
├── .env.example               # Environment template (copy to .env)
├── .gitignore                 # Keeps .env and local secrets untracked
├── css/
│   ├── styles.css             # Design system, hub UI, modals, toasts
│   └── games.css              # Game boards, Quiz Exam layout, 3D cards & tiles
└── js/
    ├── main.js                # Router, lobby catalog, AI & profile modals
    ├── gemini.js              # Gemini client (server proxy + local fallback)
    ├── storage.js             # LocalStorage state, XP/levels & achievements
    ├── audio.js               # Procedural Web Audio synthesizer
    ├── artwork.js             # Custom SVG thumbnails & player avatars
    └── games/
        ├── brickbreaker.js    # Neon Brick Breaker (6 levels + AI Generator)
        ├── snake.js           # Cyber Snake (Balanced speeds + Level Arenas)
        ├── game2048.js        # 2048 Fusion
        ├── memory.js          # 3D Memory Matrix (4 levels + AI Concept Decks)
        ├── quiz.js            # AI Quiz Studio (Exam + Blitz models)
        ├── tictactoe.js       # Tic-Tac-Toe Arena
        └── rps.js             # Rock · Paper · Scissors Pro
```
