// Sonido sintetizado con WebAudio: motor, efectos y música procedural original.
export class GameAudio {
  constructor() { this.ctx = null; this.muted = false; this.musicOn = false; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.7; this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.8; this.sfxBus.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.22; this.musicBus.connect(this.master);
    // motor
    this.engGain = c.createGain(); this.engGain.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    this.eng1 = c.createOscillator(); this.eng1.type = 'sawtooth';
    this.eng2 = c.createOscillator(); this.eng2.type = 'square';
    const g2 = c.createGain(); g2.gain.value = 0.4;
    this.eng1.connect(lp); this.eng2.connect(g2); g2.connect(lp); lp.connect(this.engGain); this.engGain.connect(this.sfxBus);
    this.eng1.start(); this.eng2.start();
    this.engLp = lp;
    // ruido
    const len = c.sampleRate * 1;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.7; }

  engine(speed, boost, on) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 55 + Math.abs(speed) * 4.2 + (boost ? 40 : 0);
    this.eng1.frequency.setTargetAtTime(f, t, 0.05);
    this.eng2.frequency.setTargetAtTime(f * 0.502, t, 0.05);
    this.engLp.frequency.setTargetAtTime(500 + Math.abs(speed) * 40 + (boost ? 800 : 0), t, 0.05);
    this.engGain.gain.setTargetAtTime(on ? 0.09 + Math.min(0.07, Math.abs(speed) * 0.002) : 0, t, 0.08);
  }

  tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }

  noiseBurst(dur, vol = 0.4, freq = 1200, type = 'lowpass', delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.2), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + dur + 0.02);
  }

  sfx(name) {
    switch (name) {
      case 'beep': this.tone(520, 0.25, 'square', 0.25); break;
      case 'go': this.tone(1040, 0.6, 'square', 0.28); break;
      case 'box': this.tone(880, 0.08, 'triangle', 0.25); this.tone(1320, 0.12, 'triangle', 0.2, 0, 0.06); break;
      case 'roulette': this.tone(1500 + Math.random() * 400, 0.04, 'square', 0.06); break;
      case 'gotItem': this.tone(660, 0.1, 'triangle', 0.25); this.tone(990, 0.18, 'triangle', 0.25, 0, 0.08); break;
      case 'pad': case 'miniturbo1': case 'miniturbo2': case 'turbo':
        this.noiseBurst(0.5, 0.35, 3000, 'bandpass'); this.tone(300, 0.4, 'sawtooth', 0.12, 2.5); break;
      case 'driftStart': this.noiseBurst(0.15, 0.15, 2500, 'highpass'); break;
      case 'jump': this.tone(300, 0.25, 'triangle', 0.2, 2); break;
      case 'land': this.noiseBurst(0.15, 0.3, 400); break;
      case 'wall': case 'bump': this.noiseBurst(0.12, 0.35, 700); this.tone(90, 0.12, 'square', 0.15); break;
      case 'hit': this.tone(700, 0.5, 'square', 0.2, 0.2); this.noiseBurst(0.3, 0.3, 1500); break;
      case 'boom': this.noiseBurst(0.9, 0.7, 900); this.tone(70, 0.6, 'sine', 0.5, 0.5); break;
      case 'block': this.tone(1200, 0.2, 'sine', 0.3, 0.5); break;
      case 'use': this.tone(500, 0.12, 'square', 0.15, 1.6); break;
      case 'shrunk': this.tone(900, 0.6, 'sawtooth', 0.12, 0.25); break;
      case 'lap': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'square', 0.18, 0, i * 0.1)); break;
      case 'finalLap': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.2, 'square', 0.2, 0, i * 0.12)); break;
      case 'finish': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, 'square', 0.2, 0, i * 0.14)); break;
      case 'coin': this.tone(1320, 0.06, 'square', 0.12); this.tone(1980, 0.12, 'square', 0.12, 0, 0.05); break;
      case 'trick': this.tone(600, 0.18, 'triangle', 0.22, 2.2); this.noiseBurst(0.15, 0.15, 3000, 'highpass'); break;
      case 'driftCancel': this.noiseBurst(0.2, 0.22, 500); break;
      case 'click': this.tone(700, 0.05, 'triangle', 0.15); break;
      case 'warn': this.tone(1400, 0.07, 'square', 0.12); break;
      case 'draft': this.noiseBurst(0.4, 0.25, 2500, 'bandpass'); this.tone(400, 0.3, 'triangle', 0.12, 2); break;
      case 'star': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.2, 0, i * 0.06)); break;
      case 'ink': this.noiseBurst(0.35, 0.4, 600); this.tone(160, 0.3, 'sine', 0.3, 0.4); break;
    }
  }

  /**
   * «Voz» sintetizada de un personaje: sílabas cortas con su tono y timbre.
   * mood: 'yay' (adelantar), 'ouch' (golpe), 'win' (meta en el podio).
   */
  voice(v, mood = 'yay') {
    if (!this.ctx || !v) return;
    const c = this.ctx, t0 = c.currentTime;
    const sy = { yay: [[1, 1.25], [1.2, 1.5]], ouch: [[1.3, 0.6]], win: [[1, 1.2], [1.2, 1.4], [1.5, 1.9]] }[mood] || [[1, 1.2]];
    sy.forEach(([a, b], i) => {
      const t = t0 + i * 0.11, dur = mood === 'ouch' ? 0.28 : 0.1;
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = v.type || 'square';
      o.frequency.setValueAtTime(v.f * a, t);
      o.frequency.exponentialRampToValueAtTime(v.f * b, t + dur);
      if (v.wob) { // vibrato propio del personaje
        const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 18; lg.gain.value = v.wob;
        l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.02);
      }
      f.type = 'bandpass'; f.frequency.value = v.f * 2.2; f.Q.value = 1.2;
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.03);
    });
  }

  // ---- música procedural (patrones generados, no es ninguna canción existente) ----
  startMusic(style = 0) {
    if (!this.ctx) return;
    this.stopMusic();
    const roots = [[0, 5, 3, 4], [0, -2, -4, -5], [0, 3, 5, 3], [0, -3, -5, -2], [0, 5, 7, 5], [0, -2, 3, -5], [0, 3, -2, 5], [0, -4, -2, -7], [0, 7, 5, 2]][style % 9];
    const base = [220, 196, 174.6, 164.8, 261.6, 207.7, 185, 155.6, 246.9][style % 9];
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
    const bpm = [150, 160, 132, 168, 140, 146, 156, 138, 172][style % 9];
    const stepDur0 = 60 / bpm / 2;
    this.tempo = 1;
    let step = 0, next = this.ctx.currentTime + 0.1, stepDur = stepDur0;
    const semi = (n) => Math.pow(2, n / 12);
    const seq = Array.from({ length: 16 }, (_, i) => (i * 5 + style * 3) % 7);
    this.musicOn = true;
    const tick = () => {
      if (!this.musicOn || !this.ctx) return;
      while (next < this.ctx.currentTime + 0.25) {
        const bar = Math.floor(step / 16) % 4, s = step % 16;
        const r = roots[bar];
        const deg = (n) => scale[n] + (r >= 0 ? [0, 5, 3, 4].indexOf(r) >= 0 ? r : r : r);
        // bajo
        if (s % 2 === 0) this.mnote(base / 2 * semi(r + (s % 4 === 2 ? 7 : 0)), stepDur * 1.6, 'triangle', 0.5, next);
        // arpegio
        const arp = [0, 4, 7, 12][s % 4];
        if (s % 2 === 1 || style === 1 || style === 3) this.mnote(base * semi(r + arp), stepDur * 0.9, 'square', 0.12, next);
        // melodía
        if ([0, 3, 6, 8, 10, 12, 14].includes(s)) this.mnote(base * 2 * semi(deg(seq[(s + bar * 3) % 16])), stepDur * 1.8, 'square', 0.14, next);
        // percusión
        if (s % 4 === 0) this.mkick(next);
        if (s % 4 === 2) this.mhat(next, 0.18);
        if (s % 2 === 1) this.mhat(next, 0.06);
        next += stepDur; step++;
        stepDur = stepDur0 / this.tempo;
      }
      this.musicTimer = setTimeout(tick, 60);
    };
    tick();
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.musicTimer); }
  mnote(f, dur, type, vol, t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.05);
  }
  mkick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.25);
  }
  mhat(t, vol) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t); s.stop(t + 0.06);
  }
}
