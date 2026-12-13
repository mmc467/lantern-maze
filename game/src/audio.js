// Tiny WebAudio synth for Lantern Maze: no audio files, every sound is
// an oscillator envelope. A soft night pad under footstep ticks, moth
// chimes, the gate opening, and a small fanfare at the way out.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.padNodes = null;
  }

  ensureStarted() {
    if (this.ctx || !this.enabled) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startPad();
    } catch (e) { this.ctx = null; }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    if (this.enabled) this.ensureStarted();
    return this.enabled;
  }

  tone(freq, dur, type, gain, when, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  startPad() {
    if (!this.ctx) return;
    const g = this.ctx.createGain();
    g.gain.value = 0.028;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    [196, 246.9, 293.7].forEach(f => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      o.connect(filter); o.start();
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07; lfoGain.gain.value = 140;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
    filter.connect(g); g.connect(this.master);
    this.padNodes = g;
  }

  step() { this.tone(150 + Math.random() * 40, 0.07, 'triangle', 0.035); }
  bump() { this.tone(90, 0.12, 'sine', 0.08, 0, 60); }
  moth() { this.tone(880, 0.35, 'sine', 0.12); this.tone(1318, 0.45, 'sine', 0.1, 0.09); }
  oil() { this.tone(392, 0.2, 'sine', 0.1); this.tone(587, 0.3, 'sine', 0.1, 0.08); }
  hint() { this.tone(659, 0.25, 'sine', 0.07); this.tone(988, 0.3, 'sine', 0.05, 0.1); }
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'sine', 0.11, i * 0.11)); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.13, i * 0.13)); }
  sputter() { this.tone(220, 0.18, 'sawtooth', 0.03, 0, 110); }
}
