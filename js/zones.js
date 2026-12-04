// Zonas de los circuitos (parte visual): firmes, túneles, puentes, decorados, luz y clima por tramo.
// La lógica (ancho, firme, gravedad) está en track.js / physics.js; aquí solo se dibuja.
import * as THREE from 'three';

const mod = (a, m) => ((a % m) + m) % m;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

// ---------- texturas de los firmes ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const SURF_TEX = {};
function surfaceTex(kind) {
  if (SURF_TEX[kind]) return SURF_TEX[kind];
  const r = rnd(kind.length * 131 + 7);
  const draw = {
    adoquin: (g, w, h) => {
      g.fillStyle = '#8a7f72'; g.fillRect(0, 0, w, h);
      const cs = ['#a39684', '#968a78', '#b0a28e', '#8c8170', '#9d907c'];
      for (let y = 0; y < h; y += 16) for (let x = -((y / 16) % 2) * 8; x < w; x += 16) {
        g.fillStyle = cs[Math.floor(r() * cs.length)]; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, 13, 13, 4); g.fill();
      }
    },
    madera: (g, w, h) => {
      for (let y = 0; y < h; y += 16) {
        g.fillStyle = ['#a8764a', '#9a6a40', '#b07e50', '#946238'][Math.floor(r() * 4)]; g.fillRect(0, y, w, 16);
        g.fillStyle = '#5a3a20'; g.fillRect(0, y + 14, w, 2);
        g.fillStyle = '#00000022'; for (let i = 0; i < 6; i++) g.fillRect(r() * w, y + 3 + r() * 9, 20 + r() * 40, 1);
        g.fillStyle = '#3a2614'; g.fillRect(6, y + 6, 3, 3); g.fillRect(w - 9, y + 6, 3, 3);
      }
    },
    hielo: (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(1, '#8fcdf5'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = '#ffffff55'; for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 2, 2);
    },
    metal: (g, w, h) => {
      g.fillStyle = '#5d6570'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
        g.fillStyle = '#7a838f'; g.save(); g.translate(x + 8, y + 8); g.rotate(((x + y) / 16) % 2 ? 0.6 : -0.6); g.fillRect(-5, -1.5, 10, 3); g.restore();
      }
      g.fillStyle = '#ffcc00'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
      g.fillStyle = '#222'; for (let y = 0; y < h; y += 12) { g.fillRect(0, y, 6, 6); g.fillRect(w - 6, y + 6, 6, 6); }
    },
    piedra: (g, w, h) => {
      g.fillStyle = '#7d7466'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 24; x < w; x += 48) {
        g.fillStyle = ['#8f8574', '#857b6a', '#9a8f7c'][Math.floor(r() * 3)]; g.fillRect(x + 2, y + 2, 44, 28);
        g.fillStyle = '#6f8a3a66'; g.fillRect(x + r() * 40, y + 26, 8, 4);
      }
    },
    tierra: (g, w, h) => {
      g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
      const cs = ['#7a5a38', '#9a7850', '#6e5032', '#a8865c', '#836240'];
      for (let i = 0; i < 260; i++) { g.fillStyle = cs[Math.floor(r() * cs.length)]; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); }
      g.fillStyle = '#00000022'; for (let x = 0; x < 2; x++) g.fillRect(w * (0.28 + x * 0.36), 0, 10, h); // rodadas
    },
    neon: (g, w, h) => {
      g.fillStyle = '#120626'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff3fd8'; g.lineWidth = 3; g.strokeRect(2, -2, w - 4, h + 4);
      g.strokeStyle = '#25f4ff88'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    },
  }[kind];
  SURF_TEX[kind] = canvasTex(128, 128, draw);
  return SURF_TEX[kind];
}
export function surfaceMaterial(kind) {
  const map = surfaceTex(kind);
  const extra = {
    hielo: { roughness: 0.12, metalness: 0.25 },
    metal: { roughness: 0.45, metalness: 0.6 },
    madera: { roughness: 0.85 },
    tierra: { roughness: 1 },
    neon: { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.5 },
  }[kind] || { roughness: 0.9 };
  return new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, ...extra });
}
/** Firme del tramo k ('' = asfalto normal). */
export const surfaceAt = (track, k) => { const z = track.zones[track.samples[k].zone]; return (z && z.surface) || ''; };
export const zoneAtK = (track, k) => track.zones[track.samples[mod(k, track.N)].zone] || null;
/** ¿Se puede poner decorado periódico del tema junto al tramo k? (en túneles y puentes no) */
export const sideFree = (track, k) => {
  if (track.open) return false; /* explanada: no hay «lado de dentro» */
  const z = zoneAtK(track, k);
  // Copa Vértigo: nada junto a la pista donde está elevada o no tiene muro (flotaría en el aire)
  if (track.special && (track.samples[mod(k, track.N)].y > 0.3 || track.def.abyss || (z && (z.edge || z.gap || z.platform || z.water)))) return false;
  return !z || (!z.tunnel && !z.bridge && !z.ownSides);
};

// ---------- puentes: el suelo tiene un hueco (cauce) bajo el tramo ----------
/** Rectángulos de cauce bajo cada puente: {c:[x,z], t:[tx,tz], n:[nx,nz], hl, e1, e2, zone}. */
export function bridgeChannels(track, bounds) {
  const out = [];
  for (const z of track.zones) {
    if (!z.bridge) continue;
    const len = mod(z.s1 - z.s0, track.length);
    const mid = track.sampleAt(z.s0 + len / 2);
    const t = [mid.tx, mid.tz], n = [mid.nx, mid.nz], c = [mid.x, mid.z];
    const inZone = (s) => mod(s - z.s0, track.length) < len;
    const P = (a, b) => [c[0] + t[0] * a + n[0] * b, c[1] + t[1] * a + n[1] * b];
    // largo: hasta donde el propio tramo sigue dentro del rectángulo
    let hl = len / 2 - 4;
    const inside = (x, zz, h) => { const dx = x - c[0], dz = zz - c[1]; return Math.abs(dx * t[0] + dz * t[1]) < h; };
    for (let it = 0; it < 30; it++) {
      let bad = false;
      for (let s = -len; s < len * 2; s += track.step * 2) {
        const sv = z.s0 + s;
        if (inZone(sv)) continue;
        const p = track.sampleAt(sv), dx = p.x - c[0], dz = p.z - c[1];
        if (Math.abs(dx * n[0] + dz * n[1]) < 200 && inside(p.x, p.z, hl + p.wl + 2)) {
          // ¿cae dentro a lo ancho?  solo importa si está cerca del cauce
          const lat = dx * n[0] + dz * n[1];
          if (Math.abs(lat) < 60) { bad = true; break; }
        }
      }
      if (!bad) break;
      hl -= 3;
    }
    if (hl < 8) continue;
    // ancho a cada lado: se para antes de llegar a otro tramo de pista, a un atajo o al borde del suelo
    const ext = (sg) => {
      let d = mid.wl + 4;
      for (; d < 170; d += 3) {
        let stop = false;
        for (const a of [-hl, 0, hl]) {
          const [x, zz] = P(a, sg * (d + 4));
          const nn = track.nearest(x, zz, -1);
          if (!inZone(nn.s) && nn.dist < nn.p.wl + 10) stop = true;
          if (track.shortcutAt && (track.shortcutAt(x, zz)?.d ?? 99) < 9) stop = true;
          if (bounds && (x < bounds.minX - 70 || x > bounds.maxX + 70 || zz < bounds.minZ - 70 || zz > bounds.maxZ + 70)) stop = true;
        }
        if (stop) break;
      }
      return d;
    };
    out.push({ zone: z, c, t, n, hl, e1: ext(1), e2: ext(-1) });
  }
  return out;
}
export function inChannel(chs, x, z, m = 0) {
  return chs.some((ch) => {
    const dx = x - ch.c[0], dz = z - ch.c[1];
    const a = dx * ch.t[0] + dz * ch.t[1], b = dx * ch.n[0] + dz * ch.n[1];
    return Math.abs(a) < ch.hl + m && b < ch.e1 + m && b > -ch.e2 - m;
  });
}
const chCorners = (ch) => [[ch.hl, ch.e1], [-ch.hl, ch.e1], [-ch.hl, -ch.e2], [ch.hl, -ch.e2]]
  .map(([a, b]) => [ch.c[0] + ch.t[0] * a + ch.n[0] * b, ch.c[1] + ch.t[1] * a + ch.n[1] * b]);

