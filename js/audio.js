// Sonido sintetizado con WebAudio: motor, efectos y música procedural original (no es ninguna canción existente).
// Cadena: efectos y música → (eco/reverb de envío) → compresor → salida.

const semi = (n) => Math.pow(2, n / 12);

/**
 * Estilos de música por circuito (índice = orden de TRACK_ORDER): tonalidad, tempo, progresión (grados en semitonos),
 * instrumentos y ritmo. lead: onda del solista; bassPat: patrón de bajo en 16 pasos (null = silencio, número = semitonos).
 */
const STYLES = [
  // playa: alegre, ska ligero
  { key: 57, bpm: 150, prog: [0, 5, 7, 5], minor: false, lead: 'square', leadCut: 3200, pad: 'triangle', bassPat: [0, null, 12, null, 0, null, 12, 7, 0, null, 12, null, 0, 7, 12, 7], swing: 0.12, drums: 'pop' },
  // volcán: oscuro y rápido
  { key: 52, bpm: 164, prog: [0, -2, -4, -5], minor: true, lead: 'sawtooth', leadCut: 2400, pad: 'sawtooth', bassPat: [0, 0, 12, 0, 0, 0, 10, 0, 0, 0, 12, 0, 7, 7, 5, 3], swing: 0, drums: 'rock' },
  // ciudad: funky
  { key: 55, bpm: 132, prog: [0, 3, 5, 3], minor: true, lead: 'square', leadCut: 2600, pad: 'triangle', bassPat: [0, null, null, 0, 12, null, 10, null, 0, null, 7, null, 10, 12, null, 7], swing: 0.18, drums: 'funk' },
  // neón: synthwave
  { key: 53, bpm: 168, prog: [0, -3, -5, -2], minor: true, lead: 'sawtooth', leadCut: 4200, pad: 'sawtooth', bassPat: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12], swing: 0, drums: 'synth' },
  // navidad: campanitas
  { key: 60, bpm: 140, prog: [0, 5, 7, 0], minor: false, lead: 'triangle', leadCut: 6000, pad: 'triangle', bassPat: [0, null, 7, null, 0, null, 7, null, 0, null, 7, null, 5, null, 7, null], swing: 0.1, drums: 'pop', bells: true },
  // selva: percusión tribal
  { key: 56, bpm: 146, prog: [0, -2, 3, -5], minor: true, lead: 'triangle', leadCut: 3000, pad: 'triangle', bassPat: [0, null, 0, 7, null, 0, 10, null, 0, null, 0, 7, null, 12, 10, 7], swing: 0.08, drums: 'tribal' },
  // mina: country-rock de vagonetas
  { key: 54, bpm: 156, prog: [0, 5, -2, 5], minor: false, lead: 'square', leadCut: 2800, pad: 'square', bassPat: [0, null, 7, null, 0, null, 7, null, 5, null, 12, null, 5, null, 7, null], swing: 0.05, drums: 'rock' },
  // castillo: épico
  { key: 51, bpm: 138, prog: [0, -4, -2, -7], minor: true, lead: 'sawtooth', leadCut: 2000, pad: 'sawtooth', bassPat: [0, 0, 0, null, 0, 0, 0, null, -2, -2, -2, null, -4, -4, -5, null], swing: 0, drums: 'epic' },
  // espacio: arpegios cósmicos
  { key: 59, bpm: 172, prog: [0, 7, 5, 2], minor: false, lead: 'sine', leadCut: 5000, pad: 'sawtooth', bassPat: [0, null, 12, null, 7, null, 12, null, 0, null, 12, null, 7, 12, 14, 12], swing: 0, drums: 'synth', arp: true },
  // río salvaje: aventura con percusión y bajo saltarín
  { key: 58, bpm: 158, prog: [0, 5, 3, 7], minor: false, lead: 'square', leadCut: 3400, pad: 'triangle', bassPat: [0, null, 7, 12, null, 7, 0, null, 5, null, 12, 5, null, 7, 12, 7], swing: 0.06, drums: 'tribal' },
  // pico glaciar: frío y épico, con campanas
  { key: 50, bpm: 150, prog: [0, -4, -2, 3], minor: true, lead: 'triangle', leadCut: 5200, pad: 'sawtooth', bassPat: [0, null, 0, null, 7, null, 0, null, -2, null, -2, null, 5, null, 3, null], swing: 0, drums: 'epic', bells: true },
  // islas del cielo: ligero y luminoso, arpegios
  { key: 62, bpm: 164, prog: [0, 4, 5, 7], minor: false, lead: 'sine', leadCut: 6000, pad: 'triangle', bassPat: [0, null, 12, null, 4, null, 12, null, 5, null, 12, null, 7, null, 14, 12], swing: 0.1, drums: 'pop', arp: true },
  // kartódromo: rock rápido y nervioso
  { key: 54, bpm: 172, prog: [0, 3, 5, 3], minor: false, lead: 'sawtooth', leadCut: 3000, pad: 'square', bassPat: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 5, 5, 7, 10], swing: 0, drums: 'rock' },
  // rally del bosque: folk acelerado con arpegios
  { key: 57, bpm: 160, prog: [0, -2, -5, -7], minor: true, lead: 'triangle', leadCut: 4200, pad: 'triangle', bassPat: [0, null, 7, null, 12, null, 7, null, -2, null, 5, null, 10, null, 5, null], swing: 0.14, drums: 'tribal', arp: true },
  // casco antiguo: funky de verbena
  { key: 60, bpm: 140, prog: [0, 5, 2, 7], minor: false, lead: 'square', leadCut: 3600, pad: 'triangle', bassPat: [0, null, 0, 12, null, 7, null, 10, 0, null, 0, 12, null, 5, 7, null], swing: 0.2, drums: 'funk' },
];

