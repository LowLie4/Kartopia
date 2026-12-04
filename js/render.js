// Render 3D con Three.js: pista, decorado, karts, objetos, partículas y cámara.
import * as THREE from 'three';
import { DRIFT_LV1, DRIFT_LV2, DRIFT_LV3, TRICK_WINDOW } from './physics.js';
import { makeKartMesh } from './models.js';
import { SC_W, edgeOf, zoneOfSample, groundAt } from './track.js';
import { buildVertigo, makeDrone, updateDrone, runs, fixedGround, outerEdge } from './vertigo3d.js';
import { obstacleTime, obstacleState, PISTON_UP, PISTON_HALF } from './obstacles.js';
import { surfaceAt, surfaceMaterial, sideFree, bridgeChannels, inChannel, groundWithHoles, buildZones, ZoneFx } from './zones.js';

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
  mina: { sky: 0xf4c08a, fog: [0xeab27c, 130, 540], ground: 0xc07a42, shoulder: 0x9a5f33, wallA: '#6b4423', wallB: '#f0c04a',
    hemi: [0xfff0d8, 0x8a5030, 1.1], sun: [0xffd9a0, 2.3], outer: 0x8a4a22 },
  castillo: { sky: 0x1c1438, fog: [0x241a48, 110, 470], ground: 0x2a3326, shoulder: 0x4a4a55, wallA: '#8a8494', wallB: '#4b3f6b',
    hemi: [0xb8a8ff, 0x201830, 1.0], sun: [0xd0c8ff, 1.4], outer: 0x110d24 },
  espacio: { sky: 0x02030a, fog: [0x060a1c, 220, 760], ground: 0x2a2f3a, shoulder: 0x3a4150, wallA: '#e8eef5', wallB: '#ff9d1c',
    hemi: [0xcfe0ff, 0x101830, 1.0], sun: [0xffffff, 1.9], outer: 0x03040c, glowWalls: true },
  selva: { sky: 0x9fd9c0, fog: [0x86bfa2, 100, 470], ground: 0x3f7f35, shoulder: 0x6b5634, wallA: '#8a7a58', wallB: '#5e6b3a',
    hemi: [0xeaffda, 0x2a4020, 1.1], sun: [0xfff0c4, 2.1], outer: 0x2a8f86 },
  // Copa Vértigo
  rio: { sky: 0x9fd6e8, fog: [0x9ccfd8, 120, 520], ground: 0x4a8a3a, shoulder: 0x7a6440, wallA: '#7a5a3a', wallB: '#e8c070',
    hemi: [0xf0fff0, 0x2a4a30, 1.1], sun: [0xfff2cc, 2.2], outer: 0x2a8fc0, cliff: 0x8a7458, water: 0x2f9ad8 },
  pico: { sky: 0xa8c8e8, fog: [0xd0e2f2, 110, 500], ground: 0xeef4fb, shoulder: 0xc8d8e8, wallA: '#ffffff', wallB: '#3a86c8',
    hemi: [0xffffff, 0xa0b8d0, 1.2], sun: [0xfff4e4, 2.0], outer: 0xdce8f4, cliff: 0x8da2b8, water: 0x2a6aa8 },
  cielo: { sky: 0x7cc4ff, fog: [0xbfe2ff, 180, 700], ground: 0xf4f8ff, shoulder: 0x8ac46a, wallA: '#ffffff', wallB: '#ffb02e',
    hemi: [0xffffff, 0x9ac0e0, 1.25], sun: [0xfff6e0, 2.2], outer: 0xeaf4ff, cliff: 0x8a7a64, water: 0x48b8f0 },
  // Copa Derrape
  karting: { sky: 0x9fd0ff, fog: [0xb4dcff, 150, 600], ground: 0x4f9a3e, shoulder: 0x6aa84f, wallA: '#ffffff', wallB: '#e63946',
    hemi: [0xffffff, 0x5a8a40, 1.1], sun: [0xfff4dc, 2.2], outer: 0x3f8f36 },
  rally: { sky: 0xb8d4e0, fog: [0xa8c4b8, 100, 460], ground: 0x4f7a34, shoulder: 0x7a5a38, wallA: '#6b4a2a', wallB: '#d8c8a0',
    hemi: [0xf0fff0, 0x3a4a28, 1.1], sun: [0xffeccc, 2.0], outer: 0x3a6a3a },
  casco: { sky: 0xa8d8ff, fog: [0xc8e0f0, 140, 560], ground: 0x9a8f80, shoulder: 0x8a7f70, wallA: '#f2f2f2', wallB: '#c0392b',
    hemi: [0xffffff, 0x9a8a70, 1.15], sun: [0xfff0d0, 2.2], outer: 0x8a8f96 },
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
  TEX.hazard = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#ffcc00'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a';
    for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 8, h); g.lineTo(i + 8 + h, 0); g.lineTo(i + h, 0); g.fill(); }
  }, false);
  TEX.dirt = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#c9a777'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${60 + Math.random() * 40 | 0},30,${0.15 + Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, true);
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
const off = (p, d, y) => [p.x + p.nx * d, y + (p.y || 0), p.z + p.nz * d]; // y: altura sobre la pista (que puede subir y bajar)