/** Suelo con huecos para los cauces. */
export function groundWithHoles(sx, sz, cx, cz, chs, mat) {
  if (!chs.length) {
    const g = new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
    return new THREE.Mesh(g, mat);
  }
  // Shape en el plano XY con y = −z (al girar −90° en X vuelve a ser z)
  const sh = new THREE.Shape([[cx - sx / 2, -(cz - sz / 2)], [cx + sx / 2, -(cz - sz / 2)], [cx + sx / 2, -(cz + sz / 2)], [cx - sx / 2, -(cz + sz / 2)]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const ch of chs) {
    const pts = chCorners(ch).map(([x, z]) => new THREE.Vector2(x, -z));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    sh.holes.push(new THREE.Path(pts));
  }
  const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
  // UV en metros/12 (como la rejilla del tema neón)
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 12, pos.getZ(i) / 12);
  return new THREE.Mesh(g, mat);
}

// ---------- construcción de todas las zonas ----------
/**
 * kit = { scene, track, theme, strip, off, rng, free(x,z,m), chs }
 * Devuelve objetos animables { lava:[texturas], spin:[mallas] }.
 */
export function buildZones(kit) {
  const { scene, track } = kit;
  const anim = { lava: [], water: [], spin: [], bob: [] };
  for (const z of track.zones) {
    if (z.bridge) buildBridge(kit, z, anim);
    if (z.tunnel) buildTunnel(kit, z, anim);
    if (z.deco && DECO[z.deco]) DECO[z.deco](kit, z, anim);
  }
  void scene;
  return anim;
}

const zoneK = (track, z) => { const k0 = Math.round(z.s0 / track.step), len = Math.round(mod(z.s1 - z.s0, track.length) / track.step); return [k0, k0 + len]; };
/** Recorre el tramo de la zona cada `every` metros. */
function along(track, z, every, fn, margin = 0) {
  const [k0, k1] = zoneK(track, z), st = Math.max(1, Math.round(every / track.step)), mk = Math.round(margin / track.step);
  for (let k = k0 + mk; k <= k1 - mk; k += st) fn(track.samples[mod(k, track.N)], k, (k - k0) / Math.max(1, k1 - k0));
}
const at = (p, lat, y = 0) => new THREE.Vector3(p.x + p.nx * lat, y + (p.y || 0), p.z + p.nz * lat); // y sobre la pista
/** Malla instanciada a partir de una lista de matrices/colores. */
function instanced(scene, geo, mat, items, set, shadow = true) {
  if (!items.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); const col = set(o, it, i, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (col) m.setColorAt(i, c); });
  m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
}

// ---------- puente ----------
const RAIL = { madera: [0x8a5a30, 0x6a4020], metal: [0xb8c2cc, 0x6a7580], cuerda: [0x8a6a3a, 0x5a4020], piedra: [0x9a948a, 0x7a746a], neon: [0x25f4ff, 0xff3fd8] };
const LIQ = {
  agua: { color: 0x1e8fd0, y: -2.2, extra: { roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 } },
  foso: { color: 0x1c3a3a, y: -2.4, extra: { roughness: 0.1, metalness: 0.3 } },
  lava: { color: 0xff5a10, y: -2.6, basic: true },
  abismo: { color: 0x05040a, y: -40, basic: true },
};
function buildBridge(kit, z, anim) {
  const { scene, track, strip, off } = kit;
  const [k0, k1] = zoneK(track, z);
  const deckM = std(z.bridgeColor ?? 0x6b5a4a, { side: THREE.DoubleSide, roughness: 0.9 });
  const depth = z.bridge === 'abismo' ? 2.2 : 1.1;
  for (const sg of [1, -1]) scene.add(strip(track, k0, k1, (p) => [off(p, sg * (p.wl + 0.35), 0.06), off(p, sg * (p.wl + 0.35), -depth)], 4, deckM));
  scene.add(strip(track, k0, k1, (p) => [off(p, p.wl + 0.35, -depth), off(p, -(p.wl + 0.35), -depth)], 4, deckM));
  // barandillas
  const [cPost, cRail] = RAIL[z.rail || 'madera'];
  const postM = std(cPost, z.rail === 'metal' ? { metalness: 0.6, roughness: 0.35 } : {}), railM = std(cRail, { side: THREE.DoubleSide, ...(z.rail === 'neon' ? { emissive: cRail, emissiveIntensity: 1 } : {}) });
  const posts = [];
  along(track, z, 2.6, (p) => { for (const sg of [1, -1]) posts.push(at(p, sg * (p.wl + 0.3))); });
  const ph = z.rail === 'cuerda' ? 1.6 : 1.35;
  instanced(scene, new THREE.BoxGeometry(0.22, ph, 0.22).translate(0, ph / 2, 0), postM, posts, (o, v) => { o.position.copy(v); });
  for (const sg of [1, -1]) for (const [y0, y1] of z.rail === 'cuerda' ? [[1.4, 1.5], [0.75, 0.82]] : [[1.15, 1.35], [0.6, 0.72]]) {
    scene.add(strip(track, k0, k1, (p) => [off(p, sg * (p.wl + 0.3), y0), off(p, sg * (p.wl + 0.3), y1)], 4, railM));
  }
  // pilares
  const liq = LIQ[z.bridge] || LIQ.agua;
  const pil = [];
  along(track, z, 14, (p) => { for (const sg of [1, -1]) pil.push(at(p, sg * (p.hw - 1), 0)); }, 6);
  const pilH = (z.bridge === 'abismo' ? 40 : -liq.y + 0.6) - depth;
  instanced(scene, new THREE.CylinderGeometry(0.7, 0.9, pilH, 8).translate(0, -depth - pilH / 2, 0), std(z.rail === 'metal' ? 0x8a929c : 0x6a5038), pil, (o, v) => { o.position.copy(v); });
  // cauce: líquido y orillas
  const ch = kit.chs.find((c) => c.zone === z);
  if (!ch) return;
  const L = ch.hl * 2, W = ch.e1 + ch.e2, mid = (ch.e1 - ch.e2) / 2;
  let liqM;
  if (liq.basic) {
    if (z.bridge === 'lava') {
      const tex = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#ff4a08'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i++) { g.fillStyle = ['#ffb020', '#ff7a10', '#c22a00', '#ffd860'][i % 4]; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 16, 3 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
      });
      tex.repeat.set(L / 14, W / 14); anim.lava.push(tex);
      liqM = new THREE.MeshBasicMaterial({ map: tex });
    } else liqM = basic(liq.color);
  } else {
    liqM = std(liq.color, liq.extra);
    anim.water.push(liqM);
  }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(L + 6, W + 6).rotateX(-Math.PI / 2), liqM);
  plane.position.set(ch.c[0] + ch.n[0] * mid, liq.y, ch.c[1] + ch.n[1] * mid);
  plane.rotation.y = Math.atan2(-ch.t[1], ch.t[0]); // X local a lo largo de t
  plane.receiveShadow = true; scene.add(plane);
  // orillas (paredes del hueco)
  const bankM = std(z.bankColor ?? kit.theme.shoulder ?? 0x7a6a50, { side: THREE.DoubleSide, roughness: 1, flatShading: true });
  const C = chCorners(ch);
  const bankY = z.bridge === 'abismo' ? -40 : liq.y - 0.3;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [C[i], C[(i + 1) % 4]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, -bankY), bankM);
    wall.position.set((a[0] + b[0]) / 2, bankY / 2, (a[1] + b[1]) / 2);
    wall.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    scene.add(wall);
  }
  if (z.bridge === 'abismo') {
    // niebla oscura en el fondo y rocas de las paredes
    const rocks = [];
    for (let i = 0; i < 40; i++) {
      const a = (Math.random() * 2 - 1) * ch.hl, side = Math.random() < 0.5 ? ch.e1 : -ch.e2;
      rocks.push([ch.c[0] + ch.t[0] * a + ch.n[0] * side, -3 - Math.random() * 20, ch.c[1] + ch.t[1] * a + ch.n[1] * side]);
    }
    instanced(scene, new THREE.DodecahedronGeometry(2.4, 0), std(0x5a4030, { flatShading: true }), rocks, (o, [x, y, zz]) => { o.position.set(x, y, zz); o.rotation.set(x, y, zz); o.scale.set(1 + Math.random(), 1 + Math.random() * 2, 1 + Math.random()); }, false);
  }
}

