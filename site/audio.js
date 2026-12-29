// Lightweight procedural Web Audio synthesizer for SUNDER TV (zero external audio files)
export class SunderAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.droneOscs = null;
    this.droneGain = null;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.unlocked = true;
      this.startDrone();
    } catch {}
  }

  setMuted(m) {
    this.muted = m;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(m ? 0 : 0.032, this.ctx.currentTime, 0.08);
    }
  }

  startDrone() {
    if (!this.ctx || this.droneOscs) return;
    const g = this.ctx.createGain();
    g.gain.value = this.muted ? 0 : 0.032;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.connect(g);
    g.connect(this.ctx.destination);
    const freqs = [55, 82.41, 110.25];
    const oscs = freqs.map((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      const og = this.ctx.createGain();
      og.gain.value = i === 0 ? 0.35 : 0.3;
      o.connect(og);
      og.connect(filter);
      o.start();
      return o;
    });
    this.droneOscs = oscs;
    this.droneGain = g;
    this.droneFilter = filter;
  }

  setMood(aiming, bossP2) {
    if (!this.ctx || !this.droneFilter || this.muted) return;
    const targetFreq = aiming ? 150 : bossP2 ? 620 : 320;
    this.droneFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.12);
    const mul = aiming ? 0.78 : bossP2 ? 1.12 : 1.0;
    if (this.droneOscs) {
      [55, 82.41, 110.25].forEach((f, i) => {
        this.droneOscs[i].frequency.setTargetAtTime(f * mul, this.ctx.currentTime, 0.15);
      });
    }
  }

  play(name) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const tone = (type, f1, f2, dur, vol = 0.14) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    switch (name) {
      case 'blade':
        tone('triangle', 760, 220, 0.11, 0.11);
        tone('sawtooth', 1100, 380, 0.07, 0.05);
        break;
      case 'blade_heavy':
        tone('sawtooth', 420, 120, 0.21, 0.15);
        tone('triangle', 640, 210, 0.18, 0.11);
        break;
      case 'dash':
        tone('sine', 240, 80, 0.16, 0.11);
        break;
      case 'jump':
        tone('sine', 260, 480, 0.09, 0.07);
        break;
      case 'step':
        tone('triangle', 120, 65, 0.04, 0.03);
        break;
      case 'hit':
        tone('square', 140, 48, 0.12, 0.11);
        break;
      case 'hurt':
        tone('sawtooth', 110, 36, 0.22, 0.16);
        break;
      case 'cut':
        tone('sawtooth', 180, 520, 0.18, 0.12);
        tone('sine', 1480, 720, 0.34, 0.10);
        break;
      case 'parry':
        tone('triangle', 988, 988, 0.42, 0.14);
        tone('sine', 1480, 1480, 0.36, 0.11);
        break;
      case 'ring':
        tone('sine', 1250, 1250, 0.32, 0.09);
        break;
      case 'pulse':
        tone('sawtooth', 130, 42, 0.42, 0.18);
        tone('sine', 260, 70, 0.38, 0.12);
        break;
      case 'boss_phase':
        tone('sawtooth', 146, 138, 0.78, 0.13);
        tone('sawtooth', 220, 208, 0.72, 0.11);
        tone('sine', 73, 69, 0.85, 0.16);
        break;
    }
  }
}
