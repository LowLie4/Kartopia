// Entrada: teclado y mandos. Cada jugador lee con un esquema de teclas y su propio mando.
export const SCHEMES = {
  // 1 jugador: vale cualquier tecla
  solo: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    drift: ['Space', 'ShiftLeft', 'ShiftRight', 'KeyK'], item: ['KeyE', 'KeyJ'], itemBack: ['KeyX', 'KeyQ', 'KeyL'] },
  // jugador 1 en pantalla dividida: lado izquierdo del teclado
  p1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], drift: ['Space', 'ShiftLeft'], item: ['KeyE'], itemBack: ['KeyQ'] },
  // jugador 2 en pantalla dividida: lado derecho del teclado
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    drift: ['ShiftRight', 'ControlRight', 'Period'], item: ['Enter', 'NumpadEnter'], itemBack: ['Slash', 'NumpadSubtract'] },
};
const GAME_KEYS = new Set(Object.values(SCHEMES).flatMap((s) => Object.values(s).flat()));

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.taps = new Set();
    this.enabled = false;
    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; // escribiendo (chat, nombre…): no conduce
      if (this.enabled && GAME_KEYS.has(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) { this.pressed.add(e.code); this.taps.add(e.code); }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => this.keys.clear());
    this.padPrev = [];
  }

  pads() {
    try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected); }
    catch { return []; }
  }

  /**
   * Lectura de un jugador.
   * @param scheme 'solo' | 'p1' | 'p2'
   * @param padIndex qué mando conectado le corresponde
   */
  read(scheme = 'solo', padIndex = 0) {
    const S = SCHEMES[scheme], k = this.keys;
    const any = (list) => list.some((c) => k.has(c));
    let steer = (any(S.right) ? 1 : 0) - (any(S.left) ? 1 : 0);
    let throttle = any(S.up) ? 1 : 0;
    let brake = any(S.down) ? 1 : 0;
    let drift = any(S.drift);
    // un toque muy rápido (pulsar y soltar entre dos fotogramas) también cuenta
    let item = any(S.item) || S.item.some((c) => this.taps.has(c));
    let itemBack = any(S.itemBack) || S.itemBack.some((c) => this.taps.has(c));
    S.item.forEach((c) => this.taps.delete(c)); S.itemBack.forEach((c) => this.taps.delete(c));
    const p = this.pads()[padIndex];
    if (p) {
      const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
      const ax = p.axes[0] || 0;
      if (Math.abs(ax) > 0.15) steer = Math.max(-1, Math.min(1, ax * 1.15));
      if (b(14)) steer = -1; if (b(15)) steer = 1;
      if (b(0) || b(7)) throttle = 1;
      if (b(1) || b(6)) brake = 1;
      if (b(5)) drift = true;
      if (b(2)) item = true;          // X (Xbox) / □ : hacia delante
      if (b(3) || b(4)) itemBack = true; // Y / △ o LB: hacia atrás
    }
    if (item) itemBack = false;
    return { steer, throttle, brake, drift, item, itemBack };
  }

  /** Teclas/botones pulsados desde la última llamada (para menús y pausa). */
  consume() {
    const out = new Set(this.pressed);
    this.pressed.clear();
    // los toques de objeto que nadie ha leído (p. ej. en el menú) caducan aquí
    if (!this.enabled) this.taps.clear();
    const pads = this.pads();
    pads.forEach((p, pi) => {
      const prev = this.padPrev[pi] || [];
      p.buttons.forEach((btn, i) => { if (btn.pressed && !prev[i]) out.add('Pad' + i); });
      this.padPrev[pi] = p.buttons.map((b) => b.pressed);
    });
    return out;
  }
}