// ---------- túnel ----------
const TUN = {
  roca: { shell: 0x4a5e70, flat: true, noise: 1.4, lamps: 0x7fe3ff, emis: 0x0c2233 },
  lava: { shell: 0x5a2a1e, flat: true, noise: 1.6, lamps: 0xff6a10, glow: 0xff5a10, emis: 0x3a0c02 },
  hormigon: { shell: 0xb8b4ac, flat: false, noise: 0, lamps: 0xffb347, tiles: true },
  neon: { shell: 0x14062a, flat: false, noise: 0, rings: [0xff2fd6, 0x25f4ff, 0xffe14a] },
  mina: { shell: 0x7a5636, flat: true, noise: 1.2, lamps: 0xffd27a, beams: true, emis: 0x1e1206 },
  cristal: { shell: 0x9fd8ff, glass: true, noise: 0, ribs: 0xcfd8e6 },
  templo: { shell: 0x8f8574, flat: true, noise: 0.25, lamps: 0xff9a2a, stone: true },
};
function buildTunnel(kit, z, anim) {
  const { scene, track } = kit;
  const S = TUN[z.tunnel] || TUN.roca;
  const [k0, k1] = zoneK(track, z);
  const H = z.tunnelH || 10, M = 16, r = rnd(k0 * 13 + 5);
  const pos = [], uv = [], idx = [];
  const rowN = k1 - k0 + 1;
  const noiseAt = (k, j) => S.noise ? (Math.sin(k * 0.37 + j * 1.7) + Math.sin(k * 0.13 + j * 2.9) * 0.7 + (r() - 0.5)) * S.noise : 0;
  for (let k = k0; k <= k1; k++) {
    const p = track.samples[mod(k, track.N)];
    for (let j = 0; j <= M; j++) {
      const th = (j / M) * Math.PI, R = p.wl + 0.8 + (j > 0 && j < M ? noiseAt(k, j) : 0);
      const x = Math.cos(th) * R, y = Math.pow(Math.sin(th), 0.75) * (H + (j > 0 && j < M ? noiseAt(k, j + 7) * 0.6 : 0));
      pos.push(p.x + p.nx * x, y, p.z + p.nz * x);
      uv.push(j / M * 4, (k * track.step) / 6);
    }
  }
  for (let i = 0; i < rowN - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + M + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  let mat;
  if (S.glass) mat = new THREE.MeshStandardMaterial({ color: S.shell, emissive: 0x1a5a8a, emissiveIntensity: 0.6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.5, side: THREE.DoubleSide, depthWrite: false });
  else if (S.tiles) mat = new THREE.MeshStandardMaterial({ color: S.shell, map: tileTex(), roughness: 0.7, side: THREE.DoubleSide });
  else if (S.stone) mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: surfaceTex('piedra'), roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
  else mat = std(S.shell, { flatShading: !!S.flat, side: THREE.DoubleSide, roughness: 1, ...(z.tunnel === 'neon' ? { emissive: 0x1a0638, emissiveIntensity: 1 } : S.emis ? { emissive: S.emis, emissiveIntensity: 1 } : {}) });
  const shell = new THREE.Mesh(g, mat); shell.receiveShadow = !S.glass; scene.add(shell);
  // bocas del túnel (marco más grueso)
  const portalM = S.glass ? std(S.ribs, { metalness: 0.7, roughness: 0.3 }) : std(z.portalColor ?? (S.stone ? 0x9a8f7c : S.tiles ? 0x8a8680 : 0x2a2620), { flatShading: true, roughness: 1 });
  for (const kk of [k0, k1]) scene.add(arch(track, kk, H, 2.2, 1.6, portalM));
  // luces en el techo
  if (S.lamps) {
    const lamps = [];
    along(track, z, z.tunnel === 'hormigon' ? 5 : 9, (p) => { for (const sg of z.tunnel === 'hormigon' ? [0.45, -0.45] : [0]) lamps.push([at(p, sg * p.wl, H * (sg ? 0.88 : 0.97) - 0.35), p.heading]); });
    instanced(scene, new THREE.BoxGeometry(z.tunnel === 'hormigon' ? 0.5 : 0.6, 0.25, z.tunnel === 'hormigon' ? 2.6 : 0.6), basic(S.lamps), lamps, (o, [v, h]) => { o.position.copy(v); o.rotation.y = h; }, false);
  }
  if (S.glow) { // grietas de lava a ras de suelo
    const gm = basic(S.glow, { side: THREE.DoubleSide });
    for (const sg of [1, -1]) scene.add(kit.strip(track, k0, k1, (p) => [kit.off(p, sg * (p.wl + 0.7), 1.3 + Math.sin(p.s * 0.21) * 0.5), kit.off(p, sg * (p.wl + 0.6), 1.7 + Math.sin(p.s * 0.21) * 0.5)], 4, gm));
  }
  if (S.rings) { // anillos de neón
    const items = [];
    along(track, z, 7, (p, k) => items.push([p, k]));
    items.forEach(([p], i) => { const m = arch(track, mod(Math.round(p.s / track.step), track.N), H - 0.2, 0.35, 0.35, basic(S.rings[i % S.rings.length])); scene.add(m); });
  }
  if (S.ribs) { const rm = basic(0x7fe3ff); along(track, z, 8, (p) => scene.add(arch(track, Math.round(p.s / track.step), H, 0.3, 0.5, rm))); }
  if (S.beams) { // marcos de madera de mina
    const wood = std(0x7a5230);
    along(track, z, 10, (p) => {
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, H * 0.82, 0.7), wood); m.position.copy(at(p, sg * (p.wl + 0.2), H * 0.41)); scene.add(m); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(p.wl * 2 + 1.2, 0.7, 0.7), wood); b.position.copy(at(p, 0, H * 0.82)); b.rotation.y = p.heading; scene.add(b);
    }, 4);
  }
}
/** Arco que sigue el perfil del túnel en el tramo k (grosor `th`, largo `len`). */
function arch(track, k, H, th, len, mat) {
  const p = track.samples[mod(k, track.N)], M = 16, R = p.wl + 0.8;
  const shape = new THREE.Shape();
  const outer = [], inner = [];
  for (let j = 0; j <= M; j++) {
    const a = (j / M) * Math.PI;
    outer.push([Math.cos(a) * (R + th), Math.pow(Math.sin(a), 0.75) * (H + th)]);
    inner.push([Math.cos(a) * (R - 0.05), Math.pow(Math.sin(a), 0.75) * (H - 0.05)]);
  }
  shape.moveTo(outer[0][0], outer[0][1]); for (const [x, y] of outer) shape.lineTo(x, y);
  for (const [x, y] of inner.reverse()) shape.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -len / 2);
  const m = new THREE.Mesh(g, mat);
  // con rotation.y = heading el eje X local apunta a −n (el arco es simétrico) y el Z local a la tangente
  m.position.set(p.x, 0, p.z); m.rotation.y = p.heading;
  m.castShadow = false; return m;
}
let TILE = null;
function tileTex() {
  return TILE || (TILE = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a8a49c'; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }));
}

// ---------- decorados de zona ----------
const sides = (track, z, every, dist, fn, margin = 4) => along(track, z, every, (p, k, f) => { for (const sg of [1, -1]) fn(p, sg, at(p, sg * (p.wl + dist)), k, f); }, margin);
const DECO = {
  // pueblo costero: casas de colores con toldos y banderines cruzando la calle
  pueblo(kit, z) {
    const { scene, track, free } = kit;
    const houses = [], awn = [], flagsPos = [];
    const wallC = [0xfff1d6, 0xffd6a5, 0xcde7ff, 0xffc9de, 0xd8f5c8, 0xfff8b0], awnC = [0xff4d6d, 0x2f7bff, 0xffb703, 0x2a9d8f];
    sides(track, z, 11, 6.5, (p, sg, v, k) => {
      if (!free(v.x, v.z, 3)) return;
      const w = 8 + ((k * 7) % 3), h = 6 + ((k * 13) % 4) * 1.6;
      houses.push({ v, p, sg, h: p.heading, w, hh: h, c: wallC[(k + (sg > 0 ? 0 : 3)) % wallC.length] });
      awn.push({ v: at(p, sg * (p.wl + 2.4), 3), h: p.heading, sg, w: w * 0.8, c: awnC[(k + (sg > 0 ? 1 : 2)) % awnC.length] });
    });
    instanced(scene, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), std(0xffffff), houses, (o, it, i, c) => { o.position.copy(it.v); o.rotation.y = it.h; o.scale.set(9, it.hh, it.w); c.set(it.c); return true; });
    instanced(scene, new THREE.ConeGeometry(0.75, 0.6, 4).rotateY(Math.PI / 4).translate(0, 0.3, 0), std(0xc8553d, { flatShading: true }), houses, (o, it) => { o.position.set(it.v.x, it.hh, it.v.z); o.rotation.y = it.h; o.scale.set(9 * 1.05, 4, it.w * 1.05); });
    // ventanas (cuadraditos oscuros) en la fachada hacia la pista
    const wins = [];
    houses.forEach((it) => { for (let f = 0; f < Math.floor(it.hh / 3); f++) for (const a of [-0.25, 0.25]) wins.push({ it, f, a }); });
    instanced(scene, new THREE.BoxGeometry(0.2, 1.2, 1), basic(0x30405a), wins, (o, { it, f, a }) => {
      // fachada que mira a la pista: 4,55 m hacia la pista desde el centro de la casa
      const { p } = it, d = -it.sg * 4.55;
      o.position.set(it.v.x + p.nx * d + p.tx * a * it.w, 2.4 + f * 3, it.v.z + p.nz * d + p.tz * a * it.w); o.rotation.y = it.h;
    }, false);
    instanced(scene, new THREE.BoxGeometry(1, 0.12, 1), std(0xffffff), awn, (o, it, i, c) => { o.position.copy(it.v); o.rotation.set(0, it.h, 0); o.rotateZ(it.sg * 0.35); o.scale.set(2.8, 1, it.w); c.set(it.c); return true; }, false);
    // banderines
    along(track, z, 13, (p, k) => flagsPos.push([p, k]), 6);
    const fp = [], fc = [];
    const cols = [[1, 0.3, 0.4], [0.2, 0.55, 1], [1, 0.8, 0.1], [0.2, 0.75, 0.4], [1, 1, 1]];
    for (const [p, k] of flagsPos) {
      const W = p.wl + 6, n = 16;
      for (let i = 0; i < n; i++) {
        const l0 = -W + (2 * W * i) / n, l1 = l0 + (2 * W) / n, sag = (u) => 7.2 - Math.sin(Math.PI * (u + W) / (2 * W)) * 1.6;
        const a = at(p, l0, sag(l0)), b = at(p, l1, sag(l1)), m = at(p, (l0 + l1) / 2, sag((l0 + l1) / 2) - 1.1);
        fp.push(a.x, a.y, a.z, b.x, b.y, b.z, m.x, m.y, m.z);
        const c = cols[(i + k) % cols.length]; for (let j = 0; j < 3; j++) fc.push(...c);
      }
    }
    if (fp.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
      scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    }
  },
  // muelle: barcas y boyas en el agua, farolillos
  muelle(kit, z, anim) {
    const { scene, track } = kit;
    const ch = kit.chs.find((c) => c.zone === z); if (!ch) return;
    const r = rnd(77), boats = [], buoys = [];
    for (let i = 0; i < 9; i++) {
      const a = (r() * 2 - 1) * (ch.hl - 4), side = r() < 0.5 ? 1 : -1, d = side * (track.sampleAt(z.s0).wl + 8 + r() * Math.max(4, (side > 0 ? ch.e1 : ch.e2) - 14));
      boats.push({ x: ch.c[0] + ch.t[0] * a + ch.n[0] * d, z: ch.c[1] + ch.t[1] * a + ch.n[1] * d, h: r() * 6, c: [0xff4d6d, 0xffffff, 0x2f7bff, 0xffb703][i % 4] });
    }
    for (let i = 0; i < 12; i++) {
      const a = (r() * 2 - 1) * ch.hl, side = r() < 0.5 ? 1 : -1, d = side * (track.sampleAt(z.s0).wl + 4 + r() * 20);
      buoys.push({ x: ch.c[0] + ch.t[0] * a + ch.n[0] * d, z: ch.c[1] + ch.t[1] * a + ch.n[1] * d });
    }
    const y = LIQ.agua.y;
    const hull = instanced(scene, new THREE.BoxGeometry(2.2, 1, 5).translate(0, 0.3, 0), std(0xffffff), boats, (o, b, i, c) => { o.position.set(b.x, y, b.z); o.rotation.y = b.h; c.set(b.c); return true; });
    const sail = instanced(scene, new THREE.ConeGeometry(1.6, 5, 3).translate(0, 3.6, 0), std(0xfffaf0, { flatShading: true }), boats.filter((b, i) => i % 2 === 0), (o, b) => { o.position.set(b.x, y, b.z); o.rotation.y = b.h; o.scale.set(0.25, 1, 1); });
    const by = instanced(scene, new THREE.SphereGeometry(0.6, 10, 8), std(0xff5a1a), buoys, (o, b) => { o.position.set(b.x, y + 0.2, b.z); });
    anim.bob.push(...[hull, sail, by].filter(Boolean).map((m) => ({ m, y0: 0 })));
    // farolillos en la barandilla
    const lamps = [];
    sides(track, z, 12, 0.3, (p, sg, v) => lamps.push(v));
    instanced(scene, new THREE.CylinderGeometry(0.08, 0.08, 3.2, 5).translate(0, 1.6, 0), std(0x333333), lamps, (o, v) => { o.position.copy(v); });
    instanced(scene, new THREE.SphereGeometry(0.35, 8, 6), basic(0xffe9a0), lamps, (o, v) => { o.position.set(v.x, 3.3, v.z); }, false);
  },
  // cueva marina: estalactitas y cristales brillantes
  cueva(kit, z) {
    const { scene, track } = kit;
    const stal = [], crys = [];
    const r = rnd(31);
    along(track, z, 3, (p) => {
      for (const sg of [1, -1]) {
        if (r() < 0.6) stal.push({ v: at(p, sg * (p.wl * (0.3 + r() * 0.55)), 0), s: 0.6 + r() * 1.4 });
        if (r() < 0.25) crys.push({ v: at(p, sg * (p.wl + 0.2), 0), s: 0.5 + r() * 0.9, c: [0x7fe3ff, 0x9a7dff, 0x5affc8][Math.floor(r() * 3)] });
      }
    }, 3);
    const H = z.tunnelH || 10;
    instanced(scene, new THREE.ConeGeometry(0.6, 3, 6).rotateX(Math.PI), std(0x4a5a6a, { flatShading: true }), stal, (o, it) => {
      const lat = Math.hypot(it.v.x - track.nearest(it.v.x, it.v.z, -1).p.x, it.v.z - track.nearest(it.v.x, it.v.z, -1).p.z), R = track.nearest(it.v.x, it.v.z, -1).p.wl + 0.8;
      const yTop = Math.pow(Math.max(0, 1 - (lat / R) ** 2), 0.375) * H; // altura del techo encima
      o.position.set(it.v.x, Math.max(6.2, yTop - 1.5 * it.s), it.v.z); o.scale.set(it.s, it.s, it.s);
    }, false);
    instanced(scene, new THREE.OctahedronGeometry(1, 0).scale(0.6, 1.6, 0.6), std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.2 }), crys, (o, it, i, c) => {
      o.position.set(it.v.x, 0.8 * it.s, it.v.z); o.rotation.set((i % 3) * 0.3 - 0.3, i, (i % 2) * 0.4 - 0.2); o.scale.setScalar(it.s); c.set(it.c); return true;
    }, false);
  },
  // río de lava: rocas humeantes y luces rojas
  rioLava(kit, z) {
    const { scene, track } = kit;
    const lamps = [];
    sides(track, z, 10, 0.3, (p, sg, v) => lamps.push(v));
    instanced(scene, new THREE.BoxGeometry(0.4, 2.6, 0.4).translate(0, 1.3, 0), std(0x2a2a30, { metalness: 0.6 }), lamps, (o, v) => { o.position.copy(v); });
    instanced(scene, new THREE.SphereGeometry(0.3, 8, 6), basic(0xff3a10), lamps, (o, v) => { o.position.set(v.x, 2.7, v.z); }, false);
  },
  // ladera de ceniza: árboles quemados y rocas
  ceniza(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(91), trees = [], rocks = [];
    sides(track, z, 6, 3, (p, sg, v) => {
      const d = 3 + r() * 30, w = at(p, sg * (p.wl + d));
      if (!free(w.x, w.z, 2)) return;
      (r() < 0.55 ? trees : rocks).push({ v: w, s: 0.7 + r() * 0.9, h: r() * 6 });
    });
    const trunk = new THREE.CylinderGeometry(0.15, 0.35, 6, 5).translate(0, 3, 0);
    instanced(scene, trunk, std(0x1a1414, { flatShading: true }), trees, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); o.rotation.set((t.h % 1) * 0.3 - 0.15, t.h, 0); });
    instanced(scene, new THREE.CylinderGeometry(0.06, 0.12, 2.6, 4).translate(0, 1.3, 0).rotateZ(0.9).translate(0, 3.6, 0), std(0x1a1414), trees, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); o.rotation.y = t.h; });
    instanced(scene, new THREE.DodecahedronGeometry(1.4, 0), std(0x3a3030, { flatShading: true }), rocks, (o, t) => { o.position.set(t.v.x, 0.3, t.v.z); o.scale.set(t.s * 1.5, t.s, t.s * 1.3); o.rotation.y = t.h; });
    // brasas en el suelo
    instanced(scene, new THREE.CircleGeometry(1.2, 10).rotateX(-Math.PI / 2), basic(0xff4a10), rocks.filter((_, i) => i % 2), (o, t) => { o.position.set(t.v.x + 1.5, 0.04, t.v.z); o.scale.setScalar(t.s); }, false);
  },
  // túnel de ciudad: señales azules a la entrada
  tunelCiudad(kit, z) {
    const { scene, track } = kit;
    const [k0, k1] = zoneK(track, z);
    for (const k of [k0 - Math.round(12 / track.step), k1 + Math.round(12 / track.step)]) {
      const p = track.samples[mod(k, track.N)];
      const post = std(0x9aa4b0, { metalness: 0.6 });
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8, 6), post); m.position.copy(at(p, sg * (p.wl + 0.6), 4)); scene.add(m); }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(p.wl * 1.2, 2, 0.2), new THREE.MeshBasicMaterial({ map: signTex('⬆  CENTRO  ⬆') }));
      sign.position.copy(at(p, 0, 8)); sign.rotation.y = p.heading + Math.PI; scene.add(sign);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(p.wl * 2 + 1.2, 0.3, 0.3), post); bar.position.copy(at(p, 0, 7.4)); bar.rotation.y = p.heading; scene.add(bar);
    }
  },
  // puerto al atardecer: contenedores, grúas y torres de puente con tirantes
  puerto(kit, z) {
    const { scene, track, free } = kit;
    const ch = kit.chs.find((c) => c.zone === z);
    const r = rnd(55);
    // torres del puente
    const tw = std(0xd94f30, { metalness: 0.4, roughness: 0.5 });
    const cableM = new THREE.LineBasicMaterial({ color: 0xffe0c0 });
    for (const f of [0.22, 0.78]) {
      const p = track.sampleAt(z.s0 + mod(z.s1 - z.s0, track.length) * f);
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 1.2).translate(0, 13, 0), tw); m.position.copy(at(p, sg * (p.wl + 1.2))); m.castShadow = true; scene.add(m); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(p.wl * 2 + 3.6, 1.4, 1.4), tw); top.position.copy(at(p, 0, 22)); top.rotation.y = p.heading; scene.add(top);
      const top2 = top.clone(); top2.position.y = 14; scene.add(top2);
      // tirantes hacia el tablero
      const pts = [];
      for (const sg of [1, -1]) for (let i = 1; i <= 6; i++) for (const dir of [1, -1]) {
        const q = track.sampleAt(p.s + dir * i * 5.5), a = at(p, sg * (p.wl + 1.2), 25), b = at(q, sg * (q.wl + 0.3), 1.3);
        pts.push(a, b);
      }
      scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), cableM));
    }
    // contenedores y grúas en el muelle (fuera del agua)
    const conts = [], cranes = [];
    const base = ch ? ch : null;
    for (let i = 0; i < 70; i++) {
      const sv = z.s0 - 60 + r() * (mod(z.s1 - z.s0, track.length) + 120), p = track.sampleAt(sv), sg = r() < 0.5 ? 1 : -1;
      const v = at(p, sg * (p.wl + 8 + r() * 40));
      if (!free(v.x, v.z, 4) || (base && inChannel([base], v.x, v.z, 4))) continue;
      if (i % 9 === 0) cranes.push({ v, h: p.heading }); else conts.push({ v, h: p.heading + (r() < 0.3 ? Math.PI / 2 : 0), y: (i % 3) * 2.6, c: [0xd94f30, 0x2f7bff, 0xffb703, 0x2a9d8f, 0x8a8a8a][i % 5] });
    }
    instanced(scene, new THREE.BoxGeometry(2.4, 2.6, 6).translate(0, 1.3, 0), std(0xffffff, { roughness: 0.6 }), conts, (o, it, i, c) => { o.position.set(it.v.x, it.y, it.v.z); o.rotation.y = it.h; c.set(it.c); return true; });
    instanced(scene, new THREE.BoxGeometry(1, 24, 1).translate(0, 12, 0), std(0xffb703, { metalness: 0.4 }), cranes, (o, it) => { o.position.copy(it.v); });
    instanced(scene, new THREE.BoxGeometry(1, 1, 18).translate(0, 24, 4), std(0xffb703, { metalness: 0.4 }), cranes, (o, it) => { o.position.copy(it.v); o.rotation.y = it.h + Math.PI / 2; });
  },
  // parque: árboles, bancos, farolas y una fuente
  parque(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(17), trees = [], lamps = [], benches = [], hedges = [];
    sides(track, z, 5, 3, (p, sg, v, k) => {
      for (let j = 0; j < 2; j++) { const w = at(p, sg * (p.wl + 4 + r() * 26)); if (free(w.x, w.z, 3)) trees.push({ v: w, s: 0.8 + r() * 0.6 }); }
      if (k % 3 === 0) lamps.push(at(p, sg * (p.wl + 1.2)));
      if (k % 4 === 1) benches.push({ v: at(p, sg * (p.wl + 2.6)), h: p.heading });
      hedges.push({ v: at(p, sg * (p.wl + 1.0)), h: p.heading });
    });
    instanced(scene, new THREE.CylinderGeometry(0.3, 0.4, 3, 6).translate(0, 1.5, 0), std(0x6a4a2a), trees, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); });
    instanced(scene, new THREE.IcosahedronGeometry(2.6, 1).translate(0, 4.6, 0), std(0x2f8a3a, { flatShading: true }), trees, (o, t, i, c) => { o.position.copy(t.v); o.scale.setScalar(t.s); c.setHSL(0.27 + (i % 5) * 0.02, 0.55, 0.32 + (i % 3) * 0.05); return true; });
    instanced(scene, new THREE.BoxGeometry(0.8, 0.9, 4.8).translate(0, 0.45, 0), std(0x2a6a2a, { flatShading: true }), hedges, (o, t) => { o.position.copy(t.v); o.rotation.y = t.h; });
    instanced(scene, new THREE.CylinderGeometry(0.08, 0.1, 4, 6).translate(0, 2, 0), std(0x2a2a30), lamps, (o, v) => { o.position.copy(v); });
    instanced(scene, new THREE.SphereGeometry(0.4, 10, 8), basic(0xfff2b0), lamps, (o, v) => { o.position.set(v.x, 4.1, v.z); }, false);
    instanced(scene, new THREE.BoxGeometry(0.6, 0.5, 2).translate(0, 0.5, 0), std(0x8a5a30), benches, (o, b) => { o.position.copy(b.v); o.rotation.y = b.h; });
    // fuente (en el hueco libre más cercano a mitad del parque)
    const mid = track.sampleAt(z.s0 + mod(z.s1 - z.s0, track.length) / 2);
    for (const d of [16, 22, 30]) for (const sg of [1, -1]) {
      const v = at(mid, sg * (mid.wl + d));
      if (!free(v.x, v.z, 8) || kit._fountain) continue;
      kit._fountain = true;
      const f = new THREE.Group(); f.position.copy(v);
      f.add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 0.8, 24).translate(0, 0.4, 0), std(0xd8d0c0)));
      const w = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.1, 24).translate(0, 0.75, 0), std(0x4ab0ff, { roughness: 0.1, metalness: 0.3 })); f.add(w);
      f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3, 10).translate(0, 1.5, 0), std(0xd8d0c0)));
      f.add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 10, 1, true).rotateX(Math.PI).translate(0, 3.8, 0), std(0x9ad8ff, { transparent: true, opacity: 0.7, side: THREE.DoubleSide })));
      scene.add(f);
    }
    delete kit._fountain;
  },
  // carteles luminosos en la autopista
  autopista(kit, z) {
    const { scene, track } = kit;
    along(track, z, 45, (p, k) => {
      const post = std(0x2a2a40, { metalness: 0.6 });
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4).translate(0, 4.5, 0), post); m.position.copy(at(p, sg * (p.wl + 0.8))); scene.add(m); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(p.wl * 2 + 1.6, 2.4, 0.3), new THREE.MeshBasicMaterial({ map: signTex(['ZONA TURBO', '¡A TOPE!', 'KARTOPÍA FM', 'SALIDA 7'][k % 4], k % 2 ? '#25f4ff' : '#ff2fd6', '#14002e') }));
      b.position.copy(at(p, 0, 9.4)); b.rotation.y = p.heading + Math.PI; scene.add(b);
    }, 15);
  },
  // bosque nevado muy cerrado
  bosque(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(23), pines = [];
    sides(track, z, 3, 2, (p, sg) => {
      for (let j = 0; j < 3; j++) { const w = at(p, sg * (p.wl + 2 + j * 4 + r() * 4)); if (free(w.x, w.z, 1.5)) pines.push({ v: w, s: 0.9 + r() * 0.8 }); }
    }, 2);
    instanced(scene, new THREE.CylinderGeometry(0.25, 0.35, 2, 6).translate(0, 1, 0), std(0x5a3a22), pines, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); });
    instanced(scene, new THREE.ConeGeometry(2.4, 6, 7).translate(0, 4.6, 0), std(0x1f5a3a, { flatShading: true }), pines, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); });
    instanced(scene, new THREE.ConeGeometry(1.6, 3, 7).translate(0, 7.2, 0), std(0xf4f8ff, { flatShading: true }), pines, (o, t) => { o.position.copy(t.v); o.scale.setScalar(t.s); });
  },
  // lago helado: placas de hielo y muñecos de nieve
  lago(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(41), plates = [], men = [];
    sides(track, z, 7, 4, (p, sg) => {
      const w = at(p, sg * (p.wl + 4 + r() * 18)); if (free(w.x, w.z, 2)) plates.push({ v: w, s: 2 + r() * 4, h: r() * 6 });
      if (r() < 0.15) { const m = at(p, sg * (p.wl + 3)); if (free(m.x, m.z, 1)) men.push(m); }
    });
    instanced(scene, new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), std(0xbfe6ff, { roughness: 0.1, metalness: 0.3 }), plates, (o, t) => { o.position.set(t.v.x, 0.05, t.v.z); o.scale.setScalar(t.s); o.rotation.y = t.h; }, false);
    instanced(scene, new THREE.SphereGeometry(1, 10, 8), std(0xffffff), men.flatMap((m) => [[m, 0.9, 0.9], [m, 0.65, 2.2], [m, 0.45, 3.1]]), (o, [m, s, y]) => { o.position.set(m.x, y, m.z); o.scale.setScalar(s); });
  },
  // templo: columnas y estatuas a los lados
  templo(kit, z) {
    const { scene, track } = kit;
    const cols = [];
    sides(track, z, 8, 0.6, (p, sg, v) => cols.push(v), 2);
    const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, map: surfaceTex('piedra'), roughness: 0.95 });
    instanced(scene, new THREE.CylinderGeometry(0.8, 0.9, 7.5, 10).translate(0, 3.75, 0), stone, cols, (o, v) => { o.position.copy(v); });
    instanced(scene, new THREE.SphereGeometry(0.4, 8, 6), basic(0x5aff9a), cols.filter((_, i) => i % 3 === 0), (o, v) => { o.position.set(v.x, 8, v.z); }, false);
  },
  // patio del castillo: muros altos con estandartes y antorchas
  patio(kit, z) {
    const { scene, track, strip, off } = kit;
    const [k0, k1] = zoneK(track, z);
    const wm = new THREE.MeshStandardMaterial({ color: 0xbdb8c8, map: surfaceTex('piedra'), roughness: 1, side: THREE.DoubleSide });
    for (const sg of [1, -1]) {
      scene.add(strip(track, k0, k1, (p) => [off(p, sg * (p.wl + 1.5), 0), off(p, sg * (p.wl + 1.5), 9)], 6, wm));
      // almenas
      const tops = [];
      along(track, z, 2.4, (p) => tops.push(at(p, sg * (p.wl + 1.5), 9)));
      instanced(scene, new THREE.BoxGeometry(1.2, 1.2, 1.2).translate(0, 0.6, 0), std(0x9a94a8), tops, (o, v) => { o.position.copy(v); });
    }
    const banners = [];
    sides(track, z, 12, 1.3, (p, sg, v, k) => banners.push({ v, h: p.heading, c: k % 2 ? 0xb02a4a : 0x3a4ab0 }));
    instanced(scene, new THREE.PlaneGeometry(2, 4.4), std(0xffffff, { side: THREE.DoubleSide }), banners, (o, b, i, c) => { o.position.set(b.v.x, 5.6, b.v.z); o.rotation.y = b.h; o.rotateY(Math.PI / 2); c.set(b.c); return true; }, false);
    instanced(scene, new THREE.ConeGeometry(0.35, 0.9, 6), basic(0xff9a2a), banners, (o, b) => { o.position.set(b.v.x, 2.9, b.v.z); }, false);
  },
  // cementerio con niebla: lápidas y verjas
  cementerio(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(66), graves = [];
    sides(track, z, 3, 3, (p, sg) => { const w = at(p, sg * (p.wl + 3 + r() * 22)); if (free(w.x, w.z, 1)) graves.push({ v: w, h: p.heading + (r() - 0.5) * 0.4, t: (r() - 0.5) * 0.3, k: r() < 0.3 }); });
    instanced(scene, new THREE.BoxGeometry(1.2, 1.6, 0.3).translate(0, 0.8, 0), std(0x8a8698), graves.filter((g) => !g.k), (o, g) => { o.position.copy(g.v); o.rotation.set(0, g.h, g.t); });
    instanced(scene, new THREE.BoxGeometry(0.3, 2.2, 0.3).translate(0, 1.1, 0), std(0x6a6678), graves.filter((g) => g.k), (o, g) => { o.position.copy(g.v); o.rotation.y = g.h; });
    instanced(scene, new THREE.BoxGeometry(1.4, 0.3, 0.3).translate(0, 1.5, 0), std(0x6a6678), graves.filter((g) => g.k), (o, g) => { o.position.copy(g.v); o.rotation.y = g.h; });
    const fence = [];
    sides(track, z, 1.2, 0.4, (p, sg, v) => fence.push(v), 0);
    instanced(scene, new THREE.CylinderGeometry(0.05, 0.05, 1.8, 4).translate(0, 0.9, 0), std(0x1a1a22, { metalness: 0.5 }), fence, (o, v) => { o.position.copy(v); }, false);
  },
  // cristales gigantes en la mina
  cristales(kit, z) {
    const { scene, track } = kit;
    const r = rnd(12), crys = [];
    along(track, z, 3.5, (p) => { for (const sg of [1, -1]) if (r() < 0.55) crys.push({ v: at(p, sg * (p.wl + 0.1 + r() * 0.5)), s: 0.6 + r() * 1.3, c: [0xffd84a, 0x7fe3ff, 0xff7ad8][Math.floor(r() * 3)], a: r() * 6 }); }, 3);
    instanced(scene, new THREE.OctahedronGeometry(1, 0).scale(0.55, 1.8, 0.55), std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.2 }), crys, (o, it, i, c) => {
      o.position.set(it.v.x, it.s * 1.2, it.v.z); o.rotation.set(Math.sin(it.a) * 0.5, it.a, Math.cos(it.a) * 0.4); o.scale.setScalar(it.s); c.set(it.c); return true;
    }, false);
  },
  // hangar espacial: naves aparcadas y focos
  hangar(kit, z) {
    const { scene, track, free } = kit;
    const r = rnd(8), ships = [], lights = [];
    sides(track, z, 18, 10, (p, sg, v) => { if (free(v.x, v.z, 5)) ships.push({ v, h: p.heading + (r() - 0.5), c: [0xe8eef5, 0xff9d1c, 0x30d0ff][Math.floor(r() * 3)] }); });
    sides(track, z, 6, 0.6, (p, sg, v) => lights.push(v), 0);
    instanced(scene, new THREE.ConeGeometry(2.2, 9, 8).rotateX(Math.PI / 2).translate(0, 2.4, 0), std(0xffffff, { metalness: 0.5, roughness: 0.3 }), ships, (o, s, i, c) => { o.position.copy(s.v); o.rotation.y = s.h; c.set(s.c); return true; });
    instanced(scene, new THREE.BoxGeometry(9, 0.3, 3).translate(0, 2, -1), std(0x9aa4b4, { metalness: 0.6 }), ships, (o, s) => { o.position.copy(s.v); o.rotation.y = s.h; });
    instanced(scene, new THREE.BoxGeometry(0.4, 0.15, 1.6), basic(0x30d0ff), lights, (o, v) => { o.position.set(v.x, 0.08, v.z); }, false);
  },
};
function signTex(text, fg = '#ffffff', bg = '#1a5ad8') {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}

