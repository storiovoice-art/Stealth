// Kleine Klangeffekte, komplett per WebAudio erzeugt (keine Audiodateien nötig).
export class Sfx {
  constructor() { this.ctx = null; this.enabled = true; }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  noise(dur, freq, q, gain, type = 'bandpass') {
    const c = this.ensure(); if (!c || !this.enabled) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start();
  }

  tone(freq, dur, gain = 0.2, type = 'sine', slide = 0, delay = 0) {
    const c = this.ensure(); if (!c || !this.enabled) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  play(name) {
    switch (name) {
      case 'glass': this.noise(0.35, 4200, 1.5, 0.9, 'highpass'); this.tone(2400, 0.15, 0.08, 'triangle', 900); break;
      case 'thud': this.noise(0.25, 180, 1, 1.2, 'lowpass'); break;
      case 'step': this.noise(0.06, 900, 1, 0.12); break;
      case 'pickup': this.tone(660, 0.08, 0.12, 'triangle'); this.tone(990, 0.1, 0.1, 'triangle', 0, 0.07); break;
      case 'throw': this.noise(0.18, 1400, 0.8, 0.35); break;
      case 'suspicious': this.tone(520, 0.18, 0.12, 'triangle', 120); break;
      case 'alarm': this.tone(880, 0.22, 0.18, 'square', -200); this.tone(880, 0.22, 0.18, 'square', -200, 0.28); break;
      case 'search': this.tone(330, 0.3, 0.12, 'sawtooth', 80); break;
      case 'objective': this.tone(523, 0.12, 0.15, 'triangle'); this.tone(659, 0.12, 0.15, 'triangle', 0, 0.1); this.tone(784, 0.2, 0.15, 'triangle', 0, 0.2); break;
      case 'change': this.noise(0.5, 700, 0.6, 0.35); break;
      case 'fail': this.tone(300, 0.6, 0.2, 'sawtooth', -180); break;
      case 'click': this.tone(1200, 0.04, 0.06, 'square'); break;
    }
  }
}

export const sfx = new Sfx();