export class GameAudio {
  constructor() { this.ctx = null; this.muted = false; this.musicOn = false; this.tempo = 1; this.intensity = 0; this.volMusic = 1; this.volSfx = 1; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { this.ctx = null; return; }
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
    comp.connect(this.master); this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.85 * this.volSfx; this.sfxBus.connect(comp);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.2 * this.volMusic; this.musicBus.connect(comp);
    // reverb corta de envío (impulso generado)
    const len = Math.floor(c.sampleRate * 1.3);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg); vg.connect(comp);
    this.verbSend = c.createGain(); this.verbSend.gain.value = 1; this.verbSend.connect(this.verb);
    // eco para el solista de la música
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.28;
    const fb = c.createGain(); fb.gain.value = 0.28; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2500;
    this.delay.connect(dl); dl.connect(fb); fb.connect(this.delay); dl.connect(this.musicBus);
    // motor: dos osciladores + armónico, filtrados
    this.engGain = c.createGain(); this.engGain.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 3;
    this.eng1 = c.createOscillator(); this.eng1.type = 'sawtooth';
    this.eng2 = c.createOscillator(); this.eng2.type = 'square';
    this.eng3 = c.createOscillator(); this.eng3.type = 'triangle';
    const g2 = c.createGain(); g2.gain.value = 0.4; const g3 = c.createGain(); g3.gain.value = 0.25;
    this.eng1.connect(lp); this.eng2.connect(g2); g2.connect(lp); this.eng3.connect(g3); g3.connect(lp); lp.connect(this.engGain); this.engGain.connect(this.sfxBus);
    this.eng1.start(); this.eng2.start(); this.eng3.start();
    this.engLp = lp;
    // ruido
    const nl = c.sampleRate;
    this.noise = c.createBuffer(1, nl, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < nl; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Volúmenes de 0 a 1 (menú de ajustes). */
  setVolumes(music, sfx) {
    this.volMusic = music; this.volSfx = sfx;
    if (this.musicBus) { this.musicBus.gain.value = 0.2 * music; this.sfxBus.gain.value = 0.85 * sfx; }
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.8; }

  engine(speed, boost, on) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const sp = Math.abs(speed);
    // «marchas»: el tono sube y cae un poco cada ~11 m/s, como un motor de verdad
    const gear = (sp % 11) / 11;
    const f = 55 + sp * 3.2 + gear * 22 + (boost ? 45 : 0);
    this.eng1.frequency.setTargetAtTime(f, t, 0.05);
    this.eng2.frequency.setTargetAtTime(f * 0.502, t, 0.05);
    this.eng3.frequency.setTargetAtTime(f * 2.01, t, 0.05);
    this.engLp.frequency.setTargetAtTime(450 + sp * 38 + (boost ? 1100 : 0), t, 0.05);
    this.engGain.gain.setTargetAtTime(on ? 0.075 + Math.min(0.06, sp * 0.0018) : 0, t, 0.08);
  }

