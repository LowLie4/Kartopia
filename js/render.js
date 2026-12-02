// Render 3D con Three.js: pista, decorado, karts, objetos, partículas y cámara.
import * as THREE from 'three';
import { DRIFT_LV1, DRIFT_LV2, TRICK_WINDOW } from './physics.js';
import { makeKartMesh } from './models.js';

/** Tamaño de los karts en carrera (la vista previa los muestra a tamaño completo). */
export const KART_SCALE = 0.85;

const THEMES = {
  playa: { sky: 0x8fd3ff, fog: [0x9fdcff, 160, 620], ground: 0xe8d39a, shoulder: 0xcdb36d, wallA: '#ffffff', wallB: '#2f7bff',
    hemi: [0xffffff, 0xd8c79a, 1.0], sun: [0xfff1d6, 2.2], outer: 0x1aa7d8 },
  volcan: { sky: 0x2a1020, fog: [0x3a1424, 110, 480], ground: 0x3b2a27, shoulder: 0x5a3b30, wallA: '#1a1a1a', wallB: '#ff7a1a',
    hemi: [0xffc0a0, 0x502020, 1.3], sun: [0xffb08a, 2.3], outer: 0xff4a10 },
  ciudad: { sky: 0x070b22, fog: [0x0b1030, 120, 500], ground: 0x1d2027, shoulder: 0x2d3a2c, wallA: '#ff2fb4', wallB: '#22e1ff',
    hemi: [0x8aa0ff, 0x1a1020, 0.7], sun: [0xb8c4ff, 0.9], outer: 0x11131a, glowWalls: true },
  neon: { sky: 0x14002e, fog: [0x2a0050, 150, 620], ground: 0x0c0420, shoulder: 0x1c0a33, wallA: '#ff2fd6', wallB: '#25f4ff',
    hemi: [0xc890ff, 0x200040, 0.8], sun: [0xff9ef0, 1.1], outer: 0x070012, glowWalls: true, grid: true },
  navidad: { sky: 0xb8d3ec, fog: [0xd6e6f5, 120, 540], ground: 0xf2f6fc, shoulder: 0xdde8f4, wallA: '#ffffff', wallB: '#e63946',
    hemi: [0xffffff, 0xb0c4dc, 1.15], sun: [0xfff1dc, 1.9], outer: 0xe6eef8 },
  selva: { sky: 0x9fd9c0, fog: [0x86bfa2, 100, 470], ground: 0x3f7f35, shoulder: 0x6b5634, wallA: '#8a7a58', wallB: '#5e6b3a',
    hemi: [0xeaffda, 0x2a4020, 1.1], sun: [0xfff0c4, 2.1], outer: 0x2a8f86 },
};

function rngSeed(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const TEX = {};
function textures() {
  if (TEX.road) return TEX;
  TEX.road = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3d4046'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = 50 + Math.random() * 30; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#f2f2f2'; g.fillRect(4, 0, 7, h); g.fillRect(w - 11, 0, 7, h);
    g.fillStyle = '#e8d24a'; g.fillRect(w / 2 - 3, 0, 6, h / 2);
  });
  TEX.curb = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e8352b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h / 2); });
  TEX.checker = canvasTex(128, 32, (g, w, h) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); }
  });
  TEX.pad = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffb300'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff3d7f';
    for (const y0 of [0, 64]) { g.beginPath(); g.moveTo(10, y0 + 54); g.lineTo(64, y0 + 10); g.lineTo(118, y0 + 54); g.lineTo(118, y0 + 64); g.lineTo(64, y0 + 24); g.lineTo(10, y0 + 64); g.closePath(); g.fill(); }
  });
  TEX.ramp = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#2a64ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 16, w, 5);
  });
  TEX.windows = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#141824'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 10) {
      const r = Math.random();
      g.fillStyle = r < 0.45 ? '#ffd86b' : r < 0.6 ? '#7fe8ff' : '#1c2030'; g.fillRect(x, y, 6, 6);
    }
  });
  TEX.grid = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#0c0420'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff3be0'; g.lineWidth = 3; g.shadowColor = '#ff3be0'; g.shadowBlur = 8;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
  TEX.synthSun = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffe45c'); gr.addColorStop(0.55, '#ff6ab0'); gr.addColorStop(1, '#a12bff');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = h * 0.55 + i * 16; g.fillRect(0, y, w, 3 + i * 1.6); }
  }, false);
  TEX.cane = canvasTex(32, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e63946'; for (let y = -32; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 16); g.lineTo(w, y + 24); g.lineTo(0, y + 8); g.fill(); }
  });
  TEX.stone = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8f8466'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5d5540'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 * 24; x < w; x += 48) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
    for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.5 ? '#6f8a3a88' : '#a39a7a66'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
  return TEX;
}

function wallTex(a, b) {
  return canvasTex(64, 32, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h); });
}

function bannerTex(text) {
  return canvasTex(512, 64, (g, w, h) => {
    for (let x = 0; x < 64; x++) for (let y = 0; y < 8; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); }
    g.fillStyle = 'rgba(255,40,120,0.92)'; g.fillRect(120, 6, 272, 52);
    g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 34);
  }, false);
}

/** Tira de triángulos a lo largo de la pista. fn(p,k,s) -> [[x,y,z],[x,y,z]] */
function strip(track, k0, k1, fn, vScale, mat) {
  const pos = [], uv = [], idx = [];
  const { samples, N, step } = track;
  let n = 0;
  for (let k = k0; k <= k1; k++) {
    const p = samples[((k % N) + N) % N];
    const [a, b] = fn(p, k, k * step);
    pos.push(...a, ...b);
    uv.push(0, (k * step) / vScale, 1, (k * step) / vScale);
    if (n > 0) { const i = n * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    n++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const off = (p, d, y) => [p.x + p.nx * d, y, p.z + p.nz * d];

// ---------- karts ----------
function std(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...extra }); }

export { makeKartMesh };

function makeLabel(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(250, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(20,16,42,0.8)'; g.beginPath(); g.roundRect((256 - w) / 2, 6, w, 52, 14); g.fill();
  g.fillStyle = '#fff'; g.fillText(text.slice(0, 14), 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // tamaño fijo en pantalla, así no tapa nada aunque el kart esté pegado a la cámara
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true, sizeAttenuation: false }));
  sp.scale.set(0.12, 0.03, 1); sp.position.y = 2.6; sp.renderOrder = 10;
  return sp;
}

