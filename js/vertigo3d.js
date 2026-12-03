// Copa Vértigo (parte visual): acantilados bajo la pista, huecos, agua, plataformas que se hunden,
// géiseres, banderas de viento, grietas del hielo y el dron que te recoge cuando te caes.
// La lógica está en track.js / physics.js; aquí solo se dibuja y se anima.
import * as THREE from 'three';
import { edgeOf, zoneOfSample, platformDrop, platformIndex, geyserPhase, GEYSER_ERUPT, mod } from './track.js';
import { RESPAWN_TIME, RESPAWN_FALL } from './physics.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05, ...extra });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Agua: ondas claras sobre azul (se desplaza para simular la corriente). */
function waterTex(base, light) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = light; g.lineWidth = 3; g.globalAlpha = 0.55;
    for (let i = 0; i < 14; i++) {
      const y = (i * 37) % h, x = (i * 53) % w;
      g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x, y - 6, x + 20, y); g.stroke();
      g.beginPath(); g.moveTo(x - 20 + w, y); g.quadraticCurveTo(x + w, y - 6, x + 20 + w, y); g.stroke();
    }
  });
}

/** Cuadrilátero suelto (cara de un hueco o el final de una plataforma). */
function quad(a, b, c, d, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

/** Tramos seguidos de muestras que cumplen pred: [[k0, k1], ...] (k1 incluido). */
export function runs(N, pred) {
  const out = [];
  let k0 = -1;
  for (let k = 0; k <= N; k++) {
    const ok = k < N && pred(k);
    if (ok && k0 < 0) k0 = k;
    if (!ok && k0 >= 0) { out.push([k0, k - 1]); k0 = -1; }
  }
  // el circuito es cerrado: une el último tramo con el primero
  if (out.length > 1 && out[0][0] === 0 && out[out.length - 1][1] === N - 1) { const l = out.pop(); out[0] = [l[0] - N, out[0][1]]; }
  if (out.length === 1 && out[0][0] === 0 && out[0][1] === N - 1) out[0][1] = N;
  return out;
}

/** ¿Hay suelo fijo en la muestra k? (no es un hueco ni una plataforma móvil) */
export const fixedGround = (track, k) => { const z = zoneOfSample(track, track.samples[((k % track.N) + track.N) % track.N]); return !z || !(z.gap || z.platform); };
/** Hasta dónde llega el suelo de la pista por un lado: muro (wl) o borde sin muro (curva del arcén). */
export const outerEdge = (track, p, s) => (edgeOf(track, p, s) === 'wall' ? p.wl + 0.3 : p.hw + 1.3);

/**
 * Construye lo especial de la pista y devuelve un animador { update(race, dt, time, P) }.
 * kit = { scene, track, theme, strip, off, roadMat, curbMat, abyss }
 */
export function buildVertigo(kit) {
  const { scene, track, theme: T, strip, off } = kit;
  const { samples, N } = track;
  const S = (k) => samples[((k % N) + N) % N];
  const bottom = kit.abyss ? -90 : -0.05;
  const rock = std(T.cliff ?? 0x7a6a58, { side: THREE.DoubleSide, flatShading: true });
  const anim = { water: [], flood: null, platforms: [], geysers: [], holes: [], flags: [], drones: new Map() };

  // --- acantilados: paredes de roca bajo los bordes de la pista (y bajo las caras de los huecos) ---
  for (const s of [1, -1]) {
    for (const [k0, k1] of runs(N, (k) => fixedGround(track, k) && (samples[k].y > 0.3 || kit.abyss))) {
      const m = strip(track, k0, k1 + 1, (p) => { const a = off(p, s * outerEdge(track, p, s), 0.02); return [a, [a[0], bottom, a[2]]]; }, 6, rock);
      m.receiveShadow = true; scene.add(m);
    }
  }
  // fondo de la pista (se ve al caer o desde abajo)
  if (kit.abyss) for (const [k0, k1] of runs(N, (k) => fixedGround(track, k))) {
    const m = strip(track, k0, k1 + 1, (p) => [off(p, outerEdge(track, p, 1), -1.5), off(p, -outerEdge(track, p, -1), -1.5)], 8, rock);
    scene.add(m);
  }
  for (const z of track.zones) {
    if (!z.gap && !z.platform) continue;
    for (const [sv, dir] of [[z.s0 - track.step, 1], [z.s1, -1]]) {
      const p = track.sampleAt(sv), w = p.hw + 1.3, a = off(p, w, 0.02), b = off(p, -w, 0.02);
      const face = quad(a, b, [b[0], bottom, b[2]], [a[0], bottom, a[2]], rock);
      scene.add(face); void dir;
    }
  }

  // --- plataformas que se hunden: cada una es un grupo que sube y baja ---
  for (const z of track.zones) {
    if (!z.platform) continue;
    const n = z.platform.n || 3;
    for (let i = 0; i < n; i++) {
      const ks = []; for (let k = 0; k < N; k++) if (samples[k].zone === z.i && platformIndex(track, samples[k]) === i) ks.push(k);
      if (!ks.length) continue;
      // si la zona cruza la salida, los índices no son seguidos: se ordenan desde el principio de la zona
      ks.sort((a, b) => mod(samples[a].s - z.s0, track.length) - mod(samples[b].s - z.s0, track.length));
      const k0 = ks[0], k1 = k0 + ks.length - 1 - 1; // un hueco de una muestra entre plataformas
      const g = new THREE.Group();
      g.add(strip(track, k0, k1, (p) => [off(p, p.hw + 1.3, 0.03), off(p, -(p.hw + 1.3), 0.03)], 6, kit.platMat));
      for (const s of [1, -1]) g.add(strip(track, k0, k1, (p) => [off(p, s * (p.hw + 1.3), 0.03), off(p, s * (p.hw + 1.3), -2.2)], 4, rock));
      g.add(strip(track, k0, k1, (p) => [off(p, p.hw + 1.3, -2.2), off(p, -(p.hw + 1.3), -2.2)], 6, rock));
      for (const k of [k0, k1]) { const p = S(k), a = off(p, p.hw + 1.3, 0.03), b = off(p, -(p.hw + 1.3), 0.03); g.add(quad(a, b, [b[0], b[1] - 2.2, b[2]], [a[0], a[1] - 2.2, a[2]], rock)); }
      // luz de aviso en el centro
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40ff60 }));
      const pm = S(Math.round((k0 + k1) / 2)), lp = off(pm, pm.hw + 1.3, 0.6); lamp.position.set(lp[0], lp[1], lp[2]); g.add(lamp);
      g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      scene.add(g);
      anim.platforms.push({ g, p: pm, lamp });
    }
  }

  // --- agua: poco profunda (encima de la pista), crecida de la vuelta final y río profundo a los lados ---
  const wtex = waterTex(T.water ? '#' + T.water.toString(16).padStart(6, '0') : '#2b8fd0', '#bfe8ff');
  const shallowMat = new THREE.MeshStandardMaterial({ map: wtex, transparent: true, opacity: 0.6, roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const deepMat = new THREE.MeshStandardMaterial({ map: wtex, color: 0xc0d8ff, roughness: 0.2, metalness: 0.2, side: THREE.DoubleSide });
  anim.wtex = wtex;
  for (const z of track.zones) {
    const flood = !!z.final?.water;
    if (!z.water && !flood) continue;
    const ks = runs(N, (k) => samples[k].zone === z.i);
    for (const [k0, k1] of ks) {
      const m = strip(track, k0, k1 + 1, (p) => [off(p, p.hw + 1.3, 0.14), off(p, -(p.hw + 1.3), 0.14)], 10, flood && !z.water ? shallowMat.clone() : shallowMat);
      m.renderOrder = 2; scene.add(m);
      if (flood && !z.water) { m.visible = false; anim.water.push({ m, flood: true }); }
    }
  }
  for (const s of [1, -1]) {
    for (const [k0, k1] of runs(N, (k) => edgeOf(track, samples[k], s) === 'water')) {
      const m = strip(track, k0, k1 + 1, (p) => [off(p, s * (p.hw + 1.3), -1.4), off(p, s * (p.hw + 45), -1.4)], 10, deepMat);
      m.receiveShadow = true; scene.add(m);
    }
  }

  // --- géiseres: boca de roca + columna de agua ---
  const ventG = new THREE.TorusGeometry(1.6, 0.45, 8, 16).rotateX(Math.PI / 2);
  const colG = new THREE.CylinderGeometry(1.1, 1.6, 1, 14, 1, true).translate(0, 0.5, 0);
  const colM = new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.75, roughness: 0.1, emissive: 0x6ab8ff, emissiveIntensity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  for (const g of track.geysers) {
    const vent = new THREE.Mesh(ventG, rock); vent.position.set(g.x, g.y + 0.1, g.z); scene.add(vent);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fdcff }));
    pool.position.set(g.x, g.y + 0.08, g.z); scene.add(pool);
    const col = new THREE.Mesh(colG, colM); col.position.set(g.x, g.y, g.z); col.visible = false; scene.add(col);
    anim.geysers.push({ g, col, pool });
  }

  // --- grietas del hielo (vuelta final) ---
  const holeM = new THREE.MeshBasicMaterial({ color: 0x0a2a4a });
  const crackM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.9 });
  for (const h of track.holes) {
    const g = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.CircleGeometry(h.r, 18).rotateX(-Math.PI / 2), holeM); hole.position.y = 0.07;
    const ring = new THREE.Mesh(new THREE.RingGeometry(h.r, h.r + 0.6, 18).rotateX(-Math.PI / 2), crackM); ring.position.y = 0.08;
    g.add(hole, ring); g.position.set(h.x, h.y, h.z); g.visible = false; scene.add(g);
    anim.holes.push(g);
  }

  // --- banderas de viento en los bordes ---
  const poleG = new THREE.CylinderGeometry(0.08, 0.08, 4, 6).translate(0, 2, 0);
  const flagG = new THREE.PlaneGeometry(1.8, 1).translate(0.9, 0, 0);
  const flagM = new THREE.MeshStandardMaterial({ color: 0xff4040, side: THREE.DoubleSide });
  for (const z of track.zones) {
    if (!z.wind) continue;
    const len = mod(z.s1 - z.s0, track.length);
    for (let d = 8; d < len; d += 28) for (const s of [1, -1]) {
      const p = track.sampleAt(z.s0 + d), b = off(p, s * (p.hw + 0.8), 0);
      const pole = new THREE.Mesh(poleG, std(0xdddddd)); pole.position.set(b[0], b[1], b[2]); scene.add(pole);
      const flag = new THREE.Mesh(flagG, flagM); flag.position.set(b[0], b[1] + 3.4, b[2]); scene.add(flag);
      anim.flags.push({ flag, z, p });
    }
  }

  anim.update = (race, dt, time, P, views) => {
    const t = track.clock || 0;
    wtex.offset.y = -time * 0.35; wtex.offset.x = Math.sin(time * 0.6) * 0.05;
    for (const pl of anim.platforms) {
      const d = platformDrop(track, pl.p, t);
      pl.g.position.y = d;
      // aviso: amarilla un momento antes de hundirse, roja mientras está abajo
      const soon = platformDrop(track, pl.p, t + 0.8) < 0;
      pl.lamp.material.color.setHex(d < -0.5 ? 0xff3030 : soon ? (Math.sin(time * 20) > 0 ? 0xffd030 : 0x553300) : 0x40ff60);
    }
    for (const w of anim.water) if (w.flood) { w.m.visible = track.finalOn; }
    for (const h of anim.holes) h.visible = track.finalOn;
    for (const e of anim.geysers) {
      const ph = geyserPhase(e.g, t);
      const on = ph < GEYSER_ERUPT;
      e.col.visible = on;
      if (on) { const f = ph / GEYSER_ERUPT; e.col.scale.set(1, 10 * Math.sin(Math.PI * Math.min(1, f * 1.4)) + 0.5, 1); }
      if (on && Math.random() < 0.8) P.emit(e.g.x + (Math.random() - 0.5) * 2, e.g.y + 2 + Math.random() * 8, e.g.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, 4 + Math.random() * 6, (Math.random() - 0.5) * 6, 0xe8f8ff, 0.6);
      else if (ph > 0.78 && Math.random() < 0.5) P.emit(e.g.x + (Math.random() - 0.5) * 2, e.g.y + 0.3, e.g.z + (Math.random() - 0.5) * 2, 0, 2 + Math.random() * 2, 0, 0xcfefff, 0.4); // aviso: burbujas
    }
    for (const f of anim.flags) {
      const g = Math.max(0, Math.sin(2 * Math.PI * t / (f.z.wind.period || 5))) ** 2, dir = Math.sign(f.z.wind.f);
      f.flag.rotation.y = f.p.heading + (dir > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.sin(time * (4 + g * 10)) * (0.5 - g * 0.4);
      f.flag.scale.y = 1 - g * 0.3;
      if (g > 0.5 && Math.random() < 0.05) P.emit(f.flag.position.x, f.flag.position.y - 2, f.flag.position.z, f.p.nx * f.z.wind.f * 3, 0, f.p.nz * f.z.wind.f * 3, 0xffffff, 0.5);
    }
    void views; void dt;
  };
  return anim;
}