// ---------- luz por zona y clima ----------
const TUNNEL_LOOK = { hemi: 0.45, sun: 0.12 };
/** Peso (0..1) de cada zona en el avance s (transición suave de ~25 m en los bordes). */
function zoneWeights(track, s) {
  const out = [], L = track.length;
  for (const z of track.zones) {
    const len = mod(z.s1 - z.s0, L), d = mod(s - z.s0, L);
    const x = d <= len ? Math.min(d, len - d) : -Math.min(d - len, L - d); // distancia dentro (+) o fuera (−) del borde
    const w = Math.max(0, Math.min(1, (x + 12) / 25));
    if (w > 0) out.push([z, w * w * (3 - 2 * w)]);
  }
  return out;
}

export class ZoneFx {
  constructor(scene, track, T, hemi, sun) {
    this.scene = scene; this.track = track; this.hemi = hemi; this.sun = sun;
    this.base = { sky: new THREE.Color(T.sky), fog: new THREE.Color(T.fog[0]), near: T.fog[1], far: T.fog[2], hemi: T.hemi[2], sun: T.sun[1] };
    this.looks = track.zones.map((z) => {
      const L = { ...(z.tunnel ? TUNNEL_LOOK : {}), ...(z.look || {}) };
      return {
        sky: L.sky != null ? new THREE.Color(L.sky) : null, fog: L.fog ? new THREE.Color(L.fog[0]) : null,
        near: L.fog ? L.fog[1] : null, far: L.fog ? L.fog[2] : null, hemi: L.hemi, sun: L.sun,
      };
    });
    this.c1 = new THREE.Color(); this.c2 = new THREE.Color();
    // partículas de clima (una nube por tipo usado)
    this.weather = {};
    for (const z of track.zones) if (z.weather && !this.weather[z.weather]) this.weather[z.weather] = makeWeather(z.weather);
    for (const w of Object.values(this.weather)) scene.add(w.points);
    this.hasLook = track.zones.length > 0;
  }
  /** Ajusta luz/niebla/cielo y clima para una vista (antes de dibujarla). */
  apply(view) {
    if (!this.hasLook) return;
    const s = view.focus ? view.focus.s : 0;
    const ws = zoneWeights(this.track, s);
    const b = this.base, sc = this.scene;
    const sky = this.c1.copy(b.sky), fog = this.c2.copy(b.fog);
    let near = b.near, far = b.far, hemi = b.hemi, sun = b.sun;
    for (const [z, w] of ws) {
      const L = this.looks[z.i];
      if (L.sky) sky.lerp(L.sky, w);
      if (L.fog) { fog.lerp(L.fog, w); near += (L.near - near) * w; far += (L.far - far) * w; }
      if (L.hemi != null) hemi += (b.hemi * L.hemi - hemi) * w;
      if (L.sun != null) sun += (b.sun * L.sun - sun) * w;
    }
    if (sc.background?.isColor) sc.background.copy(sky);
    if (sc.fog) { sc.fog.color.copy(fog); sc.fog.near = near; sc.fog.far = far; }
    if (this.hemi) this.hemi.intensity = hemi;
    if (this.sun) this.sun.intensity = sun;
    // clima: la nube sigue a la cámara de esta vista
    for (const [type, wobj] of Object.entries(this.weather)) {
      let w = 0; for (const [z, ww] of ws) if (z.weather === type) w = Math.max(w, ww);
      wobj.points.visible = w > 0.02;
      wobj.points.material.opacity = wobj.alpha * w;
      if (view.camera) wobj.points.position.copy(view.camera.position);
    }
  }
  update(dt) {
    for (const w of Object.values(this.weather)) w.step(dt);
  }
}