  /** Nota con envolvente; opcional: deslizamiento, retraso, destino de reverb y desafinado (dos osciladores). */
  tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0, opt = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const g = c.createGain();
    const oscs = opt.detune ? [-opt.detune, opt.detune] : [0];
    for (const dt of oscs) {
      const o = c.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = dt;
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
      o.connect(g); o.start(t); o.stop(t + dur + 0.03);
    }
    const a = opt.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol / oscs.length, t + a); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    let out = g;
    if (opt.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.cut; g.connect(f); out = f; }
    out.connect(this.sfxBus);
    if (opt.verb) { const s = c.createGain(); s.gain.value = opt.verb; out.connect(s); s.connect(this.verbSend); }
  }

  noiseBurst(dur, vol = 0.4, freq = 1200, type = 'lowpass', delay = 0, endMul = 0.2) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * endMul), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  /** Arpegio rápido (acordes de premio). */
  arp(notes, step, type = 'square', vol = 0.18, dur = 0.16, opt = { verb: 0.4, detune: 8 }) {
    notes.forEach((f, i) => this.tone(f, dur, type, vol, 0, i * step, opt));
  }

  sfx(name) {
    if (!this.ctx) return;
    const V = { verb: 0.5, detune: 7 };
    switch (name) {
      case 'beep': this.tone(523, 0.3, 'square', 0.22, 0, 0, { verb: 0.4, cut: 3000 }); this.tone(1046, 0.12, 'sine', 0.1); break;
      case 'go': this.tone(1046, 0.7, 'square', 0.22, 0, 0, { verb: 0.6, detune: 10, cut: 4000 }); this.tone(1568, 0.5, 'sine', 0.12); this.noiseBurst(0.4, 0.2, 5000, 'highpass'); break;
      case 'box': this.arp([880, 1320, 1760], 0.04, 'triangle', 0.2, 0.12, V); this.noiseBurst(0.12, 0.12, 6000, 'highpass'); break;
      case 'roulette': this.tone(1500 + Math.random() * 500, 0.035, 'square', 0.05, 0, 0, { cut: 4000 }); break;
      case 'gotItem': this.arp([660, 990, 1320], 0.06, 'triangle', 0.22, 0.18, V); break;
      case 'pad': case 'miniturbo1':
        this.noiseBurst(0.45, 0.3, 3500, 'bandpass', 0, 0.5); this.tone(260, 0.45, 'sawtooth', 0.12, 2.4, 0, { cut: 2500 }); break;
      case 'miniturbo2': case 'turbo':
        this.noiseBurst(0.6, 0.38, 4000, 'bandpass', 0, 0.4); this.tone(220, 0.55, 'sawtooth', 0.14, 3, 0, { detune: 12, cut: 3000 }); this.tone(880, 0.3, 'square', 0.06, 1.5); break;
      case 'driftStart': this.noiseBurst(0.18, 0.13, 2600, 'highpass'); this.tone(180, 0.12, 'triangle', 0.08, 0.8); break;
      case 'jump': this.tone(300, 0.28, 'triangle', 0.2, 2.2, 0, { verb: 0.3 }); this.noiseBurst(0.15, 0.1, 3000, 'highpass'); break;
      case 'land': this.noiseBurst(0.18, 0.32, 500); this.tone(70, 0.15, 'sine', 0.3, 0.6); break;
      case 'wall': case 'bump': this.noiseBurst(0.14, 0.35, 800); this.tone(95, 0.14, 'square', 0.15, 0.7, 0, { cut: 900 }); break;
      case 'hit': this.tone(720, 0.5, 'square', 0.16, 0.2, 0, { cut: 3000 }); this.noiseBurst(0.35, 0.3, 1800); this.arp([660, 520, 400], 0.07, 'triangle', 0.1, 0.12); break;
      case 'boom': this.noiseBurst(1.1, 0.75, 1200, 'lowpass', 0, 0.08); this.tone(80, 0.7, 'sine', 0.55, 0.35); this.tone(45, 0.9, 'sine', 0.4); break;
      case 'block': this.tone(1250, 0.35, 'sine', 0.25, 0.5, 0, { verb: 0.6 }); this.tone(1875, 0.2, 'triangle', 0.1, 0.6); break;
      case 'use': this.tone(480, 0.14, 'square', 0.14, 1.7, 0, { cut: 3000 }); this.noiseBurst(0.12, 0.12, 2500, 'bandpass'); break;
      case 'shrunk': this.tone(1000, 0.7, 'sawtooth', 0.1, 0.22, 0, { cut: 2500, detune: 15 }); break;
      case 'lap': this.arp([523, 659, 784, 1046], 0.09, 'square', 0.16, 0.2, { verb: 0.6, detune: 8, cut: 3500 }); break;
      case 'finalLap':
        this.arp([523, 659, 784, 1046, 784, 1046, 1318], 0.085, 'square', 0.18, 0.22, { verb: 0.7, detune: 10, cut: 4000 });
        this.tone(130.8, 0.9, 'sawtooth', 0.12, 0, 0, { cut: 900 }); this.noiseBurst(0.8, 0.12, 6000, 'highpass', 0.5); break;
      case 'finish':
        this.arp([784, 988, 1175, 1568], 0.13, 'square', 0.2, 0.35, { verb: 0.8, detune: 10, cut: 4500 });
        this.arp([392, 494, 587, 784], 0.13, 'triangle', 0.16, 0.5, { verb: 0.6 });
        this.noiseBurst(1.2, 0.15, 7000, 'highpass', 0.5, 0.6); break;
      case 'coin': this.tone(1320, 0.06, 'square', 0.1, 0, 0, { cut: 5000 }); this.tone(1980, 0.16, 'square', 0.1, 0, 0.05, { verb: 0.3, cut: 5000 }); break;
      case 'trick': this.tone(600, 0.2, 'triangle', 0.2, 2.4, 0, V); this.noiseBurst(0.18, 0.14, 3500, 'highpass'); break;
      case 'driftCancel': this.noiseBurst(0.22, 0.2, 600); break;
      case 'click': this.tone(760, 0.05, 'triangle', 0.13); this.tone(1520, 0.03, 'sine', 0.05); break;
      case 'warn': this.tone(1450, 0.07, 'square', 0.1, 0, 0, { cut: 4000 }); break;
      case 'draft': this.noiseBurst(0.45, 0.22, 2800, 'bandpass', 0, 0.6); this.tone(400, 0.35, 'triangle', 0.12, 2); break;
      case 'star': this.arp([523, 659, 784, 1046, 1318, 1568], 0.055, 'triangle', 0.18, 0.18, V); break;
      case 'ink': this.noiseBurst(0.4, 0.4, 700); this.tone(160, 0.35, 'sine', 0.3, 0.4); break;
      // objetos y modos nuevos
      case 'pop': this.noiseBurst(0.12, 0.5, 3000, 'highpass', 0, 0.5); this.tone(900, 0.08, 'square', 0.12, 0.4); break;
      case 'thunder': this.noiseBurst(0.08, 0.6, 6000, 'highpass'); this.noiseBurst(1.4, 0.55, 700, 'lowpass', 0.05, 0.1); this.tone(55, 1, 'sine', 0.35, 0.6, 0.05); break;
      case 'cloud': this.noiseBurst(0.6, 0.18, 900, 'bandpass', 0, 0.5); this.tone(220, 0.4, 'triangle', 0.12, 0.6); break;
      case 'catch': this.tone(700, 0.08, 'triangle', 0.15); this.tone(1050, 0.12, 'triangle', 0.12, 0, 0.06); break;
      case 'eliminated': this.arp([392, 370, 349, 330], 0.16, 'square', 0.16, 0.3, { verb: 0.6, cut: 2000, detune: 12 }); this.tone(98, 0.9, 'sawtooth', 0.12, 0.5, 0.5, { cut: 600 }); break;
      case 'elimOther': this.tone(330, 0.18, 'square', 0.08, 0.6, 0, { cut: 2000 }); break;
      case 'achievement': this.arp([784, 1046, 1318, 1568, 2093], 0.07, 'triangle', 0.18, 0.4, { verb: 0.8, detune: 6 }); this.tone(523, 0.6, 'sine', 0.12, 0, 0.1); break;
      // Copa Vértigo
      case 'fall': this.tone(700, 0.9, 'triangle', 0.18, 0.25, 0, { verb: 0.6 }); this.noiseBurst(0.7, 0.1, 1200, 'bandpass', 0.1, 0.4); break;
      case 'splash': this.noiseBurst(0.6, 0.45, 1500, 'lowpass', 0, 0.5); this.tone(220, 0.3, 'sine', 0.2, 0.5); break;
      case 'drone': this.tone(180, 1.2, 'sawtooth', 0.06, 1.15, 0, { cut: 900, detune: 30 }); this.tone(270, 1.2, 'square', 0.03, 1.1, 0, { cut: 700 }); break;
      case 'geyser': this.noiseBurst(0.9, 0.35, 3000, 'highpass', 0, 0.4); this.tone(300, 0.5, 'sine', 0.12, 2.5); break;
      case 'chat': this.tone(1046, 0.06, 'sine', 0.12); this.tone(1568, 0.1, 'sine', 0.1, 0, 0.06, { verb: 0.3 }); break;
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

  /** Última vuelta: la música acelera y gana intensidad (más percusión y el solista una octava arriba). */
  finalLap() { this.tempo = 1.14; this.intensity = 1; }

  // ---- música procedural ----
  startMusic(style = 0) {
    if (!this.ctx) return;
    this.stopMusic();
    const S = STYLES[((style % STYLES.length) + STYLES.length) % STYLES.length];
    const root = 440 * semi(S.key - 69);
    const scale = S.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const deg = (n) => scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
    const third = S.minor ? 3 : 4;
    this.tempo = 1; this.intensity = 0;
    // motivo de 8 notas (grados) que se repite con variaciones: le da «canción» a la melodía
    let sd = style * 977 + 13;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const motif = Array.from({ length: 8 }, () => Math.floor(rnd() * 7) + (rnd() < 0.3 ? 7 : 0));
    const rhythm = [0, 2, 3, 6, 8, 10, 11, 14];
    const answer = motif.map((d, i) => (i >= 5 ? d + 2 : d));
    let step = 0, next = this.ctx.currentTime + 0.12;
    const stepDur0 = 60 / S.bpm / 4;
    this.musicOn = true;
    const tick = () => {
      if (!this.musicOn || !this.ctx) return;
      while (next < this.ctx.currentTime + 0.3) {
        const s = step % 16, barN = Math.floor(step / 16), bar = barN % 4, section = Math.floor(barN / 8) % 2;
        const intro = barN < 2;
        const hot = this.intensity > 0;
        const chordR = S.prog[bar] + (hot ? 1 : 0); // la última vuelta sube un semitono
        const sw = s % 2 === 1 ? S.swing * stepDur0 : 0;
        const t = next + sw;
        const stepDur = stepDur0 / this.tempo;
        // bajo
        const bp = S.bassPat[s];
        if (bp != null) this.mbass(root / 2 * semi(chordR + bp), stepDur * 1.7, t);
        // acorde de fondo al principio de cada compás
        if (s === 0) for (const iv of [0, third, 7]) this.mpad(root * semi(chordR + iv), stepDur * 15, S.pad, t);
        // arpegio (espacio) o contratiempos de acorde
        if (S.arp || hot) { const a = [0, third, 7, 12][s % 4]; if (s % 2 === 0 || S.arp) this.mnote(root * 2 * semi(chordR + a), stepDur * 0.8, 'square', 0.045, t, 2400); }
        else if (s % 4 === 2) for (const iv of [third, 7]) this.mnote(root * 2 * semi(chordR + iv), stepDur * 0.9, 'square', 0.04, t, 1800);
        // melodía: motivo en la sección A, respuesta en la B; descansa en la intro
        if (!intro) {
          const k = rhythm.indexOf(s);
          if (k >= 0 && !(bar === 3 && k >= 6)) {
            const m = (section ? answer : motif)[k] + (bar === 2 ? 2 : 0);
            const f0 = root * 2 * semi(chordR - S.prog[bar] + deg(m));
            const f = hot && f0 < 900 ? f0 * 2 : f0;
            this.mlead(f, stepDur * (k === 7 ? 3.5 : 1.9), S.lead, 0.1, t, S.leadCut);
            if (S.bells) this.mnote(f * 2, stepDur * 3, 'sine', 0.05, t, 8000);
          }
        }
        // batería
        this.drums(S.drums, s, t, barN, hot);
        next += stepDur; step++;
      }
      this.musicTimer = setTimeout(tick, 50);
    };
    tick();
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.musicTimer); this.tempo = 1; this.intensity = 0; }

  drums(kind, s, t, barN, hot) {
    const fill = barN % 8 === 7 && s >= 12; // redoble al final de cada frase
    const K = { pop: [0, 8, 10], rock: [0, 6, 8, 10], funk: [0, 3, 10, 13], synth: [0, 4, 8, 12], tribal: [0, 3, 6, 10, 12], epic: [0, 8, 9, 11] }[kind] || [0, 8];
    if (K.includes(s)) this.mkick(t);
    if (fill) this.msnare(t, 0.12 + (s - 12) * 0.04);
    else if (s === 4 || s === 12) this.msnare(t, kind === 'tribal' ? 0.12 : 0.22);
    if (kind === 'tribal' && [2, 7, 9, 14].includes(s)) this.mtom(t, s % 3 ? 160 : 120);
    if (kind === 'epic' && s % 4 === 0) this.mtom(t, 90);
    const hatEvery = hot || kind === 'synth' || kind === 'rock' ? 1 : 2;
    if (s % hatEvery === 0) this.mhat(t, s % 4 === 2 ? 0.12 : 0.05, kind === 'funk' && s % 8 === 6);
    if (hot && s === 0 && barN % 2 === 0) this.mcrash(t);
  }

  mnote(f, dur, type, vol, t, cut = 3000) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.05);
  }
  mlead(f, dur, type, vol, t, cut) {
    const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.Q.value = 4;
    fl.frequency.setValueAtTime(cut * 0.4, t); fl.frequency.exponentialRampToValueAtTime(cut, t + 0.04); fl.frequency.exponentialRampToValueAtTime(cut * 0.5, t + dur);
    for (const dt of [-7, 7]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = dt;
      // vibrato suave en notas largas
      if (dur > 0.25) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = f * 0.006; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.12); l.stop(t + dur + 0.05); }
      o.connect(fl); o.start(t); o.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.setTargetAtTime(vol * 0.6, t + 0.05, 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    fl.connect(g); g.connect(this.musicBus);
    const send = this.ctx.createGain(); send.gain.value = 0.35; g.connect(send); send.connect(this.delay);
  }
  mbass(f, dur, t) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f / 2;
    fl.type = 'lowpass'; fl.Q.value = 6; fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(220, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(this.musicBus); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  mpad(f, dur, type, t) {
    const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = 1100;
    for (const dt of [-10, 10]) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = dt; o.connect(fl); o.start(t); o.stop(t + dur + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.15); g.gain.setValueAtTime(0.035, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    fl.connect(g); g.connect(this.musicBus);
    const send = c.createGain(); send.gain.value = 0.5; g.connect(send); send.connect(this.verbSend);
  }
  mkick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.28);
  }
  msnare(t, vol) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(vol * 2.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.18);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    og.gain.setValueAtTime(vol * 1.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og); og.connect(this.musicBus); o.start(t); o.stop(t + 0.12);
    const send = c.createGain(); send.gain.value = 0.4; g.connect(send); send.connect(this.verbSend);
  }
  mtom(t, f0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.2);
    g.gain.setValueAtTime(0.45, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.3);
  }
  mhat(t, vol, open = false) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.22 : 0.05));
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.25);
  }
  mcrash(t) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
    const g = c.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t); s.stop(t + 1.25);
  }
}
