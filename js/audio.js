(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});
  let ctx = null;

  function ensureContext() {
    if (!GZ.storage || !GZ.storage.isSoundEnabled()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", gainPeak = 0.08, delay = 0, freqEnd = null) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  GZ.audio = {
    play(effect) {
      if (!GZ.storage || !GZ.storage.isSoundEnabled()) return;
      switch (effect) {
        case "click":
          tone(540, 0.055, "triangle", 0.045, 0, 380);
          break;
        case "move":
          tone(320, 0.05, "sine", 0.04, 0, 420);
          break;
        case "flip":
          tone(420, 0.08, "triangle", 0.045, 0, 620);
          break;
        case "eat":
          tone(520, 0.08, "sine", 0.07, 0, 780);
          break;
        case "bonus":
          tone(587, 0.09, "triangle", 0.08, 0);
          tone(880, 0.14, "triangle", 0.08, 0.07);
          break;
        case "brick":
          tone(440 + Math.random() * 140, 0.06, "square", 0.035, 0, 260);
          break;
        case "paddle":
          tone(280, 0.055, "triangle", 0.06, 0, 360);
          break;
        case "powerup":
          tone(523, 0.08, "sine", 0.07, 0);
          tone(659, 0.08, "sine", 0.07, 0.06);
          tone(784, 0.12, "sine", 0.07, 0.12);
          break;
        case "match":
          tone(523.25, 0.09, "triangle", 0.065, 0);
          tone(659.25, 0.14, "triangle", 0.07, 0.08);
          break;
        case "wrong":
          tone(220, 0.14, "sawtooth", 0.045, 0, 140);
          break;
        case "lose":
          tone(310, 0.15, "triangle", 0.07, 0, 220);
          tone(210, 0.24, "triangle", 0.07, 0.13, 130);
          break;
        case "win":
          tone(523.25, 0.11, "triangle", 0.075, 0);
          tone(659.25, 0.11, "triangle", 0.075, 0.09);
          tone(783.99, 0.13, "triangle", 0.075, 0.18);
          tone(1046.5, 0.24, "triangle", 0.08, 0.27);
          break;
        case "achievement":
          tone(587.33, 0.1, "sine", 0.07, 0);
          tone(739.99, 0.1, "sine", 0.07, 0.08);
          tone(880, 0.12, "sine", 0.07, 0.16);
          tone(1174.66, 0.25, "sine", 0.08, 0.24);
          break;
        case "tick":
          tone(740, 0.04, "sine", 0.03, 0);
          break;
        default:
          break;
      }
    }
  };
})();
