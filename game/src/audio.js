"use strict";
/* Synthesized WebAudio sound effects — no external files, fully offline. */

const SoundFX = {
  ctx: null,
  muted: false,

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },

  tone(freq, startOffset, duration, type, gainPeak) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.12, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  },

  playCard() { this.tone(520, 0, 0.12, "triangle"); this.tone(780, 0.06, 0.14, "triangle"); },
  summon() { this.tone(330, 0, 0.16, "sawtooth", 0.05); this.tone(495, 0.08, 0.2, "triangle"); },
  attack() { this.tone(180, 0, 0.14, "square", 0.07); this.tone(90, 0.03, 0.2, "sine", 0.16); },
  hurt() { this.tone(140, 0, 0.22, "sawtooth", 0.08); },
  heal() { this.tone(660, 0, 0.16, "sine"); this.tone(880, 0.09, 0.2, "sine"); },
  draw() { this.tone(440, 0, 0.08, "triangle", 0.06); },
  turn() { this.tone(392, 0, 0.12, "triangle"); this.tone(587, 0.09, 0.16, "triangle"); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.13, 0.34, "triangle", 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, i * 0.16, 0.36, "triangle", 0.12)); },
  click() { this.tone(700, 0, 0.05, "sine", 0.05); },
};