/** Cinta a lo largo de una polilínea [[x,z],...] (camino de los atajos). */
function ribbon(pts, w, y0, mat, vScale = 6) {
  const pos = [], uv = [], idx = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const nx = -tz, nz = tx;
    if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const y = typeof y0 === 'function' ? y0(i, nx, nz) : y0; // número o función (alturas de un camino elevado)
    if (Array.isArray(y)) pos.push(pts[i][0] + nx * w / 2, y[0], pts[i][1] + nz * w / 2, pts[i][0] + nx * w / 2, y[1], pts[i][1] + nz * w / 2);
    else pos.push(pts[i][0] + nx * w / 2, y, pts[i][1] + nz * w / 2, pts[i][0] - nx * w / 2, y, pts[i][1] - nz * w / 2);
    uv.push(0, acc / vScale, 1, acc / vScale);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ---------- karts ----------
/** Libera la geometría y los materiales de un objeto que se quita de la escena (salvo los compartidos). */
function disposeMesh(root) {
  root.traverse((o) => {
    if (o.userData.shared) return;
    o.geometry?.dispose();
    if (Array.isArray(o.material)) o.material.forEach((mt) => mt.dispose()); else o.material?.dispose();
  });
}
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

// ---------- humo (mezcla normal, se desvanece con transparencia: puede ser oscuro) ----------
class Smoke {
  constructor(scene, max = 240) {
    this.max = max; this.next = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    const sprite = canvasTex(32, 32, (c, w, h) => {
      const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }, false);
    this.mat = new THREE.PointsMaterial({ size: 1.5, map: sprite, vertexColors: true, transparent: true, depthWrite: false });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
    scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, color, life) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    const c = new THREE.Color(color); this.col.set([c.r, c.g, c.b, 0.8], i * 4);
    this.life[i] = life; this.maxLife[i] = life;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.maxLife[i]);
      for (let a = 0; a < 3; a++) this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt;
      this.vel[i * 3] *= 0.97; this.vel[i * 3 + 2] *= 0.97; this.vel[i * 3 + 1] += 0.5 * dt; // sube despacio
      this.col[i * 4 + 3] = 0.75 * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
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
/**
 * Calidad gráfica elegida en Ajustes: 'auto' (empieza alta y baja sola si va lento), 'alta', 'media' o 'baja'.
 * Se lee al cargar la página porque el suavizado de bordes (antialias) solo se puede elegir al crear el lienzo.
 */
export function gfxSetting() {
  try { const m = JSON.parse(localStorage.getItem('kartopia.settings'))?.gfx; return ['auto', 'alta', 'media', 'baja'].includes(m) ? m : 'auto'; } catch { return 'auto'; }
}
const GFX_LEVEL = { alta: 0, media: 2, baja: 3 };

export class GameRenderer {
  constructor(canvas) {
    this.gfxMode = gfxSetting();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.gfxMode !== 'baja', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.views = [];
    this.setViews([0]);
    window.addEventListener('resize', () => this.resize());
    this.time = 0;
    // calidad automática: 0 = máxima … 3 = mínima. Se recuerda entre partidas.
    try { this.quality = Math.min(3, Math.max(0, +localStorage.getItem('kartopia.quality') || 0)); } catch { this.quality = 0; }
    if (this.gfxMode !== 'auto') this.quality = GFX_LEVEL[this.gfxMode];
    this.applyQuality();
  }
  /** Cambia la calidad desde Ajustes. 'auto' vuelve a empezar desde la máxima. */
  setGfxMode(mode) {
    this.gfxMode = mode;
    if (mode === 'auto') { this.quality = 0; try { localStorage.setItem('kartopia.quality', '0'); } catch {} }
    else this.quality = GFX_LEVEL[mode];
    this._perf = null;
    this.applyQuality();
  }
  /** Ajusta resolución interna y sombras al nivel de calidad actual. */
  applyQuality() {
    const q = this.quality, dpr = window.devicePixelRatio || 1;
    const pr = [Math.min(dpr, 2), Math.min(dpr, 1.25), 1, 0.8][q];
    if (this.renderer.getPixelRatio() !== pr) { this.renderer.setPixelRatio(pr); this.resize(); }
    if (this.sun) {
      const ms = q >= 2 ? 1024 : 2048;
      if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
      this.sun.castShadow = q < 3;
    }
  }
  /**
   * Vigila los fotogramas por segundo en carrera; si el equipo no llega (< 45 fps de media durante 4 s),
   * baja un nivel de calidad. Nunca sube a mitad de carrera para no ir dando saltos.
   */
  watchPerf(dt) {
    if (this.gfxMode !== 'auto') return; // calidad fija elegida a mano
    const w = this._perf || (this._perf = { t: 0, n: 0, warm: 0 });
    if (w.warm < 2) { w.warm += dt; return; } // los primeros segundos (compilar sombreadores) no cuentan
    if (dt > 0.25) { w.t = 0; w.n = 0; return; } // pestaña en segundo plano o tirón puntual
    w.t += dt; w.n++;
    if (w.t < 4) return;
    const fps = w.n / w.t; w.t = 0; w.n = 0;
    if (fps < 45 && this.quality < 3) {
      this.quality++; this.applyQuality();
      try { localStorage.setItem('kartopia.quality', String(this.quality)); } catch {}
      w.warm = 1; // tras el cambio, medio segundo de margen
    }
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
    // libera también las texturas propias de cada carrera (rótulos, clones con otra repetición…);
    // las compartidas de TEX se reutilizan en la siguiente pista
    const shared = new Set(Object.values(TEX)), seen = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        for (const v of Object.values(m)) if (v && v.isTexture && !shared.has(v) && !seen.has(v)) { seen.add(v); v.dispose(); }
        m.dispose();
      });
    });
    if (this.scene.background?.isTexture && !shared.has(this.scene.background)) this.scene.background.dispose();
    if (this.sun?.shadow?.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene = new THREE.Scene();
  }

  buildWorld(track, chars) {
    this.dispose();
    this._perf = null;
    const T = THEMES[track.def.theme];
    const tex = textures();
    const scene = this.scene;
    this.track = track; this.theme = T;
    scene.background = new THREE.Color(T.sky);
    scene.fog = new THREE.Fog(...T.fog);
    this.hemi = new THREE.HemisphereLight(...T.hemi); scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(...T.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
    sun.shadow.bias = -0.0008;
    scene.add(sun); scene.add(sun.target);
    this.sun = sun; this.applyQuality();

    const { samples, N } = track;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of samples) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    if (track.open) { minX = minZ = -track.outerR; maxX = maxZ = track.outerR; } // explanada: hasta el muro
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, sx = maxX - minX + 160, sz = maxZ - minZ + 160;
    this.bounds = { minX, maxX, minZ, maxZ };
    // cauces bajo los puentes (huecos en el suelo)
    this.chs = bridgeChannels(track, this.bounds);

    // suelo
    let groundMat = std(T.ground, { roughness: 1 });
    if (T.grid) {
      const gt = tex.grid.clone(); gt.needsUpdate = true; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; if (!this.chs.length) gt.repeat.set(sx / 12, sz / 12);
      groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: gt, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 0.8, roughness: 0.9 });
    }
    const ground = groundWithHoles(sx, sz, cx, cz, this.chs, groundMat);
    if (!this.chs.length) { ground.geometry = new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2); ground.position.set(cx, -0.02, cz); } else ground.position.y = -0.02;
    const abyss = !!track.def.abyss; // islas en el cielo: el suelo queda muy abajo (un mar de nubes)
    if (abyss) ground.position.y = -95;
    ground.receiveShadow = true; scene.add(ground);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
      track.def.theme === 'volcan' ? new THREE.MeshBasicMaterial({ color: T.outer }) : std(T.outer, { roughness: track.def.theme === 'playa' ? 0.2 : 1, metalness: 0.1 }));
    outer.position.set(cx, abyss ? -96 : -0.6, cz); scene.add(outer);
    this.outer = outer;

    // carretera, bordillos, arcén, muros
    const H = track.half, Wl = track.wall;
    const open = !!track.open;
    if (open) this.buildOpenFloor(track, tex);
    // carretera por tramos según el firme de cada zona (asfalto, madera, adoquín, hielo…)
    const roadMat = new THREE.MeshStandardMaterial({ map: tex.road, roughness: 0.9, side: THREE.DoubleSide });
    const surfMats = {};
    // (los huecos y las plataformas móviles de la Copa Vértigo no tienen carretera fija)
    const fixed = (k) => !track.special || fixedGround(track, k);
    for (let k0 = 0; k0 < (open ? 0 : N);) {
      if (!fixed(k0)) { k0++; continue; }
      const sf = surfaceAt(track, k0); let k1 = k0;
      while (k1 + 1 < N && surfaceAt(track, k1 + 1) === sf && fixed(k1 + 1)) k1++;
      const mat = sf ? (surfMats[sf] ||= surfaceMaterial(sf)) : roadMat;
      const road = strip(track, k0, k1 + 1 < N && !fixed(k1 + 1) ? k1 : k1 + 1, (p) => [off(p, p.hw, 0.02), off(p, -p.hw, 0.02)], sf ? 6 : 8, mat);
      road.receiveShadow = true; road.castShadow = false; scene.add(road);
      k0 = k1 + 1;
    }
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curb, roughness: 0.8, side: THREE.DoubleSide });
    const shMat = std(T.shoulder, { roughness: 1, side: THREE.DoubleSide });
    const solidRuns = track.special ? runs(N, (k) => fixedGround(track, k)) : [[0, N - 1]];
    for (const s of open ? [1] : [1, -1]) { // explanada: solo el borde de fuera
      for (const [r0, r1] of solidRuns) {
        const e1 = r1 === N - 1 && r0 === 0 ? N : r1;
        const c = strip(track, r0, e1, (p) => [off(p, s * p.hw, 0.05), off(p, s * (p.hw + 1.3), 0.05)], 3, curbMat); c.receiveShadow = true; scene.add(c);
        // sin muro (precipicio o agua) el arcén se acaba en el bordillo
        const sh = strip(track, r0, e1, (p) => [off(p, s * (p.hw + 1.3), 0.03), off(p, s * (track.special ? outerEdge(track, p, s) - 0.3 : p.wl), 0.03)], 4, shMat); sh.receiveShadow = true; scene.add(sh);
      }
      const wt = wallTex(T.wallA, T.wallB);
      const wm = T.glowWalls
        ? new THREE.MeshBasicMaterial({ map: wt, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ map: wt, roughness: 0.7, side: THREE.DoubleSide });
      // el muro tiene huecos donde empiezan y acaban los atajos
      const gap = (k) => track.zones[samples[k].zone]?.bridge || track.zones[samples[k].zone]?.noWall || (track.special && (!fixedGround(track, k) || edgeOf(track, samples[k], s) !== 'wall')) || track.shortcuts.some((sc) => {
        if (sc.side !== s) return false;
        const p = samples[k], q = track.shortcutAt(p.x + p.nx * s * (p.wl + 0.3), p.z + p.nz * s * (p.wl + 0.3));
        return q && q.idx === track.shortcuts.indexOf(sc) && q.d < (sc.w || SC_W) / 2 + 0.6;
      });
      let k0 = 0;
      for (let k = 0; k <= N; k++) {
        if (k < N && !gap(k)) continue;
        const end = k === N ? N : k - 1;
        if (end > k0) { const w = strip(track, k0, end, (p) => [off(p, s * (p.wl + 0.3), 0), off(p, s * (p.wl + 0.3), 1.1)], 4, wm); w.castShadow = true; scene.add(w); }
        k0 = k + 1;
      }
    }
    this.buildObstacles(track);
    // atajos secretos: camino de tierra escondido entre matorrales
    if (track.shortcuts.length) {
      const SCL = { // [camino, matorral, brillo del matorral]
        playa: [0xd8b98a, 0x4f9a3e, 0], mina: [0xe0b070, 0x7a8a3a, 0], castillo: [0x6a5a48, 0x26402a, 0], espacio: [0x5a6a84, 0x30d0ff, 0.8], volcan: [0x7a5a4a, 0x4a3a34, 0], ciudad: [0xb08a5a, 0x3f7f36, 0],
        neon: [0x6a48b0, 0x9a40ff, 0.7], navidad: [0xf2f6fb, 0xeef4ff, 0], selva: [0xa0784a, 0x2f7a2f, 0],
        karting: [0xb08a5a, 0x3f8f36, 0], rally: [0x8a6a44, 0x2f5a2a, 0], casco: [0xa39684, 0x4f7a3a, 0],
      }[track.def.theme] || [0xb08a5a, 0x3f8f3a, 0];
      const dirt = new THREE.MeshStandardMaterial({ map: tex.dirt, color: SCL[0], roughness: 1, side: THREE.DoubleSide });
      const bushM = std(SCL[1], { flatShading: true, emissive: SCL[2] ? SCL[1] : 0x000000, emissiveIntensity: SCL[2] });
      const bushG = new THREE.IcosahedronGeometry(1, 0);
      const rockM = std(T.cliff ?? 0x7a6a58, { side: THREE.DoubleSide, flatShading: true });
      for (const sc of track.shortcuts) {
        const W = sc.w || SC_W;
        const r = ribbon(sc.pts, W, (i) => sc.ys[i] + 0.04, sc.route ? roadMat : dirt); r.receiveShadow = true; scene.add(r);
        if (sc.route) {
          // camino alternativo: carretera de verdad, con bordillos y roca por debajo (o muro si no es un precipicio)
          for (const sd of [1, -1]) {
            const edge = (i, nx, nz) => [sc.pts[i][0] + nx * sd * W / 2, sc.pts[i][1] + nz * sd * W / 2];
            const pos = [], idx = [];
            sc.pts.forEach((_, i) => {
              const a = sc.pts[Math.max(0, i - 1)], b = sc.pts[Math.min(sc.pts.length - 1, i + 1)];
              let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
              const [x, z] = edge(i, -tz, tx), top = sc.ys[i] + (sc.edge === 'void' ? 0.04 : 1.1), bot = sc.edge === 'void' ? (track.def.abyss ? -90 : -0.05) : sc.ys[i];
              pos.push(x, top, z, x, bot, z);
              if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
            });
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
            scene.add(new THREE.Mesh(g, sc.edge === 'void' ? rockM : new THREE.MeshStandardMaterial({ map: wallTex(T.wallA, T.wallB), roughness: 0.7, side: THREE.DoubleSide })));
            if (sc.edge !== 'void' && sc.ys.some((y) => y > 0.3)) {
              // roca bajo el camino elevado
              const pos2 = [], idx2 = [];
              sc.pts.forEach((_, i) => {
                const a = sc.pts[Math.max(0, i - 1)], b = sc.pts[Math.min(sc.pts.length - 1, i + 1)];
                let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
                const [x, z] = edge(i, -tz, tx);
                pos2.push(x, sc.ys[i], z, x, track.def.abyss ? -90 : -0.05, z);
                if (i) { const k = i * 2; idx2.push(k - 2, k - 1, k, k - 1, k + 1, k); }
              });
              const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3)); g2.setIndex(idx2); g2.computeVertexNormals();
              scene.add(new THREE.Mesh(g2, rockM));
            }
          }
          continue;
        }
        // matorrales a los lados de la entrada y la salida (tapan el hueco a lo lejos)
        for (const [i, dir] of [[3, 1], [sc.pts.length - 4, -1]]) {
          const [ax, az] = sc.pts[i], [bx, bz] = sc.pts[i + dir];
          let tx = bx - ax, tz = bz - az; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
          for (const sd of [1, -1]) for (let j = 0; j < 3; j++) {
            const m = new THREE.Mesh(bushG, bushM);
            m.position.set(ax - tz * sd * (W / 2 + 0.8 + j * 0.9) + tx * j * 1.5, 0.7 + sc.ys[i], az + tx * sd * (W / 2 + 0.8 + j * 0.9) + tz * j * 1.5);
            m.scale.set(1.3, 1 + (j % 2) * 0.5, 1.3); m.castShadow = true; scene.add(m);
          }
        }
      }
    }
    // salida
    const arena = !!track.def.arena;
    const sl = strip(track, -1, 2, (p) => [off(p, p.hw, 0.06), off(p, -p.hw, 0.06)], 3, new THREE.MeshBasicMaterial({ map: tex.checker, side: THREE.DoubleSide }));
    if (!arena) scene.add(sl);
    if (open) sl.geometry.dispose();
    const p0 = samples[0];
    const gate = new THREE.Group();
    const postM = std(0xdddddd, { metalness: 0.5 });
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 8, 10), postM); m.position.set(s * (Wl + 0.8), 4, 0); m.castShadow = true; gate.add(m); }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(Wl * 2 + 2, 1.6, 0.4), [postM, postM, postM, postM,
      new THREE.MeshBasicMaterial({ map: bannerTex(arena ? '★ BATALLA ★' : '★ META ★') }), new THREE.MeshBasicMaterial({ map: bannerTex(arena ? '★ BATALLA ★' : '★ META ★') })]);
    ban.position.y = 7.6; gate.add(ban);
    gate.position.set(p0.x, p0.y || 0, p0.z);
    gate.rotation.y = p0.heading + Math.PI;
    if (!open) scene.add(gate);

    // placas de turbo
    this.padTex = tex.pad.clone(); this.padTex.needsUpdate = true;
    const padMat = new THREE.MeshBasicMaterial({ map: this.padTex, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    for (const b of track.boostPads) {
      const k0 = Math.round(b.s / track.step), k1 = k0 + Math.round(track.padLen / track.step);
      scene.add(strip(track, k0, k1, (p) => [off(p, b.w ? b.lat + b.w / 2 : p.hw - 1.5, 0.07), off(p, b.w ? b.lat - b.w / 2 : -(p.hw - 1.5), 0.07)], b.w ? b.w : 3.5, padMat));
    }
    // rampas
    const rampMat = new THREE.MeshStandardMaterial({ map: tex.ramp, roughness: 0.6, side: THREE.DoubleSide });
    const sideMat = std(0x1c3fa8, { side: THREE.DoubleSide });
    const trickMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    for (const r of track.ramps) {
      const k0 = Math.round(r.s / track.step), k1 = k0 + Math.round(track.rampLen / track.step);
      const hAt = (k) => track.rampHeight * Math.min(1, (k - k0) * track.step / track.rampLen);
      // rampa entera o solo en una parte del carril
      const hr = samples[k0 % N].hw;
      const L0 = r.w ? r.lat + r.w / 2 : hr - 1, L1 = r.w ? r.lat - r.w / 2 : -(hr - 1), Lc = (L0 + L1) / 2;
      const top = strip(track, k0, k1, (p, k) => [off(p, L0, hAt(k) + 0.05), off(p, L1, hAt(k) + 0.05)], 2, rampMat);
      top.castShadow = true; top.receiveShadow = true; scene.add(top);
      // zona de truco (final de la rampa): pulsar derrape aquí da turbo al aterrizar
      const kt = k0 + Math.round(track.rampLen * (1 - TRICK_WINDOW) / track.step);
      scene.add(strip(track, kt, k1, (p, k) => [off(p, L0 - 0.2, hAt(k) + 0.09), off(p, L1 + 0.2, hAt(k) + 0.09)], 1, trickMat));
      for (const s of [L0, L1]) scene.add(strip(track, k0, k1, (p, k) => [off(p, s, 0), off(p, s, hAt(k) + 0.05)], 2, sideMat));
      const pe = samples[k1 % N];
      const face = new THREE.Mesh(new THREE.PlaneGeometry(L0 - L1, track.rampHeight), sideMat);
      const fp = off(pe, Lc, track.rampHeight / 2);
      face.position.set(fp[0], fp[1], fp[2]); face.rotation.y = pe.heading; scene.add(face);
    }

    // cajas de objetos (cristales)
    this.crystalGeo = new THREE.OctahedronGeometry(0.9, 0);
    this.crystalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7a3cff, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.85 });
    this.crystals = []; this.crystalTops = new Map(); this.crystalMat2 = null;

    // monedas (una sola malla instanciada)
    const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20); coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc81e, emissive: 0x7a4a00, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3 });
    const nCoins = Math.max(1, (track.coins || []).length);
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, nCoins);
    this.coinMesh.castShadow = true; this.coinMesh.count = (track.coins || []).length;
    scene.add(this.coinMesh);
    // monedas soltadas en la caza de monedas, corona suelta y marcas de las reglas de la explanada
    this.coinGeo = coinGeo; this.coinMat = coinMat;
    this.dropMeshes = new Map(); this.crownObj = null;
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._sv = new THREE.Vector3(); this._e = new THREE.Euler();

    this.snow = null; this.bigStar = null; this.floaters = null; this.volcanoTop = null;
    this.buildScenery(track, T, cx, cz);
    // zonas: túneles, puentes, decorados, luz y clima por tramo
    this.zanim = buildZones({ scene, track, theme: T, strip, off, chs: this.chs, free: this._free });
    this.zfx = new ZoneFx(scene, track, T, this.hemi, this.sun);
    // Copa Vértigo: acantilados, agua, plataformas, géiseres, grietas y banderas
    this.vert = track.special ? buildVertigo({ scene, track, theme: T, strip, off, abyss, platMat: roadMat, curbMat }) : null;

    // karts / objetos / partículas
    this.kartMeshes = new Map();
    this.projMeshes = new Map();
    this.hazMeshes = new Map();
    this.effMeshes = new Map();
    this.particles = new Particles(scene);
    this.smoke = new Smoke(scene);
    this.chars = chars;
  }

  buildScenery(track, T, cx, cz) {
    const scene = this.scene, rng = rngSeed(track.def.name.length * 977 + 13);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const chs = this.chs || [];
    const free = (x, z, m) => { const n = track.nearest(x, z, -1); const q = track.shortcutAt(x, z); return n.dist > n.p.wl + m + (track.special ? 4 : 0) && !((q?.d ?? 99) < (q?.w || SC_W) / 2 + m + 2) && !inChannel(chs, x, z, m + 1) && !(track.def.abyss); };
    this._free = free;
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
    else if (theme === 'mina') this.sceneryMina(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'castillo') this.sceneryCastillo(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'espacio') this.sceneryEspacio(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'rio') this.scenerySelva(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'pico') this.sceneryPico(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'cielo') this.sceneryCielo(track, T, cx, cz, rng);
    else if (theme === 'karting') this.sceneryKarting(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'rally') this.sceneryRally(track, T, cx, cz, rng, pick, inst);
    else if (theme === 'casco') this.sceneryCasco(track, T, cx, cz, rng, pick, inst);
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
        if (!sideFree(track, k)) continue;
        const p = track.samples[k]; lamps.push([p.x + p.nx * s * (p.wl + 1.5), p.z + p.nz * s * (p.wl + 1.5)]);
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

  // ---------- obstáculos (Copa Trueno) ----------
  buildObstacles(track) {
    this.obs = []; this.obsT = null;
    const scene = this.scene;
    for (const o of track.obstacles || []) {
      const p = o.p, e = { o };
      if (o.type === 'roca') {
        const g = new THREE.Group(); g.rotation.y = p.heading;
        // en la nieve es una bola de nieve gigante (alud)
        const snow = track.def.obstacleSkin === 'nieve';
        const rock = new THREE.Mesh(snow ? new THREE.IcosahedronGeometry(2.3, 2) : new THREE.DodecahedronGeometry(2.3, 1), snow ? std(0xf4f8ff, { roughness: 0.9 }) : std(0x8a6242, { flatShading: true, roughness: 1 }));
        rock.castShadow = true; g.add(rock); e.rock = rock; e.g = g; scene.add(g);
      } else if (o.type === 'mazo') {
        // pórtico de piedra sobre la pista
        const W = p.wl + 0.8, stone = std(0x6c6878, { flatShading: true });
        for (const sg of [1, -1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12, 1.4), stone); post.position.set(p.x + p.nx * sg * W, 6, p.z + p.nz * sg * W); post.castShadow = true; scene.add(post); }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 1.4, 1.2, 1.4), stone);
        beam.position.set(p.x, 11.6, p.z); beam.rotation.y = p.heading; // el largo (eje X) queda de lado a lado de la pista scene.add(beam);
        e.arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), std(0x3a3a40, { metalness: 0.7 }));
        const ball = new THREE.Group();
        ball.add(new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), std(0x2a2a30, { metalness: 0.6, roughness: 0.4 })));
        const spikeG = new THREE.ConeGeometry(0.35, 1.1, 6); spikeG.translate(0, 2.1, 0);
        const spikeM = std(0xc8c8d0, { metalness: 0.8 });
        for (const [x, y, z] of [[0, 0, 0], [Math.PI, 0, 0], [Math.PI / 2, 0, 0], [-Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0, 0, -Math.PI / 2], [0.8, 0.8, 0], [-0.8, 0.8, 0], [2.3, 0.8, 0], [-2.3, 0.8, 0]]) {
          const sp = new THREE.Mesh(spikeG, spikeM); sp.rotation.set(x, y, z); ball.add(sp);
        }
        ball.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        e.ball = ball; scene.add(e.arm, ball);
      } else {
        const g = new THREE.Group(); g.rotation.y = p.heading;
        const S = PISTON_HALF * 2;
        const block = new THREE.Mesh(new THREE.BoxGeometry(S, 3, S), [std(0x8090a8, { metalness: 0.7, roughness: 0.35 }), std(0x8090a8, { metalness: 0.7, roughness: 0.35 }),
          std(0x8090a8, { metalness: 0.7 }), new THREE.MeshStandardMaterial({ map: textures().hazard, roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: textures().hazard, roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: textures().hazard, roughness: 0.6 })]);
        block.position.y = 1.5; block.castShadow = true;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 16, 10), std(0xb8c0cc, { metalness: 0.9, roughness: 0.2 }));
        shaft.position.y = 3 + 8;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffaa00 })); lamp.position.y = 3.2;
        g.add(block, shaft, lamp); e.g = g; e.lamp = lamp;
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
        sh.rotation.y = p.heading; sh.position.set(p.x + p.nx * o.lat, 0.07, p.z + p.nz * o.lat); e.shadow = sh;
        scene.add(g, sh);
        // soporte por encima
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 2.4), std(0x40485a, { metalness: 0.6 }));
        top.position.set(p.x + p.nx * o.lat, PISTON_UP + 17, p.z + p.nz * o.lat); scene.add(top);
      }
      this.obs.push(e);
    }
  }

  updateObstacles(race, dt) {
    if (!this.obs?.length) return;
    const target = obstacleTime(race);
    if (this.obsT == null || Math.abs(target - this.obsT) > 0.5) this.obsT = target;
    else this.obsT += dt + (target - this.obsT) * Math.min(1, dt * 3);
    const t = this.obsT, P = this.particles;
    for (const e of this.obs) {
      const st = obstacleState(e.o, t);
      if (e.o.type === 'roca') {
        const by = e.o.p.y || 0;
        e.g.position.set(st.x, st.y + by, st.z); e.rock.rotation.z = -st.roll;
        if (Math.random() < 0.3) P.emit(st.x, 0.3 + by, st.z, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, 0x9a6a3a, 0.6);
      } else if (e.o.type === 'mazo') {
        const p = e.o.p, px = p.x, pz = p.z, py = 11;
        e.ball.position.set(st.x, st.y, st.z); e.ball.rotation.y += dt * 2;
        const dx = st.x - px, dy = st.y - py, dz = st.z - pz, L = Math.hypot(dx, dy, dz);
        e.arm.position.set(px + dx / 2, py + dy / 2, pz + dz / 2); e.arm.scale.y = L;
        e.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L, dy / L, dz / L));
      } else {
        e.g.position.set(st.x, st.y, st.z);
        const danger = st.warning || st.y < PISTON_UP - 0.1;
        const blink = st.warning ? Math.sin(this.time * 30) > 0 : danger;
        e.shadow.material.color.setHex(blink ? 0xff2020 : 0x000000);
        e.shadow.material.opacity = blink ? 0.55 : 0.3;
        e.lamp.material.color.setHex(blink ? 0xff2020 : 0xffaa00);
        if (st.slam && !e.slammed) {
          e.slammed = true;
          for (let i = 0; i < 24; i++) P.emit(st.x + (Math.random() - 0.5) * 6, 0.3, st.z + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 10, 2 + Math.random() * 3, (Math.random() - 0.5) * 10, 0xc8d0e0, 0.6);
          for (const { id } of this.views || []) { const k = race.karts.find((x) => x.id === id); if (k && Math.hypot(k.x - st.x, k.z - st.z) < 25) this.addShake(id, 0.35); }
        }
        if (!st.slam) e.slammed = false;
      }
    }
  }

  sceneryMina(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // mesetas rojizas alrededor
    const mesas = pick(55, 14, 110);
    inst(new THREE.CylinderGeometry(1, 1.25, 1, 7).translate(0, 0.5, 0), std(0xb4683a, { flatShading: true, roughness: 1 }), mesas,
      (o, [x, z]) => { const r = 8 + rng() * 16; o.position.set(x, 0, z); o.scale.set(r, 14 + rng() * 30, r * (0.7 + rng() * 0.6)); o.rotation.y = rng() * 3; });
    // cactus
    const cac = pick(120, 3);
    inst(new THREE.CylinderGeometry(0.45, 0.5, 4, 7).translate(0, 2, 0), std(0x4f8a3a), cac, (o, [x, z]) => { o.position.set(x, 0, z); o.scale.setScalar(0.7 + rng() * 0.7); });
    const arms = []; cac.forEach(([x, z], i) => { if (i % 2) arms.push([x, z, 1]); if (i % 3) arms.push([x, z, -1]); });
    inst(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 6).translate(0, 0.8, 0), std(0x4f8a3a), arms, (o, [x, z, s]) => { o.position.set(x + s * 0.7, 1.8 + rng(), z); });
    // vagonetas con oro y pepitas brillantes
    const carts = pick(26, 5);
    inst(new THREE.BoxGeometry(2.4, 1.3, 1.6).translate(0, 1.1, 0), std(0x5a3a22), carts, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.y = rng() * 3; });
    inst(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0xb07a00, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3, flatShading: true }), carts,
      (o, [x, z]) => { o.position.set(x, 1.9, z); o.scale.set(1.1, 0.6, 0.8); });
    // vigas de madera a la entrada de los túneles, cruzando la pista
    const wood = std(0x7a5230, { roughness: 1 });
    for (let k = Math.round(60 / track.step); k < track.N - 40; k += Math.round(120 / track.step)) {
      if (!sideFree(track, k)) continue;
      const p = track.samples[k], W = p.wl + 0.7;
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9, 0.9), wood); m.position.set(p.x + p.nx * sg * W, 4.5, p.z + p.nz * sg * W); m.castShadow = true; scene.add(m); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 1, 0.9, 0.9), wood); b.position.set(p.x, 9, p.z); b.rotation.y = p.heading; b.castShadow = true; scene.add(b);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lamp.position.set(p.x, 8.2, p.z); scene.add(lamp);
    }
    const sunM = new THREE.Mesh(new THREE.SphereGeometry(34, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe0a0, fog: false }));
    sunM.position.set(cx - 500, 170, cz - 600); scene.add(sunM);
  }

  sceneryCastillo(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // castillo al fondo
    const { minX, maxX, minZ } = this.bounds;
    const kx = (minX + maxX) / 2, kz = minZ - 150;
    const stone = std(0x5c5670, { flatShading: true, roughness: 0.9 }), roof = std(0x3a2a6a, { flatShading: true });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(220, 34, 18), stone); wall.position.set(kx, 17, kz); scene.add(wall);
    for (let i = 0; i < 6; i++) {
      const x = kx - 110 + i * 44, h = 50 + (i % 2) * 24 + (i === 2 || i === 3 ? 30 : 0);
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(10, 11, h, 10), stone); tw.position.set(x, h / 2, kz - 4); scene.add(tw);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(13, 22, 10), roof); rf.position.set(x, h + 11, kz - 4); scene.add(rf);
      for (let j = 0; j < 3; j++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4), new THREE.MeshBasicMaterial({ color: 0xffd36a })); w.position.set(x + (j - 1) * 4, h * 0.55 + j * 4, kz + 7.1); scene.add(w); }
    }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf2f0ff, fog: false }));
    moon.position.set(cx + 350, 260, cz - 750); scene.add(moon);
    // árboles secos, lápidas y antorchas
    const trees = pick(110, 4);
    inst(new THREE.CylinderGeometry(0.25, 0.5, 7, 5).translate(0, 3.5, 0), std(0x2a2230), trees, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.set((rng() - 0.5) * 0.3, rng() * 3, (rng() - 0.5) * 0.3); o.scale.setScalar(0.8 + rng() * 0.6); });
    const br = []; trees.forEach(([x, z]) => { for (let i = 0; i < 3; i++) br.push([x, z, i]); });
    inst(new THREE.CylinderGeometry(0.08, 0.16, 3.2, 4).translate(0, 1.6, 0), std(0x2a2230), br, (o, [x, z, i]) => { o.position.set(x, 4 + i * 0.9, z); o.rotation.set(0.9, i * 2.1 + x, 0); });
    const graves = pick(70, 3);
    inst(new THREE.BoxGeometry(1.2, 1.8, 0.35).translate(0, 0.9, 0), std(0x8a8698), graves, (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.set(0, rng() * 3, (rng() - 0.5) * 0.3); });
    const torches = [];
    for (let k = 0; k < track.N; k += Math.round(34 / track.step)) for (const sg of [1, -1]) { if (!sideFree(track, k)) continue; const p = track.samples[k]; torches.push([p.x + p.nx * sg * (p.wl + 1.2), p.z + p.nz * sg * (p.wl + 1.2)]); }
    inst(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 5).translate(0, 1.7, 0), std(0x4a3420), torches, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.ConeGeometry(0.35, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xff9a2a }), torches, (o, [x, z]) => { o.position.set(x, 3.8, z); }).castShadow = false;
    this.fireflies = torches;
  }

  sceneryEspacio(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // estrellas por todas partes (también "abajo": estamos en una plataforma flotando)
    const sp = [];
    for (let i = 0; i < 1500; i++) { const a = rng() * Math.PI * 2, e = (rng() - 0.35) * Math.PI, r = 950; sp.push(cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));
    // planeta con anillo
    const planet = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 22), new THREE.MeshStandardMaterial({ color: 0x4a7ad8, emissive: 0x10204a, roughness: 0.8, fog: false }));
    planet.position.set(cx - 420, 140, cz - 700); scene.add(planet);
    const ring = new THREE.Mesh(new THREE.RingGeometry(190, 260, 64), new THREE.MeshBasicMaterial({ color: 0xd8c08a, side: THREE.DoubleSide, transparent: true, opacity: 0.6, fog: false }));
    ring.position.copy(planet.position); ring.rotation.set(1.2, 0.3, 0); scene.add(ring);
    // módulos de la estación, antenas y asteroides flotando
    const mods = pick(60, 8, 60);
    inst(new THREE.CylinderGeometry(4, 4, 12, 12).rotateZ(Math.PI / 2).translate(0, 4, 0), std(0xd8dee8, { metalness: 0.6, roughness: 0.4 }), mods,
      (o, [x, z]) => { o.position.set(x, 0, z); o.rotation.y = rng() * 3; o.scale.setScalar(0.7 + rng() * 0.8); });
    inst(new THREE.BoxGeometry(14, 0.3, 5), new THREE.MeshStandardMaterial({ color: 0x1a3a8a, emissive: 0x1030a0, emissiveIntensity: 0.6, metalness: 0.5 }), mods,
      (o, [x, z]) => { o.position.set(x, 4 + rng() * 2, z + 6); o.rotation.y = rng() * 3; }).castShadow = false;
    const ant = pick(40, 4);
    inst(new THREE.CylinderGeometry(0.1, 0.2, 12, 5).translate(0, 6, 0), std(0xcccccc, { metalness: 0.8 }), ant, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3040 }), ant, (o, [x, z]) => { o.position.set(x, 12.2, z); }).castShadow = false;
    const ast = []; for (let i = 0; i < 70; i++) { const a = rng() * Math.PI * 2, r = 300 + rng() * 350; ast.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    inst(new THREE.DodecahedronGeometry(6, 0), std(0x6a6058, { flatShading: true }), ast, (o, [x, z]) => { o.position.set(x, -20 + rng() * 120, z); o.rotation.set(rng() * 3, rng() * 3, rng() * 3); o.scale.set(0.5 + rng() * 2, 0.5 + rng() * 1.5, 0.5 + rng() * 2); });
    this.trackArches(track, 90, [0x30d0ff, 0xff9d1c], 0.3);
  }

  /** Arcos de luz sobre la pista cada `every` metros (marcan el ritmo y dan sensación de velocidad). */
  trackArches(track, every, colors, thick = 0.35) {
    const W = track.wall + 1.2;
    const geo = new THREE.TorusGeometry(W, thick, 8, 40, Math.PI);
    const mats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
    let i = 0;
    for (let k = Math.round(30 / track.step); k < track.N - 20; k += Math.round(every / track.step)) {
      if (!sideFree(track, k)) continue;
      const p = track.samples[k];
      const m = new THREE.Mesh(geo, mats[i++ % mats.length]);
      m.position.set(p.x, 0, p.z); m.rotation.y = p.heading; m.scale.set(p.wl / track.wall, 0.75, 1); // el arco cruza la pista de lado a lado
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
    for (let k = 0; k < track.N; k += Math.round(30 / track.step)) for (const sg of [1, -1]) { if (!sideFree(track, k)) continue; const p = track.samples[k]; canes.push([p.x + p.nx * sg * (p.wl + 2), p.z + p.nz * sg * (p.wl + 2)]); }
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
    for (let k = 0; k < track.N; k += Math.round(45 / track.step)) { if (!sideFree(track, k)) continue; const p = track.samples[k], sg = (k / 45) % 2 ? 1 : -1; cols.push([p.x + p.nx * sg * (p.wl + 3), p.z + p.nz * sg * (p.wl + 3)]); }
    inst(new THREE.CylinderGeometry(1, 1.2, 7, 10).translate(0, 3.5, 0), stoneM, cols, (o, [x, z]) => { o.position.set(x, 0, z); o.scale.y = 0.5 + rng() * 0.9; o.rotation.z = (rng() - 0.5) * 0.15; });
    // arcos de lianas sobre la pista
    this.trackArches(track, 90, [0x2e7d32, 0x558b2f], 0.5);
    // luciérnagas
    const ff = pick(160, 1, 30);
    const fm = inst(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: 0xeaff7a }), ff, (o, [x, z]) => { o.position.set(x, 1 + rng() * 4, z); });
    fm.castShadow = false;
  }

  /** Pico Glaciar: pinos nevados, rocas y montañas al fondo. */
  // ---------- Copa Derrape ----------
  /** Neumáticos apilados por fuera de las curvas cerradas (karting y rally). */
  tyreWalls(track, inst, every = 5, rows = 3) {
    const list = [];
    for (let k = 0; k < track.N; k += Math.max(1, Math.round(every / track.step))) {
      const p = track.samples[k];
      if (Math.abs(p.curv) < 0.7 || !sideFree(track, k)) continue;
      const sg = p.curv > 0 ? 1 : -1, x = p.x + p.nx * sg * (p.wl + 1.6), z = p.z + p.nz * sg * (p.wl + 1.6);
      for (let r = 0; r < rows; r++) list.push([x, z, r, k]);
    }
    const geo = new THREE.TorusGeometry(0.55, 0.27, 6, 10); geo.rotateX(Math.PI / 2);
    const m = inst(geo, std(0x1c1c1c, { roughness: 0.9 }), list, (o, [x, z, r, k], i, c) => {
      o.position.set(x, 0.28 + r * 0.5, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      c.set((k + r) % 4 === 0 ? 0xe63946 : (k + r) % 4 === 2 ? 0xffffff : 0x1c1c1c); c.__set = true;
    });
    m.instanceColor && (m.instanceColor.needsUpdate = true);
  }
  sceneryKarting(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    this.tyreWalls(track, inst, 4.5, 3);
    // gradas junto a las rectas
    const stands = [];
    for (let k = 0; k < track.N; k += Math.round(70 / track.step)) {
      const p = track.samples[k]; if (Math.abs(p.curv) > 0.25) continue;
      for (const sg of [1, -1]) {
        const d = p.wl + 9, x = p.x + p.nx * sg * d, z = p.z + p.nz * sg * d;
        if (this._free(x, z, 6)) { stands.push([x, z, Math.atan2(p.tx, p.tz) + (sg > 0 ? Math.PI : 0)]); break; }
      }
    }
    const standGeo = new THREE.BoxGeometry(14, 1, 2).translate(0, 0.5, 0);
    for (let r = 0; r < 4; r++) inst(standGeo, std(r % 2 ? 0x2f7bff : 0xd8dde4), stands, (o, [x, z, a]) => {
      o.position.set(x, r * 1, z); o.rotation.set(0, a, 0); o.translateZ(-r * 1.6);
    });
    const people = [];
    stands.forEach(([x, z, a]) => { for (let r = 0; r < 4; r++) for (let j = 0; j < 9; j++) if (rng() < 0.7) people.push([x, z, a, r, j]); });
    const pm = inst(new THREE.CapsuleGeometry(0.3, 0.5, 3, 6).translate(0, 1.4, 0), std(0xffffff), people, (o, [x, z, a, r, j], i, c) => {
      o.position.set(x, r * 1, z); o.rotation.set(0, a, 0); o.translateZ(-r * 1.6); o.translateX(-6 + j * 1.5);
      c.setHSL(rng(), 0.7, 0.55); c.__set = true;
    });
    pm.castShadow = false; pm.instanceColor && (pm.instanceColor.needsUpdate = true);
    // árboles redondos y vallas publicitarias sin marca
    const trees = pick(110, 8, 60);
    inst(new THREE.CylinderGeometry(0.3, 0.45, 4, 6).translate(0, 2, 0), std(0x6b4a2a), trees, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.IcosahedronGeometry(2.6, 0), std(0x3f8f3a, { flatShading: true }), trees, (o, [x, z]) => { o.position.set(x, 5, z); o.scale.setScalar(0.8 + rng() * 0.6); });
    // torre de control
    const [tx, tz] = pick(1, 20, 10)[0] || [cx, cz];
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 6).translate(0, 7, 0), std(0xeeeeee)); tower.position.set(tx, 0, tz); scene.add(tower);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(8, 3.5, 8).translate(0, 15.8, 0), std(0x2a3a50, { metalness: 0.5, roughness: 0.2 })); cab.position.set(tx, 0, tz); scene.add(cab);
  }
  sceneryRally(track, T, cx, cz, rng, pick, inst) {
    // bosque de pinos
    const pines = pick(320, 4, 70);
    inst(new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0), std(0x5a3d22), pines, (o, [x, z]) => { o.position.set(x, 0, z); });
    const cone = new THREE.ConeGeometry(2.6, 7, 7).translate(0, 6, 0), cone2 = new THREE.ConeGeometry(1.9, 5, 7).translate(0, 9, 0);
    const pine = std(0x2a5a2a, { flatShading: true }), pine2 = std(0x336a30, { flatShading: true });
    inst(cone, pine, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + (i % 5) * 0.12); o.rotation.y = i; });
    inst(cone2, pine2, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + (i % 5) * 0.12); o.rotation.y = i * 2; });
    // rocas y balas de paja en las curvas
    const rocks = pick(80, 3);
    inst(new THREE.DodecahedronGeometry(1.4, 0), std(0x7d7466, { flatShading: true, roughness: 1 }), rocks, (o, [x, z]) => { o.position.set(x, 0.4, z); o.scale.set(1 + rng(), 0.6 + rng() * 0.6, 1 + rng()); o.rotation.y = rng() * 6; });
    const bales = [];
    for (let k = 0; k < track.N; k += Math.max(1, Math.round(5 / track.step))) {
      const p = track.samples[k]; if (Math.abs(p.curv) < 0.7 || !sideFree(track, k)) continue;
      const sg = p.curv > 0 ? 1 : -1; bales.push([p.x + p.nx * sg * (p.wl + 1.8), p.z + p.nz * sg * (p.wl + 1.8), Math.atan2(p.tx, p.tz)]);
    }
    inst(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 10).rotateZ(Math.PI / 2).translate(0, 0.9, 0), std(0xd8b85a, { roughness: 1 }), bales, (o, [x, z, a]) => { o.position.set(x, 0, z); o.rotation.set(0, a, 0); });
    // cintas de público
    this.trackArches(track, 160, [0xffffff, 0xe63946], 0.35);
  }
  sceneryCasco(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    // casas de colores pegadas a la calle (de día: ventanas sin luz)
    const houses = [];
    for (let k = 0; k < track.N; k += Math.max(1, Math.round(11 / track.step))) for (const sg of [1, -1]) {
      const p = track.samples[k], d = p.wl + 7;
      const x = p.x + p.nx * sg * d, z = p.z + p.nz * sg * d;
      if (this._free(x, z, 5)) houses.push([x, z, Math.atan2(p.tx, p.tz)]);
    }
    houses.push(...pick(140, 8, 60).map(([x, z]) => [x, z, rng() * Math.PI]));
    const winTex = textures().windows;
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const PAL = [0xf2d7a6, 0xe8a87c, 0xf4e8d0, 0xd98c6a, 0xf0c27b, 0xc9d6c0, 0xe6b8a2];
    const hb = inst(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, map: winTex, roughness: 0.9 }), houses, (o, [x, z, a], i, c) => {
      o.position.set(x, 0, z); o.rotation.set(0, a, 0); o.scale.set(9, 9 + rng() * 9, 9);
      c.set(PAL[i % PAL.length]); c.__set = true;
    });
    hb.instanceColor && (hb.instanceColor.needsUpdate = true);
    // tejados de teja
    const roofG = new THREE.ConeGeometry(7, 3.5, 4).rotateY(Math.PI / 4).translate(0, 1.75, 0);
    inst(roofG, std(0xb5532e, { roughness: 0.9, flatShading: true }), houses, (o, [x, z, a], i) => {
      const m = new THREE.Matrix4(); hb.getMatrixAt(i, m); const h = new THREE.Vector3().setFromMatrixScale(m).y;
      o.position.set(x, h, z); o.rotation.set(0, a, 0); o.scale.set(0.95, 1, 0.95);
    });
    // campanario
    const [bx, bz] = pick(1, 16, 10)[0] || [cx, cz];
    const stoneM = new THREE.MeshStandardMaterial({ map: textures().stone, roughness: 0.95 });
    const tw = new THREE.Mesh(new THREE.BoxGeometry(7, 34, 7).translate(0, 17, 0), stoneM); tw.position.set(bx, 0, bz); tw.castShadow = true; scene.add(tw);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(5.5, 10, 4).rotateY(Math.PI / 4).translate(0, 39, 0), std(0x5a6a7a)); sp.position.set(bx, 0, bz); scene.add(sp);
    // farolas de hierro y macetas
    const lamps = [];
    for (let k = 0; k < track.N; k += Math.round(26 / track.step)) for (const sg of [1, -1]) {
      if (!sideFree(track, k)) continue;
      const p = track.samples[k]; lamps.push([p.x + p.nx * sg * (p.wl + 1.4), p.z + p.nz * sg * (p.wl + 1.4)]);
    }
    inst(new THREE.CylinderGeometry(0.1, 0.14, 4.5, 6).translate(0, 2.25, 0), std(0x22262c, { metalness: 0.6 }), lamps, (o, [x, z]) => { o.position.set(x, 0, z); });
    inst(new THREE.BoxGeometry(0.5, 0.7, 0.5), std(0xfff2c0, { emissive: 0xffe08a, emissiveIntensity: 0.4 }), lamps, (o, [x, z]) => { o.position.set(x, 4.8, z); }).castShadow = false;
    // banderines de fiesta sobre la calle
    this.trackArches(track, 120, [0xffd43b, 0xe63946], 0.3);
  }
  sceneryPico(track, T, cx, cz, rng, pick, inst) {
    const scene = this.scene;
    const pines = pick(240, 4);
    const pine = std(0x24583e, { flatShading: true }), snow = std(0xffffff, { roughness: 0.9 });
    inst(new THREE.CylinderGeometry(0.3, 0.4, 2, 6).translate(0, 1, 0), std(0x5a3c22), pines, (o, [x, z]) => { o.position.set(x, 0, z); });
    for (const [y, r, h] of [[2.2, 3, 4], [4.4, 2.3, 3.5], [6.3, 1.5, 3]]) {
      inst(new THREE.ConeGeometry(r, h, 8).translate(0, y + h / 2 - 0.5, 0), pine, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + ((i * 37) % 10) / 20); });
      inst(new THREE.ConeGeometry(r * 0.6, h * 0.35, 8).translate(0, y + h - 0.6, 0), snow, pines, (o, [x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.8 + ((i * 37) % 10) / 20); });
    }
    inst(new THREE.DodecahedronGeometry(1.8, 0), std(0x8da2b8, { flatShading: true }), pick(120, 3), (o, [x, z]) => { o.position.set(x, 0.5, z); o.rotation.set(rng() * 3, rng() * 3, 0); o.scale.set(0.6 + rng() * 1.6, 0.5 + rng(), 0.6 + rng() * 1.6); });
    // montañas nevadas alrededor
    const { minX, maxX, minZ, maxZ } = this.bounds, R = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 200;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + rng() * 0.2, h = 90 + rng() * 110, r = 70 + rng() * 60;
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), std(0x8a9cb4, { flatShading: true }));
      m.position.set(cx + Math.cos(a) * R, h / 2 - 2, cz + Math.sin(a) * R); scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7), snow);
      cap.position.set(m.position.x, h - h * 0.21 - 2, m.position.z); scene.add(cap);
    }
  }

  /** Islas del Cielo: mar de nubes abajo e islotes flotando a lo lejos. */
  sceneryCielo(track, T, cx, cz, rng) {
    const scene = this.scene, { minX, maxX, minZ, maxZ } = this.bounds;
    const cloudM = std(0xffffff, { roughness: 1, flatShading: true });
    const g = new THREE.IcosahedronGeometry(1, 1);
    const n = 260, cl = new THREE.InstancedMesh(g, cloudM, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(minX - 150 + rng() * (maxX - minX + 300), -40 - rng() * 30, minZ - 150 + rng() * (maxZ - minZ + 300));
      o.scale.set(10 + rng() * 22, 4 + rng() * 6, 10 + rng() * 22); o.rotation.y = rng() * 3; o.updateMatrix(); cl.setMatrixAt(i, o.matrix);
    }
    scene.add(cl);
    // islotes lejanos con hierba y un árbol
    const isl = std(0x8a7a64, { flatShading: true }), grass = std(0x6ab84a, { flatShading: true }), leaf = std(0x3f9a3a, { flatShading: true });
    const R = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 120;
    for (let i = 0; i < 18; i++) {
      const a = rng() * Math.PI * 2, d = R + rng() * 220, y = -10 + rng() * 60, r = 8 + rng() * 18;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.6, 7), isl); rock.rotation.x = Math.PI; rock.position.set(x, y - r * 0.8, z); scene.add(rock);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 1.5, 7), grass); top.position.set(x, y + 0.75, z); scene.add(top);
      if (rng() < 0.7) { const t = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.3, 0), leaf); t.position.set(x + r * 0.3, y + r * 0.4, z); scene.add(t); }
    }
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

  /** Fantasmas de la contrarreloj: karts translúcidos que repiten una vuelta grabada. */
  updateGhosts(race) {
    for (const g of race.ghosts || []) {
      if (!g.mesh) {
        const m = makeKartMesh(g.build);
        m.traverse((o) => {
          if (!o.material) return;
          o.material = (Array.isArray(o.material) ? o.material : [o.material]).map((mt) => {
            const c = mt.clone(); c.transparent = true; c.opacity = 0.38; c.depthWrite = false;
            if (c.emissive) { c.emissive.setHex(g.tint || 0x66ccff); c.emissiveIntensity = 0.35; }
            return c;
          });
          if (o.material.length === 1) o.material = o.material[0];
          o.castShadow = false;
        });
        m.add(makeLabel(g.label || '👻'));
        this.scene.add(m); g.mesh = m;
      }
      const f = g.frames, hz = g.hz || 10, n = f.length / 4;
      if (n < 2) { g.mesh.visible = false; continue; }
      const t = race.phase === 'countdown' ? 0 : race.raceTime * hz;
      const i0 = Math.min(n - 2, Math.floor(t)), a = Math.min(1, t - i0);
      const at = (i, c) => f[i * 4 + c];
      let dh = at(i0 + 1, 3) - at(i0, 3); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      g.mesh.position.set(at(i0, 0) + (at(i0 + 1, 0) - at(i0, 0)) * a, at(i0, 1) + (at(i0 + 1, 1) - at(i0, 1)) * a, at(i0, 2) + (at(i0 + 1, 2) - at(i0, 2)) * a);
      g.mesh.rotation.y = at(i0, 3) + dh * a;
      g.mesh.scale.setScalar(KART_SCALE);
      g.mesh.visible = t < n + hz * 2; // desaparece poco después de llegar
    }
  }

  update(race, dt) {
    this.time += dt;
    this.ensureKarts(race);
    this.updateObstacles(race, dt);
    this.updateGhosts(race);
    const P = this.particles;
    // cristales
    while (this.crystals.length < race.boxes.length) {
      const m = new THREE.Mesh(this.crystalGeo, this.crystalMat); m.castShadow = true; this.scene.add(m); this.crystals.push(m);
    }
    race.boxes.forEach((b, i) => {
      const m = this.crystals[i];
      m.visible = b.active;
      const bob = Math.sin(this.time * 2 + i) * 0.25;
      const by = b._y ??= groundAt(this.track, b.x, b.z, null); // altura del suelo (fija)
      m.position.set(b.x, (b.double ? 1.2 : 1.4) + bob + by, b.z);
      m.rotation.set(this.time * 0.7, this.time * 1.6 + i, 0);
      // caja doble: dorada y con otra encima
      if (b.double) {
        if (m.material !== this.crystalMat2) m.material = (this.crystalMat2 ??= this.crystalMat.clone());
        let top = this.crystalTops.get(i);
        if (!top) { top = new THREE.Mesh(this.crystalGeo, this.crystalMat2); top.castShadow = true; this.scene.add(top); this.crystalTops.set(i, top); }
        top.visible = b.active;
        top.position.set(b.x, 3.05 + bob + by, b.z);
        top.rotation.set(-this.time * 0.7, -this.time * 1.6 - i, 0);
      }
    });
    this.crystalMat.emissive.setHSL((this.time * 0.15) % 1, 0.9, 0.45);
    if (this.crystalMat2) this.crystalMat2.emissive.setHSL(0.12, 1, 0.42 + Math.sin(this.time * 4) * 0.08);
    if (this.coinMesh && race.coins) {
      this.coinMesh.count = Math.min(this.coinMesh.instanceMatrix.count, race.coins.length);
      race.coins.forEach((c, i) => {
        if (i >= this.coinMesh.count) return;
        this._e.set(0, this.time * 3 + i * 0.4, 0); this._q.setFromEuler(this._e);
        this._v.set(c.x, 1.0 + Math.sin(this.time * 3 + i) * 0.12 + (c._y ??= groundAt(this.track, c.x, c.z, null)), c.z);
        this._sv.setScalar(c.active ? 1 : 0.0001);
        this._m4.compose(this._v, this._q, this._sv); this.coinMesh.setMatrixAt(i, this._m4);
      });
      this.coinMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.padTex) this.padTex.offset.y = -this.time * 1.5;
    this.updateRuleObjects(race);
    if (this.vert) this.vert.update(race, dt, this.time, this.particles, this.views);

    for (const k of race.karts) {
      const m = this.kartMeshes.get(k.id);
      const u = m.userData;
      m.visible = !k.out; // eliminado (supervivencia / batalla)
      if (k.out) continue;
      m.position.set(k.x, k.y, k.z);
      m.rotation.y = k.heading;
      // cuestas: el kart se inclina con la pendiente (morro arriba al subir)
      const gy = this.track.special ? groundAt(this.track, k.x, k.z, u) : 0;
      if (this.track.special) {
        const p = this.track.samples[u._gh], slope = k.airborne || k.respawn > 0 ? 0 : (p.grade || 0) * Math.cos(k.heading - p.heading);
        u.pitch = (u.pitch || 0) + (-Math.atan(slope) - (u.pitch || 0)) * Math.min(1, dt * 8);
        m.rotation.order = 'YXZ'; m.rotation.x = u.pitch;
        // dron de rescate
        if (updateDrone(u, k, this.time) === 'make') { u.drone = makeDrone(); m.add(u.drone); updateDrone(u, k, this.time); }
      }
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
      // objetos nuevos: fantasma (translúcido), congelado (bloque de hielo) e imán (encima del kart)
      const gh = k.ghost > 0;
      if (gh !== !!u.ghostOn) {
        u.ghostOn = gh;
        u.vis.traverse((o) => {
          if (!o.isMesh) return;
          if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone(); o.userData.ownMat = true;
            for (const mt of Array.isArray(o.material) ? o.material : [o.material]) { mt.userData.op0 = mt.opacity; mt.userData.wasT = mt.transparent; } }
          for (const mt of Array.isArray(o.material) ? o.material : [o.material]) { mt.transparent = gh || !!mt.userData.wasT; mt.opacity = gh ? 0.3 : (mt.userData.op0 ?? 1); }
        });
      }
      if (gh) u.vis.position.y = Math.sin(this.time * 4 + k.id) * 0.15;
      else if (u.vis.position.y) u.vis.position.y = 0;
      if (k.frozen > 0 && !u.ice) {
        u.ice = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.8), new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2, emissive: 0x5fb0ff, emissiveIntensity: 0.25 }));
        u.ice.position.y = 1.1; m.add(u.ice);
      }
      if (u.ice) u.ice.visible = k.frozen > 0;
      if (k.magnet > 0 && !u.mag) {
        u.mag = new THREE.Group();
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.22, 8, 16, Math.PI), std(0xe63946));
        arc.rotation.z = Math.PI; u.mag.add(arc);
        for (const sx of [-0.6, 0.6]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.35, 0.44), std(0xdddddd, { metalness: 0.6 })); t.position.set(sx, 0.15, 0); u.mag.add(t); }
        u.mag.position.y = 3.4; m.add(u.mag);
      }
      if (u.mag) { u.mag.visible = k.magnet > 0; u.mag.rotation.y = this.time * 3; }
      // nube tormentosa encima del kart (parpadea cuando va a caer el rayo)
      if (k.cloud > 0 && !u.cloud) {
        u.cloud = new THREE.Group();
        const cm = new THREE.MeshStandardMaterial({ color: 0x4a4f63, roughness: 1, emissive: 0x20223a, emissiveIntensity: 0.4, flatShading: true });
        for (const [x, y, z, r] of [[0, 0, 0, 1.1], [0.9, -0.1, 0.2, 0.8], [-0.9, -0.05, -0.1, 0.85], [0.3, 0.45, -0.3, 0.75], [-0.3, 0.3, 0.5, 0.7]]) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cm); b.position.set(x, y, z); u.cloud.add(b);
        }
        u.cloud.userData.mat = cm;
        u.cloud.position.y = 4.4; m.add(u.cloud);
      }
      if (u.cloud) {
        u.cloud.visible = k.cloud > 0;
        if (k.cloud > 0) {
          u.cloud.rotation.y = this.time * 0.8;
          u.cloud.position.y = 4.4 + Math.sin(this.time * 3) * 0.15;
          const warn = k.cloud < 2 && Math.sin(this.time * (k.cloud < 1 ? 40 : 18)) > 0.3;
          u.cloud.userData.mat.emissive.setHex(warn ? 0xfff27a : 0x20223a);
          if (Math.random() < 0.7) P.emit(k.x + (Math.random() - 0.5) * 2.2, k.y + 3.6, k.z + (Math.random() - 0.5) * 2.2, 0, -12, 0, 0x9fd8ff, 0.25);
        }
      }
      this.updateRuleKart(k, m, u, P, race);
      // globos de la batalla
      if (race.mode === 'battle' && (race.rule || 'globos') === 'globos' && !u.balloons) {
        u.balloons = new THREE.Group();
        const col = [0xff4d6d, 0xffd23f, 0x38b6ff];
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Group();
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({ color: col[i], roughness: 0.25, metalness: 0.1, emissive: col[i], emissiveIntensity: 0.15 }));
          ball.scale.y = 1.2; ball.position.y = 0.9;
          const str = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2), std(0xffffff)); str.position.y = 0.1;
          // los tres hilos salen del mismo punto y los globos se abren en abanico hacia fuera (rotation.z > 0 inclina hacia −x)
          b.add(ball, str); b.position.set(0, 2.1, -1.5); b.rotation.z = -(i - 1) * 0.45; b.scale.setScalar(0.55);
          u.balloons.add(b);
        }
        m.add(u.balloons);
      }
      if (u.balloons) {
        u.balloons.visible = race.mode === 'battle' && (race.rule || 'globos') === 'globos';
        u.balloons.children.forEach((b, i) => {
          const on = i < (k.balloons || 0);
          if (b.visible && !on) for (let j = 0; j < 14; j++) P.emit(k.x, k.y + 2.4, k.z, (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8, 0xffffff, 0.4);
          b.visible = on;
          b.rotation.x = Math.sin(this.time * 3 + i) * 0.12 - Math.min(0.5, Math.abs(k.speed) * 0.012);
        });
      }
      u.blob.position.y = 0.03 - (k.y - gy);
      u.blob.scale.setScalar(Math.max(0.4, 1 - (k.y - gy) * 0.15) * sc);
      u.blob.visible = !(k.respawn > 0) && k.y - gy > -0.5;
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
      if (k.drift.dir && k.y - gy < 0.5) {
        const c = k.drift.charge >= DRIFT_LV3 ? 0xb64dff : k.drift.charge >= DRIFT_LV2 ? 0xff7a1a : k.drift.charge >= DRIFT_LV1 ? 0x38b6ff : 0xffffcc;
        for (const s of [1, -1]) if (Math.random() < 0.8) P.emit(backX + rx * s * 0.9 * sc, gy + 0.25, backZ + rz * s * 0.9 * sc,
          (Math.random() - 0.5) * 3 - fx * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 3 - fz * 2, c, 0.35);
      }
      if (k.star > 0) for (let i = 0; i < 3; i++) P.emit(k.x - fx * 1.5 + (Math.random() - 0.5) * 1.5, k.y + 0.4 + Math.random() * 1.5, k.z - fz * 1.5 + (Math.random() - 0.5) * 1.5,
        -fx * 4, 1 + Math.random() * 2, -fz * 4, new THREE.Color().setHSL(Math.random(), 1, 0.6).getHex(), 0.4);
      if (k.draft > 0.3 && Math.random() < 0.7) P.emit(k.x + rx * (Math.random() - 0.5) * 3 + fx * 2, k.y + 0.5 + Math.random() * 1.5, k.z + rz * (Math.random() - 0.5) * 3 + fz * 2,
        -fx * 14, 0, -fz * 14, 0xdff4ff, 0.25);
      // acelerando en la parrilla: humo por el tubo de escape (negro si has pisado demasiado pronto)
      if (k.rev) for (let i = 0; i < 2; i++) this.smoke.emit(k.x - fx * 1.6 + rx * (Math.random() - 0.5) * 1.2, k.y + 0.5, k.z - fz * 1.6 + rz * (Math.random() - 0.5) * 1.2,
        -fx * (1 + Math.random() * 1.5) + (Math.random() - 0.5) * 1.5, 0.6 + Math.random(), -fz * (1 + Math.random() * 1.5) + (Math.random() - 0.5) * 1.5, k.rev === 2 ? 0x1a1a22 : 0xd8d8e4, 1.2);
      if (k.ink > 0 && Math.random() < 0.3) P.emit(k.x, k.y + 1.6, k.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0x221a33, 0.5);
      if (k.boost > 0) for (let i = 0; i < 2; i++) P.emit(k.x - fx * 1.7 + rx * (Math.random() - 0.5) * 0.7, k.y + 0.6, k.z - fz * 1.7 + rz * (Math.random() - 0.5) * 0.7,
        -fx * 6 + (Math.random() - 0.5) * 2, Math.random() * 1.5, -fz * 6 + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? 0xff6a00 : 0xffd000, 0.3);
      if (k.offroad && Math.abs(k.speed) > 8 && Math.random() < 0.5) {
        const dc = this.track.def.theme === 'playa' ? 0x806a3a : this.track.def.theme === 'volcan' ? 0x5a2a1a : this.track.def.theme === 'mina' ? 0x9a5a30 : this.track.def.theme === 'espacio' ? 0x8090a0 : 0x2a4a2a;
        P.emit(backX, gy + 0.3, backZ, (Math.random() - 0.5) * 3, 1.5 + Math.random(), (Math.random() - 0.5) * 3, dc, 0.6);
      }
      if (k.magnet > 0 && Math.random() < 0.5) P.emit(k.x + fx * 3 + (Math.random() - 0.5) * 2, k.y + 1 + Math.random(), k.z + fz * 3 + (Math.random() - 0.5) * 2, -fx * 6, 0, -fz * 6, 0xff5a6a, 0.3);
      if (k.frozen > 0 && Math.random() < 0.4) P.emit(k.x + (Math.random() - 0.5) * 3, k.y + 2.4, k.z + (Math.random() - 0.5) * 3, 0, -1, 0, 0xe8f8ff, 0.6);
      if (k.spin > 0 && !(k.frozen > 0) && Math.random() < 0.6) P.emit(k.x, k.y + 1.8, k.z, (Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4, 0xffffff, 0.5);
      // agua: salpica al ir por agua poco profunda
      if (this.track.special && Math.abs(k.speed) > 6 && k.y - gy < 0.3 && Math.random() < 0.6) {
        const zn = zoneOfSample(this.track, this.track.samples[u._gh]);
        if (zn && (zn.water || (this.track.finalOn && zn.final?.water))) P.emit(backX + rx * (Math.random() - 0.5) * 2, gy + 0.3, backZ + rz * (Math.random() - 0.5) * 2, rx * (Math.random() - 0.5) * 6, 2 + Math.random() * 2, rz * (Math.random() - 0.5) * 6, 0xcfefff, 0.45);
      }
    }

    // proyectiles
    this.syncSet(race.projectiles, this.projMeshes, (p) => {
      if (p.type === 'misil') {
        const g = new THREE.Group();
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.4, 10).rotateX(Math.PI / 2), std(0xd62828));
        const n = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 10).rotateX(Math.PI / 2), std(0xffffff)); n.position.z = 1;
        g.add(b, n); return g;
      }
      if (p.type === 'hielo') {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x4fb4ff, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.3, flatShading: true }));
        return m;
      }
      if (p.type === 'platano') return this.bananaMesh();
      if (p.type === 'serpiente') return this.snakeMesh();
      if (p.type === 'charco') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.05, metalness: 0.6 }));
        m.scale.set(1, 0.45, 1); return m;
      }
      if (p.type === 'boomerang') {
        const g = new THREE.Group(), mat = std(0xff9f1c, { emissive: 0x7a3a00 });
        for (const a of [0.55, -0.55]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 1.5), mat); arm.position.set(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6); arm.rotation.y = a; g.add(arm); }
        g.scale.setScalar(1.4); return g;
      }
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), std(0x1a1a1a, { metalness: 0.4 })));
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4), std(0xcccccc)); f.position.y = 0.7; g.add(f);
      return g;
    }, (m, p) => {
      const g0 = groundAt(this.track, p.x, p.z, m.userData); // y de los proyectiles: sobre el suelo
      m.position.set(p.x, p.y + g0, p.z);
      if (p.type === 'misil') {
        m.rotation.y = p.heading;
        P.emit(p.x - Math.sin(p.heading) * 0.9, p.y + g0, p.z - Math.cos(p.heading) * 0.9, 0, 0.5, 0, 0xffaa33, 0.25);
      } else if (p.type === 'hielo') {
        m.rotation.x += 0.3; m.rotation.y += 0.2;
        if (Math.random() < 0.7) P.emit(p.x, p.y + g0, p.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0xdff6ff, 0.35);
      } else if (p.type === 'serpiente') {
        this.updateSnake(m, p, g0);
      } else if (p.type === 'charco' || p.type === 'platano') {
        m.rotation.y += 0.2;
      } else if (p.type === 'boomerang') {
        m.rotation.y = this.time * 22; m.position.y = 1.1 + g0;
        if (Math.random() < 0.5) P.emit(p.x, 1.1 + g0, p.z, 0, 0.5, 0, 0xffc46b, 0.25);
      } else {
        const blink = p.fuse - p.t < 0.6 ? Math.sin(this.time * 40) > 0 : Math.sin(this.time * 12) > 0;
        m.children[0].material.emissive?.setHex(blink ? 0xff2020 : 0x000000);
        m.scale.setScalar(1 + Math.max(0, (p.t - p.fuse + 0.5)) * 0.6);
      }
    });
    this.syncSet(race.hazards, this.hazMeshes, (h) => {
      if (h.type === 'platano') return this.bananaMesh();
      const m = new THREE.Mesh(new THREE.CircleGeometry(1.7, 18).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.05, metalness: 0.6 }));
      m.scale.set(1, 1, 0.75); return m;
    }, (m, h) => { m.position.set(h.x, 0.06 + (h._y ??= groundAt(this.track, h.x, h.z, null)), h.z); });
    for (const e of race.effects) if (e.type === 'ice' && !this._iceDone?.has(e.id)) {
      (this._iceDone ??= new Set()).add(e.id);
      for (let i = 0; i < 30; i++) P.emit(e.x, 1, e.z, (Math.random() - 0.5) * 12, Math.random() * 8, (Math.random() - 0.5) * 12, Math.random() < 0.5 ? 0xbfeaff : 0xffffff, 0.7);
    }
    for (const e of race.effects) if (e.type === 'zap' && !this._zapDone?.has(e.id)) {
      (this._zapDone ??= new Set()).add(e.id);
      // rayo: columna de luz que se apaga enseguida
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 30, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6a0, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
      bolt.position.set(e.x, 15, e.z); this.scene.add(bolt);
      let t = 0; const fade = () => { t += 0.05; bolt.material.opacity = 0.95 * (1 - t / 0.5); bolt.scale.x = bolt.scale.z = 1 + t * 2; if (t < 0.5) setTimeout(fade, 30); else { this.scene.remove(bolt); bolt.geometry.dispose(); bolt.material.dispose(); } };
      fade();
      for (let i = 0; i < 30; i++) P.emit(e.x, 1.5, e.z, (Math.random() - 0.5) * 14, Math.random() * 9, (Math.random() - 0.5) * 14, Math.random() < 0.5 ? 0xfff27a : 0xffffff, 0.6);
    }
    this.syncSet(race.effects.filter((e) => e.type === 'boom'), this.effMeshes, () =>
      new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, depthWrite: false })),
    (m, e) => {
      const f = e.t / e.life;
      const ey = (m.userData.gy ??= groundAt(this.track, e.x, e.z, null)) + 1;
      m.position.set(e.x, ey, e.z); m.scale.setScalar(0.5 + e.r * f); m.material.opacity = 1 - f;
      if (!m.userData.burst) { m.userData.burst = 1; for (let i = 0; i < 40; i++) P.emit(e.x, ey, e.z, (Math.random() - 0.5) * 18, Math.random() * 10, (Math.random() - 0.5) * 18, Math.random() < 0.5 ? 0xff4400 : 0xffcc00, 0.8); }
    });
    if (this.snow) {
      const a = this.snow.geometry.attributes.position, arr = a.array;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= dt * 4; arr[i] += Math.sin(this.time + i) * dt * 0.6; if (arr[i + 1] < 0) arr[i + 1] += 60; }
      a.needsUpdate = true;
    }
    if (this.bigStar) this.bigStar.rotation.y += dt;
    if (this.zfx) this.zfx.update(dt);
    if (this.zanim) {
      for (const t of this.zanim.lava) { t.offset.x += dt * 0.03; t.offset.y += dt * 0.05; }
      for (const b of this.zanim.bob) b.m.position.y = Math.sin(this.time * 1.6) * 0.18;
    }
    if (this.volcanoTop && Math.random() < 0.4) {
      const v = this.volcanoTop;
      P.emit(v.x + (Math.random() - 0.5) * 20, v.y, v.z + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 6, 10 + Math.random() * 8, (Math.random() - 0.5) * 6, 0xff5500, 3);
    }
    P.update(dt); this.smoke.update(dt);

    for (const v of this.views) this.updateView(v, race, dt);
    if (this.outer && this.track.def.theme === 'volcan') this.outer.material.color.setHSL(0.04, 1, 0.45 + Math.sin(this.time * 1.5) * 0.05);
  }

  /** Cámara de llegada: la vista que sigue a este kart da una vuelta a su alrededor con confeti. */
  finishCam(kartId) {
    for (const v of this.views) if (v.id === kartId) { v.fin = { id: kartId, t: 0, a0: null }; }
  }

  /** Repetición: { id: kart al que mirar, tv: [x, y, z] cámara fija junto a la meta, o null para seguirlo } o null. */
  setReplayCam(r) { this.replayCam = r; for (const v of this.views) { v.fin = null; v.camInit = false; } }

  updateView(v, race, dt) {
    const cam = v.camera;
    const RC = this.replayCam;
    const f = race.karts.find((k) => k.id === (RC ? RC.id : v.id)) || race.karts[0];
    if (RC?.tv) { // cámara de televisión: quieta junto a la línea, siguiendo al kart con zoom
      cam.position.set(RC.tv[0], RC.tv[1], RC.tv[2]);
      cam.lookAt(f.x, f.y + 1, f.z);
      cam.fov += (40 - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
      v.focus = f; return;
    }
    if (v.fin && v.fin.id === f.id && v.fin.t < 5.5) { this.orbitView(v, f, dt); return; }
    if (v.fin) { v.fin = null; v.camHeading = f.heading; }
    if (f.spin <= 0) v.camHeading += ((((f.heading - v.camHeading) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 7);
    const ch = v.camHeading;
    const dist = 7.2, hgt = 3.1;
    const fg = this.track?.special ? groundAt(this.track, f.x, f.z, v) : 0; // suelo bajo el kart (cuestas)
    const want = new THREE.Vector3(f.x - Math.sin(ch) * dist, fg + Math.max(-4, f.y - fg) * 0.7 + hgt, f.z - Math.cos(ch) * dist);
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

  orbitView(v, f, dt) {
    const cam = v.camera, F = v.fin, P = this.particles;
    F.t += dt;
    if (F.a0 == null) F.a0 = f.heading;
    const e = Math.min(1, F.t / 1.2), ease = e * e * (3 - 2 * e);
    // de detrás del kart a verlo de frente, y sigue girando despacio
    const ang = F.a0 + ease * Math.PI * 0.9 + Math.max(0, F.t - 1.2) * 0.35;
    const dist = 7.2 - ease * 1.6, hgt = 3.1 - ease * 1.2;
    const want = new THREE.Vector3(f.x - Math.sin(ang) * dist, f.y + hgt, f.z - Math.cos(ang) * dist);
    cam.position.lerp(want, 1 - Math.exp(-dt * 8));
    cam.lookAt(f.x, f.y + 1.1, f.z);
    cam.fov += (62 - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix();
    // confeti
    const n = F.t < 0.15 ? 18 : Math.random() < 0.8 ? 2 : 0;
    const cols = [0xff2f86, 0xffd23f, 0x38b6ff, 0x7cff6b, 0xffffff, 0xb64dff];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 4;
      P.emit(f.x + Math.cos(a) * r, f.y + 5 + Math.random() * 3, f.z + Math.sin(a) * r, (Math.random() - 0.5) * 4, -1 - Math.random() * 2, (Math.random() - 0.5) * 4, cols[(Math.random() * cols.length) | 0], 1.6);
    }
    v.focus = f;
  }

  resetCamera(race) {
    for (const v of this.views) {
      v.fin = null;
      const f = race.karts.find((k) => k.id === v.id) || race.karts[0];
      v.camHeading = f.heading; v.camInit = false; v.shake = 0;
    }
  }

  /** Piel de plátano: tres tiras amarillas abiertas en el suelo y el rabito. Geometría y materiales compartidos. */
  /** Serpiente: cabeza con ojos y lengua, y un cuerpo de bolas que sigue el rastro de la cabeza. */
  snakeMesh() {
    const B = this._snakeParts ??= {
      green: std(0x3fbf3f, { roughness: 0.5 }), band: std(0xffd23f, { roughness: 0.5 }), white: std(0xffffff), black: new THREE.MeshBasicMaterial({ color: 0x111111 }),
      red: new THREE.MeshBasicMaterial({ color: 0xff3050 }), ball: new THREE.SphereGeometry(0.5, 12, 8), eye: new THREE.SphereGeometry(0.16, 8, 6),
    };
    const g = new THREE.Group();
    const head = new THREE.Group();
    const skull = new THREE.Mesh(B.ball, B.green); skull.scale.set(1.25, 0.9, 1.5); head.add(skull);
    for (const sx of [-0.32, 0.32]) {
      const e = new THREE.Mesh(B.eye, B.white); e.position.set(sx, 0.32, 0.35); head.add(e);
      const pu = new THREE.Mesh(B.eye, B.black); pu.scale.setScalar(0.55); pu.position.set(sx, 0.36, 0.48); head.add(pu);
    }
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.6), B.red.clone()); tongue.position.set(0, -0.12, 0.95); head.add(tongue);
    g.add(head);
    const body = [];
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(B.ball, i % 3 === 1 ? B.band : B.green); b.scale.setScalar(1 - i * 0.07); b.castShadow = true; g.add(b); body.push(b); }
    skull.castShadow = true;
    g.traverse((o) => { if (o.isMesh) o.userData.shared = true; });
    tongue.userData.shared = false;
    g.userData.snake = { head, body, tongue, trail: [] };
    return g;
  }
  updateSnake(m, p, g0) {
    const S = m.userData.snake, tr = S.trail;
    m.rotation.set(0, 0, 0);
    S.head.rotation.y = p.heading;
    S.tongue.visible = Math.sin(this.time * 14) > 0;
    // rastro: guardamos posiciones cada ~0,5 m y colocamos el cuerpo a lo largo
    const last = tr[0];
    if (!last || Math.hypot(last[0] - p.x, last[1] - p.z) > 0.5) { tr.unshift([p.x, p.z, p.y + g0]); if (tr.length > 40) tr.pop(); }
    S.body.forEach((b, i) => {
      const q = tr[Math.min(tr.length - 1, (i + 1) * 2)] || [p.x, p.z, p.y + g0];
      b.position.set(q[0] - p.x, q[2] - (p.y + g0) + Math.sin(this.time * 10 - i) * 0.05, q[1] - p.z);
    });
    if (Math.random() < 0.3) this.particles.emit(p.x, p.y + g0, p.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0x9aff6a, 0.3);
  }

  bananaMesh() {
    const B = (this._banana ??= {
      peel: new THREE.SphereGeometry(0.38, 8, 6).scale(0.55, 0.22, 1.5).translate(0, 0, 0.45),
      stem: new THREE.CylinderGeometry(0.1, 0.16, 0.5, 6),
      yellow: std(0xffd23f, { emissive: 0x3a2c00 }), brown: std(0x5a3a1a),
    });
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const pe = new THREE.Mesh(B.peel, B.yellow); pe.rotation.set(-0.35, i * Math.PI * 2 / 3, 0, 'YXZ'); pe.position.y = 0.12; g.add(pe);
    }
    const st = new THREE.Mesh(B.stem, B.yellow); st.position.y = 0.35; g.add(st);
    const tip = new THREE.Mesh(B.stem, B.brown); tip.scale.setScalar(0.5); tip.position.y = 0.68; g.add(tip);
    g.traverse((o) => { o.userData.shared = true; });
    g.scale.setScalar(1.5);
    return g;
  }

  // Clave por id (estable aunque los objetos lleguen nuevos en cada paquete de red)
  /** Explanada: suelo redondo de arena compacta con círculos pintados y rocas para cubrirse. */
  buildOpenFloor(track, tex) {
    const scene = this.scene, R = track.half + track.radius; // borde de la pista (antes del bordillo)
    const ft = tex.dirt.clone(); ft.needsUpdate = true; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(R / 6, R / 6);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.2, 72).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: ft, color: track.def.floor ?? 0xe8c99a, roughness: track.def.theme === 'navidad' ? 0.35 : 1, metalness: track.def.theme === 'navidad' ? 0.15 : 0 }));
    floor.position.y = 0.02; floor.receiveShadow = true; scene.add(floor);
    const lineM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    for (const [r0, r1] of [[6, 6.6], [R * 0.48, R * 0.48 + 0.6], [R - 3, R - 2.4]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2), lineM);
      ring.position.y = 0.04; scene.add(ring);
    }
    const rockG = new THREE.DodecahedronGeometry(1, 0);
    // rocas (o bloques de hielo en el lago) del color de cada arena
    const [rc1, rc2] = track.def.rock || [0x8a7a68, 0x6f6355], ice = track.def.theme === 'navidad';
    const rockM = new THREE.MeshStandardMaterial({ color: rc1, roughness: ice ? 0.15 : 1, metalness: ice ? 0.1 : 0, flatShading: true, ...(ice ? { emissive: 0x4a90c0, emissiveIntensity: 0.25 } : {}) });
    const rockM2 = new THREE.MeshStandardMaterial({ color: rc2, roughness: ice ? 0.2 : 1, flatShading: true });
    track.solids.forEach((o, i) => {
      const g = new THREE.Group();
      const a = new THREE.Mesh(rockG, rockM); a.scale.set(o.r * 1.05, o.r * 1.1, o.r * 1.05); a.position.y = o.r * 0.55; a.rotation.y = i * 1.3;
      const b = new THREE.Mesh(rockG, rockM2); b.scale.set(o.r * 0.6, o.r * 0.7, o.r * 0.6); b.position.set(o.r * 0.55, o.r * 0.25, o.r * 0.4); b.rotation.set(i, i * 2, 0);
      for (const m of [a, b]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
      g.position.set(o.x, 0, o.z); scene.add(g);
    });
  }

  /** Corona (malla compartida por la del suelo y la del kart). */
  makeCrown() {
    const g = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc928, emissive: 0x8a5a00, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.25 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.7, 0.45, 16, 1, true), gold); band.material.side = THREE.DoubleSide; g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), gold);
      sp.position.set(Math.sin(a) * 0.68, 0.48, Math.cos(a) * 0.68); g.add(sp);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), std(i % 2 ? 0xff4d6d : 0x38b6ff, { emissive: i % 2 ? 0xff4d6d : 0x38b6ff, emissiveIntensity: 0.5 }));
      gem.position.set(Math.sin(a) * 0.74, 0.05, Math.cos(a) * 0.74); g.add(gem);
    }
    return g;
  }

  /** Corona suelta y monedas soltadas. */
  updateRuleObjects(race) {
    const c = race.crown;
    if (c && !this.crownObj) { this.crownObj = this.makeCrown(); this.crownObj.scale.setScalar(1.6); this.scene.add(this.crownObj); }
    if (this.crownObj) {
      const loose = !!c && c.holder < 0;
      this.crownObj.visible = loose;
      if (loose) {
        this.crownObj.position.set(c.x, 1.4 + Math.sin(this.time * 3) * 0.25, c.z); this.crownObj.rotation.y = this.time * 2;
        if (Math.random() < 0.5) this.particles.emit(c.x + (Math.random() - 0.5) * 2, 0.6, c.z + (Math.random() - 0.5) * 2, 0, 4, 0, 0xffe066, 0.5);
      }
    }
    if (race.drops) this.syncSet(race.drops, this.dropMeshes, () => { const m = new THREE.Mesh(this.coinGeo, this.coinMat); m.userData.shared = true; return m; }, (m, d) => {
      // parpadean al final para avisar de que van a desaparecer
      m.position.set(d.x, 1 + Math.sin(this.time * 4 + d.id) * 0.12, d.z); m.rotation.y = this.time * 4 + d.id;
      m.visible = (d.t || 0) < 3.3 || Math.sin(this.time * 20) > 0;
    });
  }

  /** Marcas de las reglas sobre cada kart: corona, bomba (parpadea más deprisa al final) e infección. */
  updateRuleKart(k, m, u, P, race) {
    if (k.crown && !u.crown) { u.crown = this.makeCrown(); u.crown.position.y = 3.1; m.add(u.crown); }
    if (u.crown) { u.crown.visible = !!k.crown; if (k.crown) u.crown.rotation.y = this.time * 1.5; }
    if (k.bomb > 0 && !u.bomb) {
      u.bomb = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshStandardMaterial({ color: 0x2a2d40, roughness: 0.35, metalness: 0.3, emissive: 0xff2020, emissiveIntensity: 0 }));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), std(0x8a8fa8, { metalness: 0.6 })); cap.position.y = 0.78;
      u.bomb.add(body, cap); u.bomb.userData.body = body; u.bomb.position.y = 3.4; m.add(u.bomb);
    }
    if (u.bomb) {
      u.bomb.visible = k.bomb > 0;
      if (k.bomb > 0) {
        const fast = k.bomb < 3 ? 22 : k.bomb < 6 ? 12 : 6, on = Math.sin(this.time * fast) > 0.2;
        u.bomb.userData.body.material.emissiveIntensity = on ? 0.9 : 0;
        u.bomb.scale.setScalar(1 + (on ? 0.08 : 0) + (k.bomb < 3 ? 0.1 : 0));
        if (Math.random() < 0.6) P.emit(k.x, k.y + 4.4, k.z, (Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3, Math.random() < 0.5 ? 0xffd23f : 0xff6a00, 0.3);
      }
    }
    // caza de monedas: las monedas que llevas, apiladas encima del kart (columnas de 10, hasta 30)
    if (race.rule === 'monedas') {
      if (!u.stack) {
        u.stack = new THREE.Group();
        this.stackGeo ||= new THREE.CylinderGeometry(0.42, 0.42, 0.13, 14);
        for (let i = 0; i < 30; i++) {
          const c = new THREE.Mesh(this.stackGeo, this.coinMat); c.userData.shared = true; c.castShadow = false;
          const col = Math.floor(i / 10), row = i % 10;
          const [ox, oz] = [[0, 0], [0.9, -0.35], [-0.9, -0.35]][col]; // 1.ª columna en medio; luego a los lados
          c.position.set(ox, row * 0.17, oz);
          c.rotation.y = (i * 0.7) % 1; c.visible = false; u.stack.add(c);
        }
        u.stack.position.y = 3; m.add(u.stack);
      }
      const n = Math.min(30, Math.floor(k.score || 0));
      if (n !== u.stackN) { u.stackN = n; u.stack.children.forEach((c, i) => { c.visible = i < n; }); }
      u.stack.position.y = 3 + Math.sin(this.time * 2 + k.id) * 0.06;
    }
    // infección: el kart se vuelve verde «zombi» (brillo que late), aura y anillo en el suelo y un virus flotando encima;
    // los sanos llevan un anillo azul claro para distinguirlos de un vistazo
    const infMode = race.rule === 'infeccion';
    if (infMode && !u.inf) u.inf = this.makeInfectionFx(m);
    if (u.inf) {
      const on = !!k.infected, f = u.inf;
      if (on !== f.on) { f.on = on; this.tintKart(u, on); }
      f.aura.visible = f.ring.visible = f.bug.visible = on;
      f.safe.visible = !on;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5 + k.id);
      if (on) {
        f.aura.material.opacity = 0.22 + pulse * 0.16; const as = 1 + pulse * 0.08; f.aura.scale.set(as, as * 0.75, as);
        f.ring.material.opacity = 0.55 + pulse * 0.35; f.ring.rotation.y = this.time * 1.5; f.ring.scale.setScalar(1 + pulse * 0.15);
        f.bug.position.y = 4 + Math.sin(this.time * 3 + k.id) * 0.25; f.bug.rotation.set(this.time * 1.3, this.time * 2, 0);
        for (const mt of f.mats) mt.emissiveIntensity = 0.35 + pulse * 0.35;
        if (Math.random() < 0.5) P.emit(k.x + (Math.random() - 0.5) * 2.4, k.y + 0.8 + Math.random(), k.z + (Math.random() - 0.5) * 2.4, 0, 2.5 + Math.random() * 2, 0, Math.random() < 0.6 ? 0x7cff4a : 0xd4ff7a, 0.6);
      } else f.safe.material.opacity = 0.35 + pulse * 0.15;
    }
  }

  /** Efectos de la infección colgados del kart (aura, anillo, virus y anillo de «sano»). */
  makeInfectionFx(m) {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const aura = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 14), new THREE.MeshBasicMaterial({ color: 0x3dff2a, opacity: 0.3, ...add }));
    aura.position.y = 1; aura.scale.y = 0.75;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5cff3a, opacity: 0.8, side: THREE.DoubleSide, ...add }));
    ring.position.y = 0.08;
    const safe = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, opacity: 0.4, side: THREE.DoubleSide, ...add }));
    safe.position.y = 0.07;
    // virus: bola verde con pinchos
    const bug = new THREE.Group();
    const vm = new THREE.MeshStandardMaterial({ color: 0x5ee03a, emissive: 0x2fbf1a, emissiveIntensity: 0.7, roughness: 0.4, flatShading: true });
    bug.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), vm));
    const tipG = new THREE.SphereGeometry(0.13, 8, 6), tipM = new THREE.MeshStandardMaterial({ color: 0xd4ff7a, emissive: 0x9aff3a, emissiveIntensity: 0.8 });
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.6], [-0.6, -0.6, 0.6], [0.6, -0.6, -0.6], [-0.6, 0.6, -0.6]]) {
      const l = Math.hypot(x, y, z), t = new THREE.Mesh(tipG, tipM); t.position.set(x / l * 0.7, y / l * 0.7, z / l * 0.7); bug.add(t);
    }
    for (const o of [aura, ring, safe, bug]) { o.visible = false; m.add(o); }
    return { aura, ring, safe, bug, mats: [], on: false };
  }

  /** Tiñe el kart y el piloto de verde (o devuelve sus colores). Clona los materiales la primera vez (son compartidos). */
  tintKart(u, on) {
    const green = new THREE.Color(0x4dff3a), mats = [];
    u.vis.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone(); o.userData.ownMat = true;
        for (const mt of Array.isArray(o.material) ? o.material : [o.material]) { mt.userData.op0 = mt.opacity; mt.userData.wasT = mt.transparent; } }
      for (const mt of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!mt.color || !mt.emissive) continue;
        if (!mt.userData.col0) { mt.userData.col0 = mt.color.clone(); mt.userData.em0 = mt.emissive.clone(); mt.userData.ei0 = mt.emissiveIntensity; }
        if (on) { mt.color.copy(mt.userData.col0).lerp(green, 0.6); mt.emissive.setHex(0x1fbf12); mats.push(mt); }
        else { mt.color.copy(mt.userData.col0); mt.emissive.copy(mt.userData.em0); mt.emissiveIntensity = mt.userData.ei0; }
      }
    });
    u.inf.mats = mats;
  }

  syncSet(list, map, create, update) {
    const key = (o) => o.id ?? o;
    const alive = new Set(list.map(key));
    for (const [k, m] of map) if (!alive.has(k)) { this.scene.remove(m); map.delete(k); disposeMesh(m); }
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
      if (this.zfx) this.zfx.apply(v);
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
    const low = gfxSetting() === 'baja';
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio, low ? 1 : 2));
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
