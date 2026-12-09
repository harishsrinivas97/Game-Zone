(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  const STORAGE_KEY = "gamezone_arcade_state_v2";

  const ACHIEVEMENTS = [
    {
      id: "first_win",
      title: "First Victory",
      desc: "Win your very first game in any mode.",
      xp: 40,
      icon: "trophy"
    },
    {
      id: "explorer",
      title: "Arcade Explorer",
      desc: "Play at least 4 different games.",
      xp: 60,
      icon: "compass"
    },
    {
      id: "full_tour",
      title: "Master Collector",
      desc: "Try all 7 games in GameZone.",
      xp: 120,
      icon: "crown"
    },
    {
      id: "snake_charmer",
      title: "Neon Viper",
      desc: "Score 120+ points in Cyber Snake.",
      xp: 75,
      icon: "bolt"
    },
    {
      id: "brick_master",
      title: "Barrier Breaker",
      desc: "Reach Level 2 or score 600+ in Neon Brick Breaker.",
      xp: 80,
      icon: "flame"
    },
    {
      id: "tile_512",
      title: "Fusion Engineer",
      desc: "Create a 512 tile (or higher) in 2048 Fusion.",
      xp: 90,
      icon: "grid"
    },
    {
      id: "quiz_whiz",
      title: "Trivia Ace",
      desc: "Score 80%+ accuracy in a full Trivia Blitz round.",
      xp: 80,
      icon: "brain"
    },
    {
      id: "sharp_memory",
      title: "Photographic Mind",
      desc: "Complete 4x4 3D Memory Matrix in 18 moves or fewer.",
      xp: 90,
      icon: "spark"
    }
  ];

  function createDefaultState() {
    return {
      profile: {
        name: "Player One",
        avatarId: "cyber",
        xp: 0,
        soundEnabled: true,
        lastGameId: null
      },
      totals: {
        gamesPlayed: 0,
        wins: 0
      },
      gamesPlayedSet: [],
      unlockedAchievements: [],
      stats: {
        tictactoe: { played: 0, wins: 0, draws: 0, losses: 0, bestStreak: 0, currentStreak: 0 },
        rps: { played: 0, wins: 0, draws: 0, losses: 0, bestStreak: 0 },
        quiz: { played: 0, wins: 0, bestScore: 0, bestAccuracy: 0 },
        snake: { played: 0, bestScore: 0, longestLength: 3 },
        brickbreaker: { played: 0, wins: 0, bestScore: 0, highestLevel: 1 },
        game2048: { played: 0, wins: 0, bestScore: 0, highestTile: 0 },
        memory: { played: 0, wins: 0, bestScore: 0, bestMoves4x4: null, bestTime4x4: null }
      }
    };
  }

  function mergeDefaults(saved) {
    const def = createDefaultState();
    if (!saved || typeof saved !== "object") return def;
    const merged = {
      profile: { ...def.profile, ...(saved.profile || {}) },
      totals: { ...def.totals, ...(saved.totals || {}) },
      gamesPlayedSet: Array.isArray(saved.gamesPlayedSet) ? [...new Set(saved.gamesPlayedSet)] : [],
      unlockedAchievements: Array.isArray(saved.unlockedAchievements) ? [...new Set(saved.unlockedAchievements)] : [],
      stats: { ...def.stats }
    };
    if (saved.stats && typeof saved.stats === "object") {
      Object.keys(def.stats).forEach((k) => {
        merged.stats[k] = { ...def.stats[k], ...(saved.stats[k] || {}) };
      });
    }
    return merged;
  }

  let state = loadState();
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return mergeDefaults(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode failures cleanly
    }
    listeners.forEach((cb) => cb(state));
  }

  function getLevelInfo(xp) {
    const level = Math.floor(Math.sqrt(Math.max(0, xp) / 45)) + 1;
    const currentFloor = Math.pow(level - 1, 2) * 45;
    const nextFloor = Math.pow(level, 2) * 45;
    const ranks = ["Rookie", "Challenger", "Striker", "Tactician", "Cyber Ace", "Grandmaster", "Arcade Legend"];
    const rank = ranks[Math.min(level - 1, ranks.length - 1)];
    const pct = nextFloor > currentFloor ? Math.min(100, Math.round(((xp - currentFloor) / (nextFloor - currentFloor)) * 100)) : 100;
    return { level, rank, xp, currentFloor, nextFloor, pct };
  }

  function unlockAchievement(id) {
    if (state.unlockedAchievements.includes(id)) return;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return;
    state.unlockedAchievements.push(id);
    state.profile.xp += ach.xp;
    saveState();
    if (typeof GZ.showToast === "function") {
      GZ.showToast({
        title: `Achievement Unlocked: ${ach.title}`,
        body: `${ach.desc} (+${ach.xp} XP)`,
        tone: "gold"
      });
    }
    if (GZ.audio) GZ.audio.play("achievement");
  }

  function evaluateAchievements() {
    if (state.totals.wins >= 1) unlockAchievement("first_win");
    if (state.gamesPlayedSet.length >= 4) unlockAchievement("explorer");
    if (state.gamesPlayedSet.length >= 7) unlockAchievement("full_tour");
    if (state.stats.snake.bestScore >= 120) unlockAchievement("snake_charmer");
    if (state.stats.brickbreaker.highestLevel >= 2 || state.stats.brickbreaker.bestScore >= 600) unlockAchievement("brick_master");
    if (state.stats.game2048.highestTile >= 512) unlockAchievement("tile_512");
    if (state.stats.quiz.bestAccuracy >= 80) unlockAchievement("quiz_whiz");
    if (state.stats.memory.bestMoves4x4 !== null && state.stats.memory.bestMoves4x4 <= 18) unlockAchievement("sharp_memory");
  }

  GZ.storage = {
    ACHIEVEMENTS,
    getState: () => state,
    subscribe: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getLevelInfo: () => getLevelInfo(state.profile.xp),
    isSoundEnabled: () => Boolean(state.profile.soundEnabled),
    toggleSound: () => {
      state.profile.soundEnabled = !state.profile.soundEnabled;
      saveState();
      return state.profile.soundEnabled;
    },
    updateProfile: (name, avatarId) => {
      const cleaned = String(name || "").trim().slice(0, 20);
      if (cleaned) state.profile.name = cleaned;
      if (avatarId) state.profile.avatarId = avatarId;
      saveState();
    },
    setLastGame: (gameId) => {
      state.profile.lastGameId = gameId;
      saveState();
    },
    recordGameStart: (gameId) => {
      if (!state.gamesPlayedSet.includes(gameId)) {
        state.gamesPlayedSet.push(gameId);
      }
      state.profile.lastGameId = gameId;
      saveState();
      evaluateAchievements();
    },
    recordResult: (gameId, payload = {}) => {
      const { played = 1, won = false, xp = 10, updateStats } = payload;
      state.totals.gamesPlayed += played;
      if (won) state.totals.wins += 1;
      state.profile.xp += Math.max(0, Math.round(xp));
      if (!state.gamesPlayedSet.includes(gameId)) {
        state.gamesPlayedSet.push(gameId);
      }
      if (typeof updateStats === "function" && state.stats[gameId]) {
        updateStats(state.stats[gameId]);
      }
      saveState();
      evaluateAchievements();
    },
    resetAll: () => {
      state = createDefaultState();
      saveState();
    }
  };
})();