// ---------- partículas ----------
class Particles {
  constructor(scene, max = 900) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.baseCol = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const sprite = canvasTex(32, 32, (c, w, h) => {
      const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }, false);
    this.mat = new THREE.PointsMaterial({ size: 0.7, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
    scene.add(this.points);
    this.next = 0;
  }
  emit(x, y, z, vx, vy, vz, color, life) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const c = new THREE.Color(color);
    this.baseCol[i * 3] = c.r; this.baseCol[i * 3 + 1] = c.g; this.baseCol[i * 3 + 2] = c.b;
    this.life[i] = life; this.maxLife[i] = life;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.maxLife[i]);
      for (let a = 0; a < 3; a++) { this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt; this.col[i * 3 + a] = this.baseCol[i * 3 + a] * f; }
      this.vel[i * 3 + 1] -= 4 * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------- renderer ----------
export class GameRenderer {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.views = [];
    this.setViews([0]);
    window.addEventListener('resize', () => this.resize());
    this.time = 0;
  }
  /** Una vista por jugador humano (1 = pantalla completa, 2 = arriba/abajo). */
  setViews(ids) {
    this.views = ids.map((id) => ({ id, camera: new THREE.PerspectiveCamera(72, 1, 0.1, 1600), camHeading: 0, camInit: false, shake: 0 }));
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const vh = h / Math.max(1, this.views.length);
    for (const v of this.views) { v.camera.aspect = w / vh; v.camera.updateProjectionMatrix(); }
  }
  addShake(id, amount) {
    for (const v of this.views) if (id == null || v.id === id) v.shake = Math.max(v.shake, amount);
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    this.scene = new THREE.Scene();
  }

