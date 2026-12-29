/**
 * Lightweight Web Audio API sound manager for Cyber Defense.
 * Synthesizes ambient background music and crisp SFX with zero external assets.
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.musicStep = 0;

    this.musicEnabled = this.loadPref("cyberDefense.musicEnabled", true);
    this.sfxEnabled = this.loadPref("cyberDefense.sfxEnabled", true);

    // Subtle dark-cyber arpeggio frequencies (Hz)
    this.notes = [110, 130.81, 146.83, 164.81, 146.83, 130.81, 110, 98];
  }

  loadPref(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      if (val === "true") return true;
      if (val === "false") return false;
    } catch {
      // Ignore storage restrictions
    }
    return fallback;
  }

  savePref(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      // Ignore storage restrictions
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = "sine", volume = 0.08, endFreq = null) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  button() {
    this.playTone(620, 0.06, "triangle", 0.05, 760);
  }

  deploy() {
    this.playTone(420, 0.14, "sine", 0.08, 840);
  }

  block() {
    this.playTone(520, 0.09, "triangle", 0.06, 980);
  }

  hit() {
    this.playTone(170, 0.16, "sawtooth", 0.07, 65);
  }

  invalid() {
    this.playTone(190, 0.12, "square", 0.04, 130);
  }

  victory() {
    this.playTone(523.25, 0.18, "triangle", 0.08);
    window.setTimeout(() => this.playTone(659.25, 0.18, "triangle", 0.08), 120);
    window.setTimeout(() => this.playTone(783.99, 0.32, "triangle", 0.09), 240);
  }

  defeat() {
    this.playTone(300, 0.2, "sawtooth", 0.07, 190);
    window.setTimeout(() => this.playTone(180, 0.35, "sawtooth", 0.07, 90), 180);
  }

  startMusic() {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const freq = this.notes[this.musicStep % this.notes.length];
      this.musicStep += 1;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    }, 480);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    this.savePref("cyberDefense.musicEnabled", this.musicEnabled);
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    this.savePref("cyberDefense.sfxEnabled", this.sfxEnabled);
    if (this.sfxEnabled) {
      this.button();
    }
    return this.sfxEnabled;
  }
}