function makeWeather(type) {
  const cfg = {
    nieve: { n: 900, color: 0xffffff, size: 0.35, alpha: 0.95, vy: -4, drift: 1.5 },
    ventisca: { n: 1500, color: 0xffffff, size: 0.3, alpha: 0.95, vy: -6, drift: 9 },
    ceniza: { n: 900, color: 0x8a8080, size: 0.3, alpha: 0.9, vy: -1.6, drift: 1.2 },
    brasas: { n: 300, color: 0xff7a1a, size: 0.35, alpha: 1, vy: 2.2, drift: 1 },
    hojas: { n: 260, color: 0x7ab03a, size: 0.55, alpha: 0.95, vy: -1.8, drift: 2.5 },
    burbujas: { n: 260, color: 0xaee8ff, size: 0.3, alpha: 0.8, vy: 1.4, drift: 0.6 },
    chispas: { n: 400, color: 0x9af0ff, size: 0.25, alpha: 1, vy: 0.4, drift: 3 },
    petalos: { n: 300, color: 0xffb0d0, size: 0.45, alpha: 0.95, vy: -1.4, drift: 2 },
  }[type] || { n: 400, color: 0xffffff, size: 0.3, alpha: 0.8, vy: -3, drift: 1 };
  const R = 45, Hh = 26, pos = new Float32Array(cfg.n * 3), ph = new Float32Array(cfg.n);
  for (let i = 0; i < cfg.n; i++) { pos[i * 3] = (Math.random() * 2 - 1) * R; pos[i * 3 + 1] = Math.random() * Hh - 6; pos[i * 3 + 2] = (Math.random() * 2 - 1) * R; ph[i] = Math.random() * 6.3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color: cfg.color, size: cfg.size, transparent: true, opacity: 0, depthWrite: false, fog: true }));
  points.frustumCulled = false; points.visible = false;
  let t = 0;
  return {
    points, alpha: cfg.alpha,
    step(dt) {
      if (!points.visible) return;
      t += dt;
      for (let i = 0; i < cfg.n; i++) {
        const k = i * 3;
        pos[k + 1] += cfg.vy * dt * (0.7 + (i % 5) * 0.12);
        pos[k] += (Math.sin(t * 0.9 + ph[i]) * cfg.drift + (type === 'ventisca' ? cfg.drift : 0)) * dt;
        pos[k + 2] += Math.cos(t * 0.7 + ph[i]) * cfg.drift * 0.6 * dt;
        if (pos[k + 1] < -6) pos[k + 1] += Hh; else if (pos[k + 1] > Hh - 6) pos[k + 1] -= Hh;
        if (pos[k] > R) pos[k] -= 2 * R; else if (pos[k] < -R) pos[k] += 2 * R;
        if (pos[k + 2] > R) pos[k + 2] -= 2 * R; else if (pos[k + 2] < -R) pos[k + 2] += 2 * R;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}