  buildWorld(track, chars) {
    this.dispose();
    const T = THEMES[track.def.theme];
    const tex = textures();
    const scene = this.scene;
    this.track = track; this.theme = T;
    scene.background = new THREE.Color(T.sky);
    scene.fog = new THREE.Fog(...T.fog);
    scene.add(new THREE.HemisphereLight(...T.hemi));
    const sun = new THREE.DirectionalLight(...T.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
    sun.shadow.bias = -0.0008;
    scene.add(sun); scene.add(sun.target);
    this.sun = sun;

    const { samples, N } = track;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of samples) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, sx = maxX - minX + 160, sz = maxZ - minZ + 160;
    this.bounds = { minX, maxX, minZ, maxZ };

    // suelo
    let groundMat = std(T.ground, { roughness: 1 });
    if (T.grid) {
      const gt = tex.grid.clone(); gt.needsUpdate = true; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(sx / 12, sz / 12);
      groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: gt, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 0.8, roughness: 0.9 });
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), groundMat);
    ground.position.set(cx, -0.02, cz); ground.receiveShadow = true; scene.add(ground);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
      track.def.theme === 'volcan' ? new THREE.MeshBasicMaterial({ color: T.outer }) : std(T.outer, { roughness: track.def.theme === 'playa' ? 0.2 : 1, metalness: 0.1 }));
    outer.position.set(cx, -0.6, cz); scene.add(outer);
    this.outer = outer;

    // carretera, bordillos, arcén, muros
    const H = track.half, Wl = track.wall;
    const road = strip(track, 0, N, (p) => [off(p, H, 0.02), off(p, -H, 0.02)], 8, new THREE.MeshStandardMaterial({ map: tex.road, roughness: 0.9, side: THREE.DoubleSide }));
    road.receiveShadow = true; road.castShadow = false; scene.add(road);
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curb, roughness: 0.8, side: THREE.DoubleSide });
    const shMat = std(T.shoulder, { roughness: 1, side: THREE.DoubleSide });
    for (const s of [1, -1]) {
      const c = strip(track, 0, N, (p) => [off(p, s * H, 0.05), off(p, s * (H + 1.3), 0.05)], 3, curbMat); c.receiveShadow = true; scene.add(c);
      const sh = strip(track, 0, N, (p) => [off(p, s * (H + 1.3), 0.03), off(p, s * Wl, 0.03)], 4, shMat); sh.receiveShadow = true; scene.add(sh);
      const wt = wallTex(T.wallA, T.wallB);
      const wm = T.glowWalls
        ? new THREE.MeshBasicMaterial({ map: wt, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ map: wt, roughness: 0.7, side: THREE.DoubleSide });
      const w = strip(track, 0, N, (p) => [off(p, s * (Wl + 0.3), 0), off(p, s * (Wl + 0.3), 1.1)], 4, wm); w.castShadow = true; scene.add(w);
    }
    // salida
    const sl = strip(track, -1, 2, (p) => [off(p, H, 0.06), off(p, -H, 0.06)], 3, new THREE.MeshBasicMaterial({ map: tex.checker, side: THREE.DoubleSide }));
    scene.add(sl);
    const p0 = samples[0];
    const gate = new THREE.Group();
    const postM = std(0xdddddd, { metalness: 0.5 });
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 8, 10), postM); m.position.set(s * (Wl + 0.8), 4, 0); m.castShadow = true; gate.add(m); }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(Wl * 2 + 2, 1.6, 0.4), [postM, postM, postM, postM,
      new THREE.MeshBasicMaterial({ map: bannerTex('★ META ★') }), new THREE.MeshBasicMaterial({ map: bannerTex('★ META ★') })]);
    ban.position.y = 7.6; gate.add(ban);
    gate.position.set(p0.x, 0, p0.z);
    gate.rotation.y = p0.heading + Math.PI;
    scene.add(gate);

    // placas de turbo
    this.padTex = tex.pad.clone(); this.padTex.needsUpdate = true;
    const padMat = new THREE.MeshBasicMaterial({ map: this.padTex, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    for (const b of track.boostPads) {
      const k0 = Math.round(b.s / track.step), k1 = k0 + Math.round(track.padLen / track.step);
      const l0 = b.w ? b.lat + b.w / 2 : H - 1.5, l1 = b.w ? b.lat - b.w / 2 : -(H - 1.5);
      scene.add(strip(track, k0, k1, (p) => [off(p, l0, 0.07), off(p, l1, 0.07)], b.w ? b.w : 3.5, padMat));
    }
    // rampas
    const rampMat = new THREE.MeshStandardMaterial({ map: tex.ramp, roughness: 0.6, side: THREE.DoubleSide });
    const sideMat = std(0x1c3fa8, { side: THREE.DoubleSide });
    const trickMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    for (const r of track.ramps) {
      const k0 = Math.round(r / track.step), k1 = k0 + Math.round(track.rampLen / track.step);
      const hAt = (k) => track.rampHeight * Math.min(1, (k - k0) * track.step / track.rampLen);
      const top = strip(track, k0, k1, (p, k) => [off(p, H - 1, hAt(k) + 0.05), off(p, -(H - 1), hAt(k) + 0.05)], 2, rampMat);
      top.castShadow = true; top.receiveShadow = true; scene.add(top);
      // zona de truco (final de la rampa): pulsar derrape aquí da turbo al aterrizar
      const kt = k0 + Math.round(track.rampLen * (1 - TRICK_WINDOW) / track.step);
      scene.add(strip(track, kt, k1, (p, k) => [off(p, H - 1.2, hAt(k) + 0.09), off(p, -(H - 1.2), hAt(k) + 0.09)], 1, trickMat));
      for (const s of [1, -1]) scene.add(strip(track, k0, k1, (p, k) => [off(p, s * (H - 1), 0), off(p, s * (H - 1), hAt(k) + 0.05)], 2, sideMat));
      const pe = samples[k1 % N];
      const face = new THREE.Mesh(new THREE.PlaneGeometry((H - 1) * 2, track.rampHeight), sideMat);
      face.position.set(pe.x, track.rampHeight / 2, pe.z); face.rotation.y = pe.heading; scene.add(face);
    }

    // cajas de objetos (cristales)
    this.crystalGeo = new THREE.OctahedronGeometry(0.9, 0);
    this.crystalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7a3cff, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.85 });
    this.crystals = [];

    // monedas (una sola malla instanciada)
    const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20); coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc81e, emissive: 0x7a4a00, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3 });
    const nCoins = Math.max(1, (track.coins || []).length);
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, nCoins);
    this.coinMesh.castShadow = true; this.coinMesh.count = (track.coins || []).length;
    scene.add(this.coinMesh);
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._sv = new THREE.Vector3(); this._e = new THREE.Euler();

    this.snow = null; this.bigStar = null; this.floaters = null; this.volcanoTop = null;
    this.buildScenery(track, T, cx, cz);

    // karts / objetos / partículas
    this.kartMeshes = new Map();
    this.projMeshes = new Map();
    this.hazMeshes = new Map();
    this.effMeshes = new Map();
    this.particles = new Particles(scene);
    this.chars = chars;
  }

  buildScenery(track, T, cx, cz) {
    const scene = this.scene, rng = rngSeed(track.def.name.length * 977 + 13);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const free = (x, z, m) => track.nearest(x, z, -1).dist > track.wall + m;
    const pick = (count, margin, pad = 50) => {
      const out = [];
      for (let t = 0; t < count * 8 && out.length < count; t++) {
        const x = minX - pad + rng() * (maxX - minX + pad * 2), z = minZ - pad + rng() * (maxZ - minZ + pad * 2);
        if (free(x, z, margin)) out.push([x, z]);
      }
      return out;
    };
    const inst = (geo, mat, list, setup) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      const o = new THREE.Object3D(), c = new THREE.Color();
      list.forEach((it, i) => { setup(o, it, i, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (m.instanceColor || c.__set) m.setColorAt(i, c); });
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m); return m;
    };
    const theme = track.def.theme;
    if (theme === 'playa') {
      const palms = pick(170, 4);
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 7, 7); trunkGeo.translate(0, 3.5, 0);
      inst(trunkGeo, std(0x8b5a2b), palms, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.set((rng() - 0.5) * 0.3, rng() * 6, (rng() - 0.5) * 0.3); o.scale.setScalar(0.8 + rng() * 0.5); });
      const leafGeo = new THREE.ConeGeometry(0.7, 4, 4); leafGeo.rotateZ(Math.PI / 2); leafGeo.translate(2, 0, 0); leafGeo.scale(1, 0.25, 1);
      const leaves = [];
      palms.forEach(([x, z]) => { for (let i = 0; i < 6; i++) leaves.push([x, z, i]); });
      inst(leafGeo, std(0x2f9e44), leaves, (o, [x, z, i]) => { o.position.set(x, 6.8, z); o.rotation.set(0, i * 1.05 + x, -0.45); o.scale.setScalar(1); });
      // sombrillas
      const umb = pick(38, 3);
      const umbGeo = new THREE.ConeGeometry(1.8, 0.8, 8); umbGeo.translate(0, 2.6, 0);
      const um = inst(umbGeo, std(0xffffff), umb, (o, [x, z], i, c) => { o.position.set(x, 0, z); c.set([0xff4d6d, 0x4dabff, 0xffd43b, 0x69db7c][i % 4]); c.__set = true; });
      inst(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 5).translate(0, 1.3, 0), std(0xeeeeee), umb, (o, [x, z]) => { o.position.set(x, 0, z); });
      um.instanceColor && (um.instanceColor.needsUpdate = true);
      // sol
      const sunM = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
      sunM.position.set(cx + 400, 220, cz - 600); scene.add(sunM);
    } else if (theme === 'volcan') {
      // volcán principal fuera del circuito
      const vx = cx + (this.bounds.maxX - this.bounds.minX) * 0.5 + 120, vz = cz - 60;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(18, 95, 90, 24, 1, true), std(0x2a1a17, { roughness: 1, side: THREE.DoubleSide }));
      cone.position.set(vx, 44, vz); scene.add(cone);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(18, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a00, fog: false }));
      glow.position.set(vx, 88, vz); scene.add(glow);
      this.volcanoTop = new THREE.Vector3(vx, 90, vz);
      const rocks = pick(210, 3);
      inst(new THREE.DodecahedronGeometry(1.6, 0), std(0x4a3a36, { roughness: 1, flatShading: true }), rocks,
        (o, [x, z]) => { o.position.set(x, 0.4, z); o.rotation.set(rng() * 3, rng() * 3, rng() * 3); o.scale.set(0.6 + rng() * 2, 0.5 + rng() * 2.2, 0.6 + rng() * 2); });
      const pools = pick(26, 8);
      inst(new THREE.CircleGeometry(4, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a1a }), pools,
        (o, [x, z]) => { o.position.set(x, 0.03, z); o.scale.setScalar(0.6 + rng() * 1.2); }).castShadow = false;
      const pillars = pick(45, 6);
      inst(new THREE.CylinderGeometry(1.2, 2.5, 14, 6).translate(0, 7, 0), std(0x2d2220, { flatShading: true }), pillars,
        (o, [x, z]) => { o.position.set(x, 0, z); o.scale.set(1, 0.6 + rng() * 1.4, 1); o.rotation.y = rng() * 3; });
    } else if (theme === 'neon') this.sceneryNeon(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'navidad') this.sceneryNavidad(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'selva') this.scenerySelva(track, T, cx, cz, rng, pick, inst);
    else {
      // edificios
      const blds = pick(240, 7, 70);
      const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      const winTex = textures().windows;
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.9, roughness: 0.8 });
      const b = inst(geo, mat, blds, (o, [x, z], i, c) => {
        const w = 8 + rng() * 10, d = 8 + rng() * 10, h = 12 + rng() * 45;
        o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.y = 0;
        c.setHSL(0.6 + rng() * 0.2, 0.25, 0.55 + rng() * 0.2); c.__set = true;
      });
      b.instanceColor && (b.instanceColor.needsUpdate = true);
      // farolas
      const lamps = [];
      for (let k = 0; k < track.N; k += Math.round(22 / track.step)) for (const s of [1, -1]) {
        const p = track.samples[k]; lamps.push([p.x + p.nx * s * (track.wall + 1.5), p.z + p.nz * s * (track.wall + 1.5)]);
      }
      inst(new THREE.CylinderGeometry(0.12, 0.15, 6, 6).translate(0, 3, 0), std(0x333844, { metalness: 0.6 }), lamps, (o, [x, z]) => { o.position.set(x, 0, z); });
      inst(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), lamps, (o, [x, z]) => { o.position.set(x, 6.1, z); }).castShadow = false;
      // estrellas
      const sp = [];
      for (let i = 0; i < 700; i++) { const a = rng() * Math.PI * 2, e = 0.15 + rng() * 1.2, r = 900; sp.push(cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
    }
  }

  /** Arcos de luz sobre la pista cada `every` metros (marcan el ritmo y dan sensación de velocidad). */
  trackArches(track, every, colors, thick = 0.35) {
    const W = track.wall + 1.2;
    const geo = new THREE.TorusGeometry(W, thick, 8, 40, Math.PI);
    const mats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
    let i = 0;
    for (let k = Math.round(30 / track.step); k < track.N - 20; k += Math.round(every / track.step)) {
      const p = track.samples[k];
      const m = new THREE.Mesh(geo, mats[i++ % mats.length]);
      m.position.set(p.x, 0, p.z); m.rotation.y = p.heading + Math.PI / 2; m.scale.y = 0.75;
      this.scene.add(m);
    }
  }

  sceneryNeon(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // sol retro en el horizonte
    const sun = new THREE.Mesh(new THREE.CircleGeometry(160, 48), new THREE.MeshBasicMaterial({ map: textures().synthSun, transparent: true, fog: false }));
    sun.position.set(cx, 120, cz - 900); scene.add(sun);
    // montañas de alambre al fondo
    const mGeo = new THREE.ConeGeometry(60, 70, 4, 1);
    const mMat = new THREE.MeshBasicMaterial({ color: 0x25f4ff, wireframe: true, fog: false, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = 620 + rng() * 120; const m = new THREE.Mesh(mGeo, mMat); m.position.set(cx + Math.cos(a) * r, 30, cz + Math.sin(a) * r); m.scale.setScalar(0.7 + rng() * 0.9); m.rotation.y = rng(); scene.add(m); }
    // pirámides y cubos brillantes
    const pyr = pick(60, 8, 70);
    inst(new THREE.ConeGeometry(6, 9, 4).translate(0, 4.5, 0), new THREE.MeshStandardMaterial({ color: 0x1a0638, emissive: 0x7a1cff, emissiveIntensity: 0.5, flatShading: true }), pyr,
      (o, [x, z]) => { o.position.set(x, 0, z); o.scale.setScalar(0.6 + rng() * 1.6); o.rotation.y = rng() * 3; });
    const cubes = pick(70, 6, 60);
    const cm = inst(new THREE.BoxGeometry(2.2, 2.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff }), cubes, (o, [x, z], i, c) => {
      o.position.set(x, 4 + rng() * 10, z); o.rotation.set(rng() * 3, rng() * 3, rng() * 3); c.set([0xff2fd6, 0x25f4ff, 0xffe45c][i % 3]); c.__set = true; });
    cm.instanceColor && (cm.instanceColor.needsUpdate = true); cm.castShadow = false;
    this.floaters = cm;
    this.trackArches(track, 70, [0xff2fd6, 0x25f4ff]);
    this.addStars(cx, cz, rng, 900);
  }

  sceneryNavidad(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // pinos nevados con lucecitas
    const pines = pick(230, 4);
    const pine = std(0x1f5a3a, { flatShading: true }), snow = std(0xffffff, { roughness: 0.9 });
    inst(new THREE.CylinderGeometry(0.3, 0.4, 2, 6).translate(0, 1, 0), std(0x6b4423), pines, (o, [x, z]) => { o.position.set(x, 0, z); o.scale.setScalar(1); });
    for (const [y, r, h] of [[2.2, 3, 4], [4.4, 2.3, 3.5], [6.3, 1.5, 3]]) {
      inst(new THREE.ConeGeometry(r, h, 8).translate(0, y + h / 2 - 0.5, 0), pine, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + ((i * 37) % 10) / 20); });
      inst(new THREE.ConeGeometry(r * 0.6, h * 0.35, 8).translate(0, y + h - 0.6, 0), snow, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + ((i * 37) % 10) / 20); });
    }
    const bulbs = [];
    pines.forEach(([x, z], i) => { if (i % 2) return; for (let j = 0; j < 6; j++) { const a = j * 1.9 + i, y = 2.5 + j * 0.8; const r = 2.6 - j * 0.3; bulbs.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, j]); } });
    const bm = inst(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs, (o, [x, y, z, j], i, c) => {
      o.position.set(x, y, z); c.set([0xff3b3b, 0xffd23f, 0x3bb4ff, 0x4dff7a][(i + j) % 4]); c.__set = true; });
    bm.instanceColor && (bm.instanceColor.needsUpdate = true); bm.castShadow = false;
    // regalos
    const gifts = pick(60, 3);
    const gm = inst(new THREE.BoxGeometry(1.6, 1.4, 1.6).translate(0, 0.7, 0), std(0xffffff), gifts, (o, [x, z], i, c) => {
      o.position.set(x, 0, z); o.rotation.y = rng() * 3; o.scale.setScalar(0.7 + rng() * 0.8); c.set([0xe63946, 0x2a9d8f, 0xffb703, 0x7b2cbf][i % 4]); c.__set = true; });
    gm.instanceColor && (gm.instanceColor.needsUpdate = true);
    inst(new THREE.BoxGeometry(1.7, 1.45, 0.3).translate(0, 0.7, 0), std(0xfff3c4), gifts, (o, [x, z]) => { o.position.set(x, 0, z); });
    // muñecos de nieve
    const men = pick(26, 4);
    inst(new THREE.SphereGeometry(1.2, 14, 10).translate(0, 1.1, 0), snow, men, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.SphereGeometry(0.8, 14, 10).translate(0, 2.7, 0), snow, men, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.ConeGeometry(0.12, 0.6, 8).rotateX(Math.PI / 2).translate(0, 2.7, 0.9), std(0xff7b00), men, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.y = rng() * 6; });
    // bastones de caramelo junto a la pista
    const canes = [];
    for (let k = 0; k < track.N; k += Math.round(30 / track.step)) for (const sg of [1, -1]) { const p = track.samples[k]; canes.push([p.x + p.nx * sg * (track.wall + 2), p.z + p.nz * sg * (track.wall + 2)]); }
    const caneTex = textures().cane;
    inst(new THREE.CylinderGeometry(0.28, 0.28, 5, 8).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ map: caneTex, roughness: 0.4 }), canes, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.TorusGeometry(0.7, 0.28, 8, 12, Math.PI).translate(0.7, 5, 0), new THREE.MeshStandardMaterial({ map: caneTex, roughness: 0.4 }), canes, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.y = rng() * 6; });
    // árbol gigante en el centro, con estrella
    const big = new THREE.Group();
    for (const [y, r, h] of [[0, 16, 20], [14, 12, 18], [26, 8, 16]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12).translate(0, y + h / 2, 0), pine); c.castShadow = true; big.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(3, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 })); star.position.y = 44; big.add(star);
    const far = (x, z) => track.nearest(x, z, -1).dist > track.wall + 22;
    let bx = cx, bz = cz;
    for (let t = 0; t < 200 && !far(bx, bz); t++) { bx = cx + (rng() - 0.5) * 160; bz = cz + (rng() - 0.5) * 160; }
    big.position.set(bx, 0, bz); scene.add(big);
    this.bigStar = star;
    // nieve que cae
    const n = 2500, pos = new Float32Array(n * 3);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    for (let i = 0; i < n; i++) { pos[i * 3] = minX - 60 + rng() * (maxX - minX + 120); pos[i * 3 + 1] = rng() * 60; pos[i * 3 + 2] = minZ - 60 + rng() * (maxZ - minZ + 120); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false }));
    scene.add(this.snow);
  }

  scenerySelva(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // árboles grandes
    const trees = pick(200, 5);
    inst(new THREE.CylinderGeometry(0.6, 1.1, 12, 7).translate(0, 6, 0), std(0x5a3d22), trees, (o, [x, z]) => { o.position.set(x, 0, z); o.scale.set(1, 0.7 + rng() * 0.8, 1); });
    const leaf = std(0x2f8a2f, { flatShading: true }), leaf2 = std(0x3fa33a, { flatShading: true });
    inst(new THREE.IcosahedronGeometry(5, 0), leaf, trees, (o, [x, z], i) => { o.position.set(x, 10 + (i % 5), z); o.scale.set(1.2, 0.8, 1.2); o.rotation.y = i; });
    inst(new THREE.IcosahedronGeometry(3.5, 0), leaf2, trees, (o, [x, z], i) => { o.position.set(x + 2, 13 + (i % 4), z - 1.5); o.rotation.y = i * 2; });
    // helechos y arbustos
    const bush = pick(260, 3);
    inst(new THREE.IcosahedronGeometry(1.5, 0), std(0x2c6e2a, { flatShading: true }), bush, (o, [x, z]) => { o.position.set(x, 0.6, z); o.scale.set(1 + rng(), 0.6 + rng() * 0.6, 1 + rng()); });
    // templos escalonados
    const stoneM = new THREE.MeshStandardMaterial({ map: textures().stone, roughness: 0.95 });
    const temples = pick(6, 30, 60);
    for (const [x, z] of temples) {
      const g = new THREE.Group(); const sz = 18 + rng() * 10;
      for (let i = 0; i < 5; i++) { const s2 = sz * (1 - i * 0.17); const b = new THREE.Mesh(new THREE.BoxGeometry(s2, 3.2, s2), stoneM); b.position.y = 1.6 + i * 3.2; b.castShadow = true; b.receiveShadow = true; g.add(b); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.25, 4, sz * 0.25), stoneM); top.position.y = 5 * 3.2 + 2; g.add(top);
      g.position.set(x, 0, z); g.rotation.y = rng() * Math.PI; scene.add(g);
    }
    // columnas en ruinas junto a la pista
    const cols = [];
    for (let k = 0; k < track.N; k += Math.round(45 / track.step)) { const p = track.samples[k], sg = (k / 45) % 2 ? 1 : -1; cols.push([p.x + p.nx * sg * (track.wall + 3), p.z + p.nz * sg * (track.wall + 3)]); }
    inst(new THREE.CylinderGeometry(1, 1.2, 7, 10).translate(0, 3.5, 0), stoneM, cols, (o, [x, z]) => { o.position.set(x, 0, z); o.scale.y = 0.5 + rng() * 0.9; o.rotation.z = (rng() - 0.5) * 0.15; });
    // arcos de lianas sobre la pista
    this.trackArches(track, 90, [0x2e7d32, 0x558b2f], 0.5);
    // luciérnagas
    const ff = pick(160, 1, 30);
    const fm = inst(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: 0xeaff7a }), ff, (o, [x, z]) => { o.position.set(x, 1 + rng() * 4, z); });
    fm.castShadow = false;
  }

  addStars(cx, cz, rng, n) {
    const sp = [];
    for (let i = 0; i < n; i++) { const a = rng() * Math.PI * 2, e = 0.12 + rng() * 1.2, r = 900; sp.push(cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
  }

  /** Expresiones y gestos del piloto: parpadeo, mirada, mareo, alegría y celebración. */
  animatePilot(k, u, dt) {
    const f = u.face; if (!f) return;
    u.blinkT -= dt;
    if (u.blinkT < 0) { f.blink(true); if (u.blinkT < -0.12) { f.blink(false); u.blinkT = 2 + Math.random() * 3.5; } }
    if (u.lastPlace >= 0 && k.place < u.lastPlace) u.happyT = 1.2; // ha adelantado
    u.lastPlace = k.place;
    if (u.happyT > 0) u.happyT -= dt;
    let st = 'normal';
    if (k.spin > 0 || k.shrink > 0) st = 'mareo';
    else if (k.finished || u.happyT > 0 || k.trickAnim > 0) st = 'feliz';
    else if (k.boost > 0.5 || k.airborne) st = 'sorpresa';
    f.set(st);
    if (st === 'mareo') f.dizzySpin(this.time);
    f.look(-(k._steer || 0));
    // celebración al terminar: brazos arriba
    u.celebrate = !!k.finished;
    const target = u.celebrate ? -2.6 + Math.sin(this.time * 8 + k.id) * 0.3 : 0;
    for (const a of u.arms) a.rotation.x += (target - a.rotation.x) * Math.min(1, dt * 8);
  }

  ensureKarts(race) {
    for (const k of race.karts) {
      if (this.kartMeshes.has(k.id)) continue;
      const m = makeKartMesh(k.build);
      if (k.label) m.add(makeLabel(k.label));
      this.scene.add(m);
      this.kartMeshes.set(k.id, m);
    }
  }

  update(race, dt) {
    this.time += dt;
    this.ensureKarts(race);
    const P = this.particles;
    // cristales
    while (this.crystals.length < race.boxes.length) {
      const m = new THREE.Mesh(this.crystalGeo, this.crystalMat); m.castShadow = true; this.scene.add(m); this.crystals.push(m);
    }
    race.boxes.forEach((b, i) => {
      const m = this.crystals[i];
      m.visible = b.active;
      m.position.set(b.x, 1.4 + Math.sin(this.time * 2 + i) * 0.25, b.z);
      m.rotation.set(this.time * 0.7, this.time * 1.6 + i, 0);
    });
    this.crystalMat.emissive.setHSL((this.time * 0.15) % 1, 0.9, 0.45);
    if (this.coinMesh && race.coins) {
      race.coins.forEach((c, i) => {
        if (i >= this.coinMesh.count) return;
        this._e.set(0, this.time * 3 + i * 0.4, 0); this._q.setFromEuler(this._e);
        this._v.set(c.x, 1.0 + Math.sin(this.time * 3 + i) * 0.12, c.z);
        this._sv.setScalar(c.active ? 1 : 0.0001);
        this._m4.compose(this._v, this._q, this._sv); this.coinMesh.setMatrixAt(i, this._m4);
      });
      this.coinMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.padTex) this.padTex.offset.y = -this.time * 1.5;

    for (const k of race.karts) {
      const m = this.kartMeshes.get(k.id);
      const u = m.userData;
      m.position.set(k.x, k.y, k.z);
      m.rotation.y = k.heading;
      // el morro apunta hacia el interior de la curva (derrapando a la derecha mira a la derecha)
      u.vis.rotation.y = -k.slide;
      const trick = k.trickAnim > 0 ? (1 - k.trickAnim / 0.55) * Math.PI * 2 : 0; // giro completo al hacer el truco
      u.vis.rotation.z = k.tilt + trick + (k.airborne ? Math.sin(this.time * 8) * 0.03 : 0);
      const sc = (k.shrink > 0 ? 0.5 : 1) * KART_SCALE;
      u.vis.scale.lerp(new THREE.Vector3(sc, sc, sc), Math.min(1, dt * 8));
      u.shield.visible = k.shield > 0 || k.star > 0;
      if (k.star > 0) u.shield.material.color.setHSL((this.time * 1.5) % 1, 1, 0.6);
      else u.shield.material.color.setHex(u.shieldColor ??= u.shield.material.color.getHex());
      u.shield.material.opacity = 0.18 + Math.sin(this.time * 6) * 0.06;
      u.blob.position.y = 0.03 - k.y;
      u.blob.scale.setScalar(Math.max(0.4, 1 - k.y * 0.15) * sc);
      for (let i = 0; i < 4; i++) {
        const w = u.wheels[i];
        w.userData.spin.rotation.x += k.speed * dt / 0.4;
        // derrapando, las ruedas delanteras contravolantean respecto a la carrocería
        if (i < 2) w.rotation.y = k.drift.dir ? k.drift.dir * 0.28 - (k._steer || 0) * 0.15 : -(k._steer || 0) * 0.35;
      }
      this.animatePilot(k, u, dt);
      u.pilot.position.y = Math.abs(Math.sin(this.time * 14 + k.id)) * Math.min(0.04, Math.abs(k.speed) * 0.002) + (u.celebrate ? Math.abs(Math.sin(this.time * 7 + k.id)) * 0.25 : 0);
      // partículas
      const fx = Math.sin(k.heading), fz = Math.cos(k.heading), rx = Math.cos(k.heading), rz = -Math.sin(k.heading);
      const backX = k.x - fx * 1.3, backZ = k.z - fz * 1.3;
      if (k.drift.dir && k.y < 0.5) {
        const c = k.drift.charge >= DRIFT_LV2 ? 0xff7a1a : k.drift.charge >= DRIFT_LV1 ? 0x38b6ff : 0xffffcc;
        for (const s of [1, -1]) if (Math.random() < 0.8) P.emit(backX + rx * s * 0.9 * sc, 0.25, backZ + rz * s * 0.9 * sc,
          (Math.random() - 0.5) * 3 - fx * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 3 - fz * 2, c, 0.35);
      }
      if (k.star > 0) for (let i = 0; i < 3; i++) P.emit(k.x - fx * 1.5 + (Math.random() - 0.5) * 1.5, k.y + 0.4 + Math.random() * 1.5, k.z - fz * 1.5 + (Math.random() - 0.5) * 1.5,
        -fx * 4, 1 + Math.random() * 2, -fz * 4, new THREE.Color().setHSL(Math.random(), 1, 0.6).getHex(), 0.4);
      if (k.draft > 0.3 && Math.random() < 0.7) P.emit(k.x + rx * (Math.random() - 0.5) * 3 + fx * 2, k.y + 0.5 + Math.random() * 1.5, k.z + rz * (Math.random() - 0.5) * 3 + fz * 2,
        -fx * 14, 0, -fz * 14, 0xdff4ff, 0.25);
      if (k.ink > 0 && Math.random() < 0.3) P.emit(k.x, k.y + 1.6, k.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0x221a33, 0.5);
      if (k.boost > 0) for (let i = 0; i < 2; i++) P.emit(k.x - fx * 1.7 + rx * (Math.random() - 0.5) * 0.7, k.y + 0.6, k.z - fz * 1.7 + rz * (Math.random() - 0.5) * 0.7,
        -fx * 6 + (Math.random() - 0.5) * 2, Math.random() * 1.5, -fz * 6 + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? 0xff6a00 : 0xffd000, 0.3);
      if (k.offroad && Math.abs(k.speed) > 8 && Math.random() < 0.5) {
        const dc = this.track.def.theme === 'playa' ? 0x806a3a : this.track.def.theme === 'volcan' ? 0x5a2a1a : 0x2a4a2a;
        P.emit(backX, 0.3, backZ, (Math.random() - 0.5) * 3, 1.5 + Math.random(), (Math.random() - 0.5) * 3, dc, 0.6);
      }
      if (k.spin > 0 && Math.random() < 0.6) P.emit(k.x, k.y + 1.8, k.z, (Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4, 0xffffff, 0.5);
    }

    // proyectiles
    this.syncSet(race.projectiles, this.projMeshes, (p) => {
      if (p.type === 'misil') {
        const g = new THREE.Group();
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.4, 10).rotateX(Math.PI / 2), std(0xd62828));
        const n = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 10).rotateX(Math.PI / 2), std(0xffffff)); n.position.z = 1;
        g.add(b, n); return g;
      }
      if (p.type === 'charco') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.05, metalness: 0.6 }));
        m.scale.set(1, 0.45, 1); return m;
      }
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), std(0x1a1a1a, { metalness: 0.4 })));
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4), std(0xcccccc)); f.position.y = 0.7; g.add(f);
      return g;
    }, (m, p) => {
      m.position.set(p.x, p.y, p.z);
      if (p.type === 'misil') {
        m.rotation.y = p.heading;
        P.emit(p.x - Math.sin(p.heading) * 0.9, p.y, p.z - Math.cos(p.heading) * 0.9, 0, 0.5, 0, 0xffaa33, 0.25);
      } else if (p.type === 'charco') {
        m.rotation.y += 0.2;
      } else {
        const blink = p.fuse - p.t < 0.6 ? Math.sin(this.time * 40) > 0 : Math.sin(this.time * 12) > 0;
        m.children[0].material.emissive?.setHex(blink ? 0xff2020 : 0x000000);
        m.scale.setScalar(1 + Math.max(0, (p.t - p.fuse + 0.5)) * 0.6);
      }
    });
    this.syncSet(race.hazards, this.hazMeshes, () => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1.7, 18).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.05, metalness: 0.6 }));
      m.scale.set(1, 1, 0.75); return m;
    }, (m, h) => { m.position.set(h.x, 0.06, h.z); });
    this.syncSet(race.effects.filter((e) => e.type === 'boom'), this.effMeshes, () =>
      new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, depthWrite: false })),
    (m, e) => {
      const f = e.t / e.life;
      m.position.set(e.x, 1, e.z); m.scale.setScalar(0.5 + e.r * f); m.material.opacity = 1 - f;
      if (!m.userData.burst) { m.userData.burst = 1; for (let i = 0; i < 40; i++) P.emit(e.x, 1, e.z, (Math.random() - 0.5) * 18, Math.random() * 10, (Math.random() - 0.5) * 18, Math.random() < 0.5 ? 0xff4400 : 0xffcc00, 0.8); }
    });
    if (this.snow) {
      const a = this.snow.geometry.attributes.position, arr = a.array;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= dt * 4; arr[i] += Math.sin(this.time + i) * dt * 0.6; if (arr[i + 1] < 0) arr[i + 1] += 60; }
      a.needsUpdate = true;
    }
    if (this.bigStar) this.bigStar.rotation.y += dt;
    if (this.volcanoTop && Math.random() < 0.4) {
      const v = this.volcanoTop;
      P.emit(v.x + (Math.random() - 0.5) * 20, v.y, v.z + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 6, 10 + Math.random() * 8, (Math.random() - 0.5) * 6, 0xff5500, 3);
    }
    P.update(dt);

    for (const v of this.views) this.updateView(v, race, dt);
    if (this.outer && this.track.def.theme === 'volcan') this.outer.material.color.setHSL(0.04, 1, 0.45 + Math.sin(this.time * 1.5) * 0.05);
  }

  updateView(v, race, dt) {
    const cam = v.camera;
    const f = race.karts.find((k) => k.id === v.id) || race.karts[0];
    if (f.spin <= 0) v.camHeading += ((((f.heading - v.camHeading) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 7);
    const ch = v.camHeading;
    const dist = 7.2, hgt = 3.1;
    const want = new THREE.Vector3(f.x - Math.sin(ch) * dist, f.y * 0.7 + hgt, f.z - Math.cos(ch) * dist);
    if (!v.camInit) { cam.position.copy(want); v.camInit = true; }
    cam.position.lerp(want, 1 - Math.exp(-dt * 10));
    v.shake = Math.max(0, v.shake - dt * 2);
    cam.position.x += (Math.random() - 0.5) * v.shake; cam.position.y += (Math.random() - 0.5) * v.shake;
    cam.lookAt(f.x + Math.sin(ch) * 5, f.y + 1.3, f.z + Math.cos(ch) * 5);
    const fov = 72 + (f.boost > 0 ? 10 : 0) + Math.max(0, f.speed - 20) * 0.3;
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 5);
    cam.updateProjectionMatrix();
    v.focus = f;
  }

  resetCamera(race) {
    for (const v of this.views) {
      const f = race.karts.find((k) => k.id === v.id) || race.karts[0];
      v.camHeading = f.heading; v.camInit = false; v.shake = 0;
    }
  }

  // Clave por id (estable aunque los objetos lleguen nuevos en cada paquete de red)
  syncSet(list, map, create, update) {
    const key = (o) => o.id ?? o;
    const alive = new Set(list.map(key));
    for (const [k, m] of map) if (!alive.has(k)) { this.scene.remove(m); map.delete(k); }
    for (const obj of list) {
      let m = map.get(key(obj));
      if (!m) { m = create(obj); m.traverse((o) => { o.castShadow = true; }); this.scene.add(m); map.set(key(obj), m); }
      update(m, obj);
    }
  }

  render() {
    const r = this.renderer, w = window.innerWidth, h = window.innerHeight, n = this.views.length;
    const vh = h / n;
    r.setScissorTest(n > 1);
    this.views.forEach((v, i) => {
      // la sombra sigue al kart de cada vista
      if (v.focus && this.sun) { this.sun.position.set(v.focus.x + 40, 80, v.focus.z + 25); this.sun.target.position.set(v.focus.x, 0, v.focus.z); this.sun.target.updateMatrixWorld(); }
      const y = h - vh * (i + 1);
      r.setViewport(0, y, w, vh); r.setScissor(0, y, w, vh);
      r.render(this.scene, v.camera);
    });
    r.setScissorTest(false);
  }
}

