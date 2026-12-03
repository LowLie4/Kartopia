// Modelos 3D de karts y pilotos (originales). Geometrías y materiales compartidos para no
// penalizar el rendimiento: 8 karts en pista reutilizan los mismos buffers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { CHARACTERS, KARTS, WHEELS, normBuild, paintColor } from './garage.js';

// ---------- cachés ----------
const GEO = new Map(), MAT = new Map();
const G = (key, make) => { let g = GEO.get(key); if (!g) { g = make(); GEO.set(key, g); } return g; };
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  let m = MAT.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05, ...o }); MAT.set(key, m); }
  return m;
}
const sphere = (r, w = 24, h = 18) => G(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
const rbox = (x, y, z, r = 0.08) => G(`rb${x}|${y}|${z}|${r}`, () => new RoundedBoxGeometry(x, y, z, 3, r));
const cyl = (rt, rb, h, s = 20) => G(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const cone = (r, h, s = 16) => G(`k${r}|${h}|${s}`, () => new THREE.ConeGeometry(r, h, s));
const capsule = (r, l) => G(`p${r}|${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
const torus = (r, t, arc = Math.PI * 2) => G(`t${r}|${t}|${arc}`, () => new THREE.TorusGeometry(r, t, 10, 28, arc));

const DARK = 0x1b1b1f, METAL = 0xb9c0c8;
const UP = new THREE.Vector3(0, 1, 0);

function add(parent, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; parent.add(o); return o;
}
/** Cápsula entre dos puntos (brazos, tubos…). */
function limb(parent, a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A), len = d.length();
  const o = add(parent, capsule(r, Math.max(0.01, len - r * 2)), m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(UP, d.normalize());
  return o;
}
function tube(parent, a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A), len = d.length();
  const o = add(parent, cyl(r, r, 1, 10), m);
  o.scale.y = len; o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(UP, d.normalize());
  return o;
}
const shade = (c, f) => {
  const col = new THREE.Color(c); col.multiplyScalar(f); return col.getHex();
};

// ============ ruedas ============
function makeWheel(type, radius) {
  const w = new THREE.Group();
  const spin = new THREE.Group(); w.add(spin);
  const tire = mat(0x18181c, { roughness: 0.9 });
  const rim = mat(0xd8dde3, { metalness: 0.7, roughness: 0.25 });
  const R = radius;
  const width = type === 'slicks' ? 0.5 : type === 'todoterreno' ? 0.46 : type === 'pequenas' ? 0.32 : 0.38;
  const t = add(spin, G(`tire${R}|${width}`, () => new THREE.CylinderGeometry(R, R, width, 24).rotateZ(Math.PI / 2)), tire);
  t.castShadow = true;
  add(spin, G(`tirelip${R}|${width}`, () => new THREE.TorusGeometry(R - 0.03, 0.05, 8, 24).rotateY(Math.PI / 2)), tire, width / 2 - 0.02, 0, 0, false);
  add(spin, G(`tirelip${R}|${width}`, () => new THREE.TorusGeometry(R - 0.03, 0.05, 8, 24).rotateY(Math.PI / 2)), tire, -width / 2 + 0.02, 0, 0, false);
  const rimGeo = G(`rim${R}|${width}`, () => new THREE.CylinderGeometry(R * 0.55, R * 0.55, width + 0.02, 18).rotateZ(Math.PI / 2));
  add(spin, rimGeo, rim, 0, 0, 0, false);
  // radios
  const spokeGeo = G(`spoke${R}|${width}`, () => new RoundedBoxGeometry(width + 0.04, 0.07, R * 0.95, 2, 0.02));
  for (let i = 0; i < 3; i++) { const s = add(spin, spokeGeo, rim, 0, 0, 0, false); s.rotation.x = (i * Math.PI) / 3; }
  add(spin, G(`hub${R}`, () => new THREE.CylinderGeometry(R * 0.16, R * 0.16, width + 0.08, 12).rotateZ(Math.PI / 2)), mat(0x333338, { metalness: 0.6 }), 0, 0, 0, false);
  if (type === 'slicks') {
    const stripe = G(`slk${R}|${width}`, () => new THREE.TorusGeometry(R * 0.78, 0.025, 6, 28).rotateY(Math.PI / 2));
    add(spin, stripe, mat(0xff3355), width / 2 + 0.01, 0, 0, false); add(spin, stripe, mat(0xff3355), -width / 2 - 0.01, 0, 0, false);
  }
  if (type === 'todoterreno') {
    const knob = rbox(width + 0.04, 0.12, 0.14, 0.03);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const k = add(spin, knob, tire, 0, Math.sin(a) * R, Math.cos(a) * R, false); k.rotation.x = -a;
    }
  }
  w.userData.spin = spin;
  return w;
}

// ============ chasis ============
// Cada chasis devuelve dónde van las ruedas y el piloto.
function makeChassis(vis, type, paint, accent) {
  const P = mat(paint, { roughness: 0.35, metalness: 0.25 });
  const P2 = mat(shade(paint, 0.7), { roughness: 0.4, metalness: 0.2 });
  const A = mat(accent, { roughness: 0.4 });
  const D = mat(DARK, { roughness: 0.7 });
  const M = mat(METAL, { metalness: 0.85, roughness: 0.25 });
  const seat = () => { add(vis, rbox(0.95, 0.72, 0.28, 0.1), D, 0, 0.98, -0.6); add(vis, rbox(0.95, 0.16, 0.7, 0.06), D, 0, 0.66, -0.3); };
  const wheelSteer = (y = 1.1, z = 0.28) => {
    add(vis, cyl(0.04, 0.04, 0.5, 8), D, 0, y - 0.2, z + 0.12).rotation.x = -0.9;
    const sw = add(vis, torus(0.22, 0.045), D, 0, y, z); sw.rotation.x = -0.9;
    add(vis, cyl(0.06, 0.06, 0.06, 10), A, 0, y, z).rotation.x = Math.PI / 2 - 0.9;
  };
  switch (type) {
    case 'bolido': {
      add(vis, rbox(1.05, 0.34, 2.7, 0.14), P, 0, 0.5, 0.05);
      const nose = add(vis, cone(0.3, 1.1, 18), P, 0, 0.48, 1.85); nose.rotation.x = Math.PI / 2; nose.scale.set(1.6, 1, 0.6);
      add(vis, rbox(1.9, 0.07, 0.42, 0.03), A, 0, 0.32, 2.05); // alerón delantero
      for (const s of [1, -1]) add(vis, rbox(0.06, 0.26, 0.5, 0.02), A, 0.95 * s, 0.4, 2.05);
      add(vis, rbox(1.7, 0.09, 0.45, 0.03), A, 0, 1.25, -1.3); // alerón trasero alto
      for (const s of [1, -1]) add(vis, rbox(0.07, 0.5, 0.5, 0.02), D, 0.78 * s, 1.0, -1.3);
      for (const s of [1, -1]) add(vis, rbox(0.32, 0.3, 1.1, 0.1), P2, 0.62 * s, 0.52, -0.25); // pontones
      add(vis, rbox(0.5, 0.06, 1.4, 0.03), mat(0xffffff), 0, 0.68, 0.6); // franja
      for (const s of [1, -1]) { const e = add(vis, cyl(0.09, 0.11, 0.4, 12), M, 0.22 * s, 0.6, -1.5); e.rotation.x = Math.PI / 2; }
      seat(); wheelSteer(1.02, 0.3);
      return { front: [0.92, 1.15], rear: [0.92, -0.95], wr: 1, driverZ: -0.15, driverY: 0.92 };
    }
    case 'tanque': {
      add(vis, rbox(1.85, 0.6, 2.5, 0.12), P, 0, 0.62, 0);
      add(vis, rbox(1.5, 0.3, 1.0, 0.1), P2, 0, 0.98, 0.65);
      add(vis, rbox(2.05, 0.18, 0.5, 0.06), M, 0, 0.42, 1.38); // pala
      for (const s of [1, -1]) {
        add(vis, rbox(0.4, 0.22, 2.3, 0.08), D, 1.0 * s, 0.98, 0); // guardabarros
        for (let i = 0; i < 4; i++) add(vis, sphere(0.05, 8, 6), M, 0.93 * s, 0.75, -0.9 + i * 0.6, false); // remaches
      }
      add(vis, rbox(1.2, 0.25, 0.3, 0.06), A, 0, 1.0, -1.2);
      for (const s of [1, -1]) { const e = add(vis, cyl(0.14, 0.16, 0.5, 12), M, 0.5 * s, 0.9, -1.4); e.rotation.x = Math.PI / 2 + 0.3; }
      seat(); wheelSteer(1.2, 0.35);
      return { front: [1.0, 0.85], rear: [1.0, -0.9], wr: 1.12, driverZ: -0.15, driverY: 1.05 };
    }
    case 'buggy': {
      add(vis, rbox(1.3, 0.32, 2.1, 0.12), P, 0, 0.8, 0);
      add(vis, rbox(1.1, 0.25, 0.6, 0.08), P2, 0, 0.95, 0.85);
      const cage = mat(0x2b2b30, { metalness: 0.6, roughness: 0.35 });
      for (const s of [1, -1]) {
        tube(vis, [0.55 * s, 0.9, -0.9], [0.45 * s, 2.05, -0.55], 0.05, cage);
        tube(vis, [0.55 * s, 0.9, 0.5], [0.45 * s, 2.05, -0.1], 0.05, cage);
        tube(vis, [0.45 * s, 2.05, -0.55], [0.45 * s, 2.05, -0.1], 0.05, cage);
      }
      tube(vis, [0.45, 2.05, -0.55], [-0.45, 2.05, -0.55], 0.05, cage);
      tube(vis, [0.45, 2.05, -0.1], [-0.45, 2.05, -0.1], 0.05, cage);
      // amortiguadores
      for (const sx of [1, -1]) for (const sz of [0.95, -0.95]) tube(vis, [0.6 * sx, 0.85, sz * 0.9], [0.98 * sx, 0.55, sz], 0.06, mat(0xffd23f, { metalness: 0.5 }));
      const sp = add(vis, G('spare', () => new THREE.TorusGeometry(0.32, 0.12, 10, 22)), mat(0x18181c, { roughness: 0.9 }), 0, 1.05, -1.2); sp.rotation.y = 0;
      add(vis, rbox(0.9, 0.1, 0.25, 0.04), A, 0, 0.98, 1.08);
      for (const s of [1, -1]) add(vis, sphere(0.1, 12, 10), mat(0xfff7c2, { emissive: 0xfff2a0, emissiveIntensity: 0.6 }), 0.35 * s, 1.0, 1.15, false);
      seat(); wheelSteer(1.25, 0.3);
      return { front: [0.98, 0.95], rear: [1.0, -0.95], wr: 1.2, driverZ: -0.15, driverY: 1.12 };
    }
    case 'banera': {
      const tub = mat(0xf7f7fb, { roughness: 0.2, metalness: 0.05 });
      add(vis, rbox(1.45, 0.7, 2.35, 0.32), tub, 0, 0.78, 0);
      add(vis, rbox(1.2, 0.12, 2.05, 0.2), mat(0x7fd0ff, { roughness: 0.1, transparent: true, opacity: 0.85 }), 0, 1.1, 0, false); // agua
      add(vis, rbox(1.52, 0.08, 2.42, 0.04), P, 0, 1.12, 0); // borde pintado
      add(vis, rbox(1.47, 0.14, 2.37, 0.06), P, 0, 0.5, 0); // franja inferior
      // grifo y alcachofa
      tube(vis, [0, 1.1, -1.1], [0, 1.6, -1.1], 0.05, M);
      tube(vis, [0, 1.6, -1.1], [0, 1.6, -0.85], 0.05, M);
      add(vis, cyl(0.12, 0.06, 0.1, 14), M, 0, 1.56, -0.82);
      // patito de goma
      const duck = new THREE.Group(); duck.position.set(0.35, 1.18, 0.85); vis.add(duck);
      add(duck, sphere(0.15), mat(0xffd23f), 0, 0, 0); add(duck, sphere(0.1), mat(0xffd23f), 0, 0.15, 0.08);
      const bk = add(duck, cone(0.05, 0.1, 8), mat(0xff8c1a), 0, 0.14, 0.2); bk.rotation.x = Math.PI / 2;
      for (const s of [1, -1]) add(duck, sphere(0.02, 6, 5), mat(0x111111), 0.05 * s, 0.19, 0.15, false);
      // patas de bañera
      for (const sx of [1, -1]) for (const sz of [1, -1]) add(vis, sphere(0.12, 10, 8), mat(0xd4af37, { metalness: 0.9, roughness: 0.2 }), 0.6 * sx, 0.42, 0.85 * sz, false);
      seat(); wheelSteer(1.22, 0.3);
      return { front: [0.92, 0.85], rear: [0.92, -0.85], wr: 0.95, driverZ: -0.15, driverY: 0.98 };
    }
    case 'cohete': {
      const body = add(vis, G('rocketBody', () => new THREE.CapsuleGeometry(0.62, 1.8, 8, 20).rotateX(Math.PI / 2)), P, 0, 0.72, 0);
      body.scale.set(1.05, 0.7, 1);
      const nose = add(vis, cone(0.5, 0.7, 20), A, 0, 0.72, 1.62); nose.rotation.x = Math.PI / 2; nose.scale.set(1, 0.7, 1);
      add(vis, cyl(0.42, 0.5, 0.35, 20), M, 0, 0.75, -1.45).rotation.x = Math.PI / 2; // tobera
      add(vis, cyl(0.3, 0.3, 0.05, 20), mat(0xff7a1a, { emissive: 0xff5500, emissiveIntensity: 1.8 }), 0, 0.75, -1.64, false).rotation.x = Math.PI / 2;
      for (const a of [0, 1, 2]) { // aletas
        const f = add(vis, rbox(0.06, 0.55, 0.6, 0.02), A, 0, 0.72, -1.05);
        f.rotation.z = a * (Math.PI * 2 / 3) + Math.PI; f.translateY(0.55);
      }
      for (let i = 0; i < 3; i++) add(vis, cyl(0.1, 0.1, 0.04, 12), mat(0xbfe9ff, { metalness: 0.3 }), 0.66, 0.78, 0.4 - i * 0.35, false).rotation.z = Math.PI / 2;
      seat(); wheelSteer(1.12, 0.3);
      return { front: [0.95, 0.95], rear: [0.95, -0.9], wr: 1, driverZ: -0.15, driverY: 1.1 };
    }
    case 'helados': { // carrito de helados con sombrilla y cucurucho gigante
      const cream = mat(0xfff4e0, { roughness: 0.6 });
      add(vis, rbox(1.45, 0.75, 2.2, 0.16), cream, 0, 0.8, 0);
      add(vis, rbox(1.5, 0.18, 2.25, 0.08), P, 0, 0.48, 0); // franja inferior
      for (let i = 0; i < 4; i++) add(vis, rbox(1.47, 0.06, 0.3, 0.02), P, 0, 0.9, 0.85 - i * 0.55, false); // rayas
      add(vis, rbox(1.3, 0.08, 1.2, 0.04), mat(0xbfe9ff, { roughness: 0.1, metalness: 0.3 }), 0, 1.2, 0.45); // vitrina
      // bolas de helado en la vitrina
      [[0xff8fb8, -0.35], [0x8a5230, 0], [0x9ff0c0, 0.35]].forEach(([c, x]) => add(vis, sphere(0.2, 14, 10), mat(c, { roughness: 0.8 }), x, 1.3, 0.55));
      // sombrilla
      add(vis, cyl(0.035, 0.035, 1.5, 8), M, 0.55, 1.85, -0.85);
      const um = add(vis, G('umbrella', () => new THREE.ConeGeometry(1.05, 0.45, 8, 1, true)), mat(accent, { side: THREE.DoubleSide, roughness: 0.6 }), 0.55, 2.7, -0.85);
      um.rotation.y = Math.PI / 8;
      add(vis, sphere(0.07, 8, 6), A, 0.55, 2.95, -0.85, false);
      // cucurucho gigante en el morro
      const cn = add(vis, cone(0.26, 0.7, 12), mat(0xd9a05b, { roughness: 0.9 }), 0, 1.55, 1.05); cn.rotation.x = Math.PI;
      add(vis, sphere(0.3, 14, 10), mat(0xff8fb8, { roughness: 0.8 }), 0, 1.95, 1.05);
      add(vis, sphere(0.07, 8, 6), mat(0xe63946), 0, 2.26, 1.05, false); // guinda
      seat(); wheelSteer(1.22, 0.28);
      return { front: [0.92, 0.9], rear: [0.92, -0.85], wr: 0.95, driverZ: -0.2, driverY: 1.05 };
    }
    case 'sofa': { // sofá con ruedas: cojines, reposabrazos y lámpara
      const fab = mat(paint, { roughness: 0.95 }), fab2 = mat(shade(paint, 0.75), { roughness: 0.95 });
      add(vis, rbox(1.75, 0.5, 2.3, 0.18), fab2, 0, 0.62, 0); // base
      add(vis, rbox(1.75, 1.0, 0.45, 0.2), fab, 0, 1.25, -0.95); // respaldo
      for (const s of [1, -1]) add(vis, rbox(0.32, 0.55, 2.0, 0.15), fab, 0.78 * s, 1.05, -0.05); // reposabrazos
      for (const x of [-0.35, 0.35]) add(vis, rbox(0.66, 0.22, 1.3, 0.1), mat(shade(paint, 1.15), { roughness: 0.95 }), x, 0.97, 0.15); // cojines
      add(vis, rbox(0.4, 0.4, 0.12, 0.12), A, 0.5, 1.2, -0.65).rotation.z = 0.3; // cojín decorativo
      for (const sx of [1, -1]) for (const sz of [1, -1]) add(vis, cyl(0.06, 0.04, 0.2, 8), mat(0x6a4426), 0.75 * sx, 0.3, 1.0 * sz, false); // patas
      // lámpara de pie en la esquina trasera
      add(vis, cyl(0.03, 0.03, 1.3, 8), M, -0.75, 1.95, -1.0);
      add(vis, cyl(0.2, 0.32, 0.35, 12), mat(0xffe9a8, { emissive: 0xffd27a, emissiveIntensity: 0.5 }), -0.75, 2.7, -1.0);
      // mando de la tele como volante
      add(vis, rbox(0.2, 0.06, 0.5, 0.03), D, 0, 1.18, 0.55);
      return { front: [0.98, 0.9], rear: [0.98, -0.9], wr: 0.9, driverZ: -0.25, driverY: 1.08 };
    }
    case 'tiburon': { // tiburón con aleta, dientes y cola
      const belly = mat(0xf2f2f2, { roughness: 0.4 });
      const body = add(vis, G('sharkBody', () => new THREE.SphereGeometry(0.85, 22, 16).scale(0.95, 0.55, 1.55)), P, 0, 0.78, 0.1);
      body.castShadow = true;
      add(vis, G('sharkBelly', () => new THREE.SphereGeometry(0.8, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45).scale(0.95, 0.55, 1.5)), belly, 0, 0.76, 0.12, false);
      const fin = add(vis, G('sharkFin', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.55, 0); sh.quadraticCurveTo(-0.6, 0.6, -0.05, 0.9); sh.quadraticCurveTo(-0.15, 0.4, 0, 0);
        return new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04).rotateY(-Math.PI / 2); }), P, 0, 1.15, -0.65);
      fin.castShadow = true;
      // cola
      for (const s of [1, -1]) { const t = add(vis, rbox(0.08, 0.7, 0.45, 0.03), P, 0, 0.85 + s * 0.28, -1.45); t.rotation.x = s * 0.6; }
      // boca con dientes y ojos
      add(vis, G('sharkMouth', () => new THREE.TorusGeometry(0.42, 0.05, 6, 16, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI)), mat(0x8a1a2a), 0, 0.62, 1.05, false);
      for (let i = -3; i <= 3; i++) { const t = add(vis, cone(0.05, 0.13, 4), mat(0xffffff), i * 0.11, 0.66, 1.1 + 0.25 - Math.abs(i) * 0.06, false); t.rotation.x = Math.PI; }
      for (const s of [1, -1]) { add(vis, sphere(0.11, 10, 8), mat(0xffffff), 0.48 * s, 0.95, 0.95, false); add(vis, sphere(0.06, 8, 6), mat(0x111111), 0.52 * s, 0.97, 1.0, false); }
      for (const s of [1, -1]) { const pf = add(vis, rbox(0.6, 0.06, 0.35, 0.03), P2, 0.85 * s, 0.6, 0.3); pf.rotation.z = -0.35 * s; } // aletas laterales
      seat(); wheelSteer(1.18, 0.3);
      return { front: [0.95, 0.95], rear: [0.95, -0.95], wr: 1, driverZ: -0.15, driverY: 1.05 };
    }
    default: { // estándar
      add(vis, rbox(1.5, 0.4, 2.35, 0.14), P, 0, 0.5, 0);
      add(vis, rbox(1.25, 0.32, 0.8, 0.12), P2, 0, 0.72, 0.7);
      add(vis, rbox(1.75, 0.2, 0.42, 0.08), A, 0, 0.42, 1.28); // parachoques
      for (const s of [1, -1]) add(vis, rbox(0.3, 0.28, 1.0, 0.1), P2, 0.82 * s, 0.5, -0.1); // laterales
      add(vis, rbox(1.65, 0.12, 0.38, 0.04), D, 0, 1.0, -1.18); // alerón
      for (const s of [1, -1]) add(vis, rbox(0.08, 0.38, 0.12, 0.02), D, 0.6 * s, 0.78, -1.12);
      add(vis, rbox(0.4, 0.05, 1.2, 0.02), mat(0xffffff), 0, 0.71, 0.2, false);
      for (const s of [1, -1]) { const e = add(vis, cyl(0.1, 0.12, 0.5, 12), M, 0.35 * s, 0.58, -1.32); e.rotation.x = Math.PI / 2; }
      for (const s of [1, -1]) add(vis, sphere(0.08, 10, 8), mat(0xfff7c2, { emissive: 0xfff2a0, emissiveIntensity: 0.5 }), 0.45 * s, 0.6, 1.25, false);
      seat(); wheelSteer();
      return { front: [0.9, 0.8], rear: [0.9, -0.85], wr: 1, driverZ: -0.15, driverY: 0.95 };
    }
  }
}

// ============ piloto ============
/**
 * Crea un piloto. Devuelve { group, face } donde face permite cambiar la expresión.
 * Ejes: mira hacia +z. La cabeza está centrada en y≈1.0.
 */
export function makeDriver(ch, opts = {}) {
  const g = new THREE.Group();
  const B = mat(ch.body), H = mat(ch.head);
  const ghost = ch.acc === 'fantasma';
  const Hm = ghost ? mat(ch.head, { transparent: true, opacity: 0.88, roughness: 0.3, emissive: 0x8899cc, emissiveIntensity: 0.15 }) : H;
  const Bm = ghost ? Hm : B;
  const W = mat(0xffffff, { roughness: 0.25 }), K = mat(0x111114, { roughness: 0.3 });
  const robot = ch.acc === 'antenaRobot';
  // torso
  if (ghost) {
    const t = add(g, G('ghostBody', () => new THREE.SphereGeometry(0.48, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62)), Bm, 0, 0.35, 0);
    t.scale.set(1, 1.1, 0.95);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(g, cone(0.1, 0.25, 10), Bm, Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.3).rotation.x = Math.PI; }
  } else {
    const torso = add(g, capsule(0.34, 0.3), robot ? mat(ch.body, { metalness: 0.6, roughness: 0.35 }) : B, 0, 0.32, 0);
    torso.scale.set(1.05, 1, 0.85);
  }
  // brazos al volante (grupo con pivote en el hombro para poder celebrar)
  const arms = [];
  const armM = robot ? mat(METAL, { metalness: 0.7 }) : Bm;
  const handM = ch.acc === 'pinguino' ? mat(0x1f2a44) : ghost ? Hm : mat(ch.head);
  for (const s of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(0.34 * s, 0.48, 0.02); g.add(sh);
    limb(sh, [0, 0, 0], [-0.14 * s, -0.28, 0.36], 0.085, armM);
    add(sh, sphere(0.1, 14, 10), handM, -0.14 * s, -0.28, 0.4);
    arms.push(sh);
  }
  // cabeza
  const head = new THREE.Group(); head.position.set(0, 1.0, 0); g.add(head);
  let headMesh;
  if (robot) headMesh = add(head, rbox(0.86, 0.74, 0.78, 0.16), mat(ch.head, { metalness: 0.65, roughness: 0.3 }), 0, 0, 0);
  else {
    headMesh = add(head, sphere(0.48, 32, 24), Hm, 0, 0, 0);
    if (ch.acc === 'ojosSaltones') headMesh.scale.set(1.15, 0.85, 1);
    if (ch.acc === 'tentaculos') { headMesh.scale.set(1, 1.18, 1); headMesh.position.y = 0.06; }
    if (ch.acc === 'caparazon') headMesh.scale.set(0.92, 0.9, 1);
  }
  const face = new THREE.Group(); face.userData.noBake = true; head.add(face);
  // --- ojos ---
  const eyeY = ch.acc === 'ojosSaltones' ? 0.36 : robot ? 0.06 : 0.07, eyeZ = ch.acc === 'ojosSaltones' ? 0.2 : robot ? 0.4 : 0.4;
  const eyeX = ch.acc === 'ojosSaltones' ? 0.22 : 0.17, eyeR = ch.acc === 'ojosSaltones' ? 0.16 : ghost ? 0.12 : 0.12;
  const eyes = [], pupils = [], happyEyes = [], dizzyEyes = [];
  for (const s of [1, -1]) {
    if (ch.acc === 'ojosSaltones') add(head, sphere(0.2), Hm, eyeX * s, 0.3, 0.12);
    const eg = new THREE.Group(); eg.position.set(eyeX * s, eyeY, eyeZ); face.add(eg); eyes.push(eg);
    if (robot) {
      add(eg, capsule(0.07, 0.08), mat(ch.accent, { emissive: ch.accent, emissiveIntensity: 1.6 }), 0, 0, 0.01, false);
      pupils.push(null);
    } else if (ghost) {
      const e = add(eg, sphere(eyeR), K, 0, 0, 0, false); e.scale.set(0.8, 1.25, 0.5);
      const hl = add(eg, sphere(0.03, 8, 6), W, 0.03, 0.05, 0.05, false);
      pupils.push(hl);
    } else {
      const wht = add(eg, sphere(eyeR), W, 0, 0, 0, false); wht.scale.z = 0.6;
      const pg = new THREE.Group(); pg.position.z = eyeR * 0.5; eg.add(pg);
      add(pg, sphere(eyeR * 0.55, 14, 10), mat(ch.acc === 'zorro' ? 0x6b3e12 : ch.acc === 'tentaculos' ? 0x3a1a5a : 0x2a3a6a), 0, 0, 0.0, false).scale.z = 0.5;
      add(pg, sphere(eyeR * 0.32, 12, 8), K, 0, 0, eyeR * 0.12, false).scale.z = 0.5;
      add(pg, sphere(eyeR * 0.13, 8, 6), W, eyeR * 0.15, eyeR * 0.18, eyeR * 0.22, false);
      pupils.push(pg);
    }
    // ojos felices (^ ^)
    const he = add(face, torus(0.08, 0.022, Math.PI), robot ? mat(ch.accent, { emissive: ch.accent, emissiveIntensity: 1.6 }) : K, eyeX * s, eyeY - 0.02, eyeZ + 0.06, false);
    he.visible = false; happyEyes.push(he);
    // ojos de mareo (x x)
    const dz = new THREE.Group(); dz.position.set(eyeX * s, eyeY, eyeZ + 0.07); face.add(dz); dz.visible = false;
    for (const r of [0.8, -0.8]) { const b = add(dz, rbox(0.2, 0.04, 0.03, 0.01), K, 0, 0, 0, false); b.rotation.z = r; }
    dizzyEyes.push(dz);
  }
  // cejas (solo algunos)
  if (['zorro', 'cuernos', 'orejas'].includes(ch.acc)) for (const s of [1, -1]) {
    const b = add(face, rbox(0.16, 0.035, 0.03, 0.012), K, eyeX * s, eyeY + 0.17, eyeZ - 0.01, false); b.rotation.z = -0.25 * s;
  }
  // --- boca ---
  const mouthY = ch.acc === 'ojosSaltones' ? -0.05 : robot ? -0.18 : -0.16, mouthZ = robot ? 0.4 : ch.acc === 'ojosSaltones' ? 0.44 : 0.43;
  const mouthM = robot ? mat(ch.accent, { emissive: ch.accent, emissiveIntensity: 1.2 }) : mat(0x4a1020);
  const wide = ch.acc === 'ojosSaltones' ? 1.6 : 1;
  const smile = add(face, torus(0.11 * wide, 0.025, Math.PI), mouthM, 0, mouthY + 0.05, mouthZ, false); smile.rotation.z = Math.PI;
  const grin = new THREE.Group(); grin.position.set(0, mouthY, mouthZ); face.add(grin); grin.visible = false;
  const gm = add(grin, G('grin', () => new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), mouthM, 0, 0.04, 0, false);
  gm.scale.set(wide, 0.9, 0.4);
  add(grin, rbox(0.16 * wide, 0.04, 0.02, 0.01), W, 0, 0.025, 0.03, false);
  const oh = add(face, sphere(0.07, 14, 10), mouthM, 0, mouthY, mouthZ, false); oh.scale.set(0.9, 1.2, 0.4); oh.visible = false;
  // mejillas
  if (!robot && !['lana', 'pinguino'].includes(ch.acc)) for (const s of [1, -1]) {
    const c = add(face, sphere(0.07, 12, 8), mat(0xff7fa8, { transparent: true, opacity: 0.55 }), 0.29 * s, -0.08, 0.34, false); c.scale.z = 0.3;
  }

  // --- accesorios ---
  const A = mat(ch.accent);
  switch (ch.acc) {
    case 'antenas': {
      for (const s of [1, -1]) { limb(head, [0.12 * s, 0.38, 0.05], [0.3 * s, 0.75, 0.12], 0.025, K); add(head, sphere(0.07, 12, 10), K, 0.3 * s, 0.78, 0.12); }
      for (let i = 0; i < 2; i++) { const r = add(g, cyl(0.38, 0.38, 0.09, 22), K, 0, 0.2 + i * 0.24, 0); r.scale.z = 0.86; }
      const wing = mat(0xdff6ff, { transparent: true, opacity: 0.55, roughness: 0.1 });
      for (const s of [1, -1]) { const w = add(g, sphere(0.3, 16, 10), wing, 0.32 * s, 0.68, -0.32, false); w.scale.set(0.25, 0.9, 0.55); w.rotation.z = 0.6 * s; }
      break;
    }
    case 'antenaRobot':
      add(head, cyl(0.035, 0.035, 0.42, 8), K, 0, 0.55, 0);
      add(head, sphere(0.09), mat(ch.accent, { emissive: ch.accent, emissiveIntensity: 2 }), 0, 0.8, 0);
      for (const s of [1, -1]) add(head, cyl(0.12, 0.12, 0.1, 14), mat(METAL, { metalness: 0.8 }), 0.45 * s, 0, 0).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) add(head, rbox(0.3, 0.025, 0.03, 0.01), mat(ch.accent, { emissive: ch.accent, emissiveIntensity: 0.6 }), 0, -0.26 + i * 0.05, 0.4, false);
      break;
    case 'ojosSaltones':
      add(g, sphere(0.2, 16, 12), mat(0xfff3c4), 0, 0.3, 0.27, false).scale.set(1.3, 1.1, 0.5); // barriga
      break;
    case 'cuernos': {
      for (const s of [1, -1]) { const c = add(head, cone(0.09, 0.38, 12), A, 0.24 * s, 0.42, -0.08); c.rotation.z = -0.45 * s; c.rotation.x = -0.25; }
      const sn = add(head, sphere(0.22, 18, 14), Hm, 0, -0.12, 0.33); sn.scale.set(1.1, 0.7, 0.9);
      for (const s of [1, -1]) add(head, sphere(0.03, 8, 6), K, 0.07 * s, -0.08, 0.52, false);
      for (let i = 0; i < 4; i++) { const sp = add(g, cone(0.08, 0.2, 8), A, 0, 1.35 - i * 0.28, -0.4 - (i === 0 ? 0 : 0.05)); sp.rotation.x = -0.9; }
      for (const s of [1, -1]) { const w = add(g, cone(0.25, 0.5, 3), mat(shade(ch.body, 0.75)), 0.36 * s, 0.7, -0.38); w.rotation.set(0.3, 0, -1.2 * s); w.scale.z = 0.2; }
      break;
    }
    case 'lana': {
      headMesh.material = mat(0x2e2e33); headMesh.scale.set(0.9, 1, 0.95);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        add(head, sphere(0.17, 14, 10), mat(0xffffff, { roughness: 0.95 }), Math.cos(a) * 0.4, 0.28 + Math.sin(a * 3) * 0.04, Math.sin(a) * 0.32 - 0.1);
      }
      add(head, sphere(0.2, 14, 10), mat(0xffffff, { roughness: 0.95 }), 0, 0.45, 0.05);
      for (const s of [1, -1]) { const e = add(head, sphere(0.14, 12, 8), mat(0x2e2e33), 0.48 * s, 0.02, -0.02); e.scale.set(1.3, 0.5, 0.7); }
      for (const s of [1, -1]) { const h = add(head, torus(0.1, 0.035), mat(0xe8d3a0), 0.34 * s, 0.25, -0.12); h.rotation.y = Math.PI / 2; }
      for (let i = 0; i < 8; i++) add(g, sphere(0.2, 12, 8), mat(0xffffff, { roughness: 0.95 }), Math.cos(i) * 0.3, 0.3 + (i % 3) * 0.12, Math.sin(i) * 0.22 - 0.05);
      break;
    }
    case 'tentaculos': {
      for (let i = 0; i < 6; i++) {
        const a = -1.2 + (i / 5) * 2.4;
        const t = new THREE.Group(); t.position.set(Math.sin(a) * 0.38, -0.3, Math.cos(a) * 0.1 - 0.1); head.add(t);
        limb(t, [0, 0, 0], [Math.sin(a) * 0.35, -0.45, -0.15], 0.075, Hm);
        add(t, sphere(0.08, 10, 8), Hm, Math.sin(a) * 0.42, -0.5, -0.18);
      }
      for (let i = 0; i < 4; i++) add(head, sphere(0.05, 10, 8), mat(shade(ch.head, 0.75)), Math.cos(i * 1.7) * 0.32, 0.25 + (i % 2) * 0.12, Math.sin(i * 1.7) * 0.25 - 0.2, false);
      break;
    }
    case 'orejas': {
      for (const s of [1, -1]) { add(head, sphere(0.17, 16, 12), Hm, 0.5 * s, 0.05, -0.02).scale.set(0.45, 1, 1); add(head, sphere(0.11, 14, 10), A, 0.53 * s, 0.05, 0.0).scale.set(0.35, 0.85, 0.85); }
      const m = add(head, sphere(0.27, 20, 14), A, 0, -0.12, 0.3); m.scale.set(1, 0.72, 0.62);
      for (const s of [1, -1]) add(head, sphere(0.025, 8, 6), K, 0.05 * s, -0.04, 0.47, false);
      for (let i = 0; i < 3; i++) { const h = add(head, cone(0.06, 0.2, 8), Hm, (i - 1) * 0.07, 0.5, 0.05); h.rotation.z = (i - 1) * 0.4; }
      add(g, sphere(0.22, 16, 12), A, 0, 0.3, 0.25, false).scale.set(1.1, 1.2, 0.5);
      break;
    }
    case 'pico': {
      const bk = add(head, cone(0.12, 0.38, 14), A, 0, -0.05, 0.55); bk.rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) { const f = add(head, cone(0.05, 0.3, 8), mat(0x2d6e1a), (i - 1) * 0.08, 0.55, -0.05 - Math.abs(i - 1) * 0.04); f.rotation.z = (i - 1) * 0.35; }
      for (const s of [1, -1]) { const w = add(g, sphere(0.25, 14, 10), mat(shade(ch.body, 0.8)), 0.38 * s, 0.4, -0.05); w.scale.set(0.3, 0.8, 0.9); }
      mouthDisableFor(smile, grin, oh); // el pico hace de boca
      break;
    }
    case 'pinguino': {
      const fc = add(head, sphere(0.42, 28, 20), mat(0xffffff), 0, -0.04, 0.12); fc.scale.set(0.85, 0.8, 0.85);
      const bk = add(head, cone(0.09, 0.26, 12), A, 0, -0.1, 0.55); bk.rotation.x = Math.PI / 2;
      add(g, sphere(0.3, 18, 14), mat(0xffffff), 0, 0.3, 0.16, false).scale.set(0.9, 1.1, 0.55); // barriga
      for (const s of [1, -1]) add(head, sphere(0.05, 10, 8), mat(0xffc0cb, { transparent: true, opacity: 0.6 }), 0.24 * s, -0.12, 0.38, false).scale.z = 0.3;
      const sc = add(head, torus(0.4, 0.06), mat(0xe63946), 0, -0.36, 0); sc.rotation.x = Math.PI / 2; // bufanda
      mouthDisableFor(smile, grin, oh);
      break;
    }
    case 'caparazon': {
      const sh = add(g, G('shell', () => new THREE.SphereGeometry(0.55, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)), A, 0, 0.25, -0.22);
      sh.scale.set(1, 1.1, 0.8); sh.rotation.x = -1.1;
      for (let i = 0; i < 5; i++) { const p = add(g, cyl(0.12, 0.12, 0.04, 6), mat(shade(ch.accent, 1.3)), Math.cos(i * 1.25) * 0.28, 0.42 + Math.sin(i * 1.25) * 0.2, -0.62, false); p.rotation.x = 1.1 - Math.PI / 2; }
      const band = add(head, torus(0.44, 0.06), mat(0x2f7bff), 0, 0.15, 0); band.rotation.x = Math.PI / 2 - 0.15;
      add(head, sphere(0.08, 10, 8), mat(0x2f7bff), -0.18, 0.18, -0.42);
      break;
    }
    case 'fantasma': {
      const hat = add(head, cone(0.28, 0.45, 18), mat(0x6a5acd), 0, 0.6, -0.05); hat.rotation.z = 0.25;
      add(head, sphere(0.06, 10, 8), mat(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: 0.8 }), 0.1, 0.82, -0.05, false);
      break;
    }
    case 'zorro': {
      for (const s of [1, -1]) {
        const e = add(head, cone(0.15, 0.36, 4), Hm, 0.27 * s, 0.45, -0.02); e.rotation.z = -0.35 * s; e.rotation.y = Math.PI / 4;
        const t = add(head, cone(0.07, 0.15, 4), mat(0x2a1a10), 0.33 * s, 0.6, -0.02); t.rotation.z = -0.35 * s; t.rotation.y = Math.PI / 4;
      }
      const mz = add(head, cone(0.22, 0.4, 18), A, 0, -0.14, 0.42); mz.rotation.x = Math.PI / 2; mz.scale.set(1.1, 1, 0.75);
      add(head, sphere(0.06, 10, 8), K, 0, -0.12, 0.64, false);
      for (const s of [1, -1]) add(head, sphere(0.12, 12, 8), A, 0.3 * s, -0.18, 0.25, false).scale.set(1, 0.7, 0.6);
      const tail = new THREE.Group(); tail.position.set(0, 0.15, -0.35); g.add(tail);
      const tl = add(tail, sphere(0.2, 16, 12), Hm, 0, 0.2, -0.2); tl.scale.set(0.8, 0.8, 1.8); tl.rotation.x = 0.64;
      const tip = add(tail, sphere(0.15, 12, 10), A, 0, 0.42, -0.5); tip.scale.set(0.85, 0.85, 1.2); tip.rotation.x = 0.64;
      break;
    }
  }
  // posiciones de las bocas según el personaje
  if (ch.acc === 'cuernos') { for (const m of [smile, grin, oh]) m.position.set(0, -0.24, 0.46); }
  if (ch.acc === 'orejas') { for (const m of [smile, grin, oh]) m.position.set(0, -0.22, 0.45); }
  if (ch.acc === 'zorro') { for (const m of [smile, grin, oh]) m.position.set(0, -0.26, 0.47); }
  if (ch.acc === 'lana') { for (const m of [smile, grin, oh]) m.position.z = 0.41; }

  // --- API de expresión ---
  let state = '', blink = false;
  const apply = () => {
    const eyesOpen = state === 'normal' || state === 'sorpresa';
    eyes.forEach((e) => { e.visible = eyesOpen; e.scale.y = blink && eyesOpen ? 0.12 : state === 'sorpresa' ? 1.25 : 1; });
    happyEyes.forEach((e) => { e.visible = state === 'feliz'; });
    dizzyEyes.forEach((e) => { e.visible = state === 'mareo'; });
    if (smile.userData.off) return;
    smile.visible = state === 'normal';
    grin.visible = state === 'feliz';
    oh.visible = state === 'mareo' || state === 'sorpresa';
  };
  const faceApi = {
    set(st) { if (st !== state) { state = st; apply(); } },
    blink(b) { if (b !== blink) { blink = b; apply(); } },
    look(x) { for (const p of pupils) if (p) p.position.x = x * 0.035; },
    dizzySpin(t) { dizzyEyes.forEach((d, i) => { d.rotation.z = t * (i ? -6 : 6); }); },
  };
  faceApi.set(opts.expr || 'normal');
  g.userData = { arms, head, face: faceApi };
  return g;
}
function mouthDisableFor(...ms) { for (const m of ms) { m.visible = false; m.userData.off = true; } }

// ============ fusión de piezas fijas ============
/**
 * Junta en una sola malla (por material) las piezas que nunca se mueven por separado dentro de cada grupo.
 * Cada kart pasa de ~90 mallas a ~25: muchas menos llamadas de dibujo con el mismo aspecto.
 * Los grupos animados (ruedas, brazos, cabeza) se conservan; la cara (ojos y bocas que cambian) no se toca.
 */
export function bakeStatic(node) {
  if (node.userData.noBake) return;
  for (const c of [...node.children]) if (!c.isMesh) bakeStatic(c);
  const buckets = new Map();
  for (const c of node.children) {
    if (!c.isMesh || !c.visible || c.userData.keep) continue;
    const key = c.material.uuid + (c.castShadow ? '|s' : '|n');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      g.morphAttributes = {};
      return g.applyMatrix4(m.matrix);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.castShadow = list[0].castShadow;
    for (const m of list) node.remove(m);
    node.add(mesh);
  }
}

// ============ kart completo ============
/** Kart completo (chasis + ruedas + piloto) para una combinación. */
export function makeKartMesh(buildIn) {
  const b = normBuild(buildIn);
  const ch = CHARACTERS[b.c];
  const root = new THREE.Group();
  const vis = new THREE.Group(); root.add(vis);
  const layout = makeChassis(vis, KARTS[b.k].id, paintColor(b), ch.accent === 0xffffff ? 0x333344 : ch.accent);
  // ruedas
  const wtype = WHEELS[b.w].id;
  const R = (wtype === 'pequenas' ? 0.31 : wtype === 'todoterreno' ? 0.46 : 0.4) * layout.wr;
  const wheels = [];
  for (const [x, z] of [[layout.front[0], layout.front[1]], [-layout.front[0], layout.front[1]], [layout.rear[0], layout.rear[1]], [-layout.rear[0], layout.rear[1]]]) {
    const rear = z < 0;
    const w = makeWheel(wtype, rear && KARTS[b.k].id === 'buggy' ? R * 1.12 : R);
    w.position.set(x, rear && KARTS[b.k].id === 'buggy' ? R * 1.12 : R, z); vis.add(w);
    wheels.push(w);
  }
  // piloto
  const drv = makeDriver(ch);
  const driver = new THREE.Group(); driver.position.set(0, layout.driverY, layout.driverZ); driver.add(drv); vis.add(driver);
  // escudo
  const shield = new THREE.Mesh(G('shield', () => new THREE.SphereGeometry(2.0, 24, 16)),
    new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.25, depthWrite: false }));
  shield.position.y = 1; shield.visible = false; root.add(shield);
  // sombra simple
  const blob = new THREE.Mesh(G('blob', () => new THREE.CircleGeometry(1.4, 20).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  blob.position.y = 0.03; root.add(blob);
  bakeStatic(vis);
  root.userData = { vis, wheels, shield, blob, driver, pilot: drv, face: drv.userData.face, arms: drv.userData.arms,
    blinkT: 1 + Math.random() * 3, lastPlace: -1, happyT: 0 };
  return root;
}

// ============ retratos y miniaturas ============
const PORTRAITS = new Map(), HAPPY = new Map(), KART_THUMBS = new Map(), WHEEL_THUMBS = new Map();
/** Imagen (dataURL) de la cara de cada personaje, generada con su propio modelo 3D. */
export function portrait(ci) { if (!PORTRAITS.size) renderThumbs(); return PORTRAITS.get(ci) || ''; }
/** Retrato celebrando (cara feliz y brazos arriba) para el podio. */
export function portraitHappy(ci) { if (!PORTRAITS.size) renderThumbs(); return HAPPY.get(ci) || PORTRAITS.get(ci) || ''; }
export function kartThumb(ki) { if (!PORTRAITS.size) renderThumbs(); return KART_THUMBS.get(ki) || ''; }
export function wheelThumb(wi) { if (!PORTRAITS.size) renderThumbs(); return WHEEL_THUMBS.get(wi) || ''; }

function renderThumbs() {
  let r;
  try {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 160;
    r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(160, 160, false);
    r.setClearColor(0x000000, 0);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    const lit = (sc) => {
      sc.add(new THREE.HemisphereLight(0xffffff, 0x6a6a8a, 1.6));
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1.5, 2.5, 3); sc.add(d);
      return sc;
    };
    const shot = (sc) => { r.render(sc, cam); return cv.toDataURL('image/png'); };
    CHARACTERS.forEach((ch, i) => {
      const sc = lit(new THREE.Scene());
      const drv = makeDriver(ch); sc.add(drv);
      cam.fov = 30; cam.updateProjectionMatrix();
      cam.position.set(0.42, 1.2, 2.15); cam.lookAt(0, 1.08, 0);
      PORTRAITS.set(i, shot(sc));
      // pose de victoria: más plano, brazos arriba y cara feliz
      drv.userData.face.set('feliz');
      for (const a of drv.userData.arms || []) a.rotation.x = -2.6;
      cam.fov = 34; cam.updateProjectionMatrix();
      cam.position.set(0.5, 1.15, 3.1); cam.lookAt(0, 0.95, 0);
      HAPPY.set(i, shot(sc));
    });
    KARTS.forEach((k, i) => {
      const sc = lit(new THREE.Scene());
      const m = makeKartMesh({ c: 0, k: i, w: 0, p: 1 }); m.userData.driver.visible = false; sc.add(m);
      cam.fov = 34; cam.updateProjectionMatrix();
      cam.position.set(3.5, 2.3, 3.5); cam.lookAt(0, 0.65, 0);
      KART_THUMBS.set(i, shot(sc));
    });
    WHEELS.forEach((w, i) => {
      const sc = lit(new THREE.Scene());
      const wh = makeWheel(w.id, w.id === 'pequenas' ? 0.31 : w.id === 'todoterreno' ? 0.46 : 0.4); sc.add(wh);
      cam.fov = 30; cam.updateProjectionMatrix();
      cam.position.set(1.9, 0.5, 0.9); cam.lookAt(0, 0, 0);
      WHEEL_THUMBS.set(i, shot(sc));
    });
  } catch (e) { console.warn('miniaturas', e); }
  finally { if (r) { r.dispose(); r.forceContextLoss?.(); } }
}