/** Dron que recoge al kart caído (un cuerpo con cuatro hélices y un cable). */
export function makeDrone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 1.4), std(0xffc21a, { roughness: 0.4, metalness: 0.3 }));
  g.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40e0ff })); eye.position.set(0, -0.1, 0.72); g.add(eye);
  const rotors = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 1.3), std(0x333344)); arm.position.set(x * 0.7, 0.1, z * 0.7); arm.rotation.y = Math.atan2(x, z); g.add(arm);
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.18), new THREE.MeshBasicMaterial({ color: 0xe0e0e0, transparent: true, opacity: 0.7 }));
    r.position.set(x * 1.05, 0.28, z * 1.05); g.add(r); rotors.push(r);
  }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5).translate(0, -0.5, 0), std(0x222222)); g.add(cable);
  g.userData = { rotors, cable, light: eye };
  return g;
}

/** Coloca el dron de un kart según su reaparición (lo trae volando y lo suelta). */
export function updateDrone(u, k, time) {
  const on = k.respawn > 0 && RESPAWN_TIME - k.respawn > RESPAWN_FALL - 0.35;
  if (!on) { if (u.drone) u.drone.visible = false; return; }
  if (!u.drone) return 'make';
  const d = u.drone, e = RESPAWN_TIME - k.respawn;
  d.visible = true;
  // llega desde arriba justo cuando el kart deja de caer
  const arrive = Math.max(0, Math.min(1, (e - (RESPAWN_FALL - 0.35)) / 0.35));
  d.position.set(0, 2.6 + (1 - arrive) * 8, 0);
  d.userData.cable.scale.y = 2.1;
  for (const r of d.userData.rotors) r.rotation.y = time * 40;
  d.userData.light.material.color.setHex(Math.sin(time * 12) > 0 ? 0x40e0ff : 0xffffff);
  return null;
}