/** Mini vista del kart para la selección de personaje. */
export class KartPreview {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.4));
    const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 5, 4); this.scene.add(d);
    this.cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    this.cam.position.set(4.4, 3.0, 5.6); this.cam.lookAt(0, 1.0, 0);
    this.mesh = null; this.t = 0; this.key = ''; this.happy = 0;
  }
  set(build) {
    const key = JSON.stringify(build);
    if (key === this.key) return;
    this.key = key;
    if (this.mesh) this.scene.remove(this.mesh);
    this.mesh = makeKartMesh(build); this.scene.add(this.mesh);
    this.mesh.userData.face?.set('feliz'); this.happy = 1.2;
  }
  draw(dt) {
    const c = this.r.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.floor(w * this.r.getPixelRatio())) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.t += dt;
    if (this.mesh) {
      this.mesh.rotation.y = this.t * 0.8;
      const u = this.mesh.userData;
      this.happy -= dt; if (this.happy < 0 && this.happy > -dt * 2) u.face.set('normal');
      u.blinkT -= dt;
      if (u.blinkT < 0) { u.face.blink(true); if (u.blinkT < -0.12) { u.face.blink(false); u.blinkT = 2 + Math.random() * 3; } }
      for (const wh of u.wheels) wh.userData.spin.rotation.x += dt * 2;
    }
    this.r.render(this.scene, this.cam);
  }
}
