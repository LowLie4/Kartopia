// Kartopía — bucle principal, menús y HUD (1 jugador o 2 en pantalla dividida).
import { TRACKS, TRACK_ORDER, CUPS, buildTrack, wrapAngle } from './track.js';
import { createRace, updateRace, standings, GHOST_HZ, CUP_POINTS, ITEM_INFO, ITEM_IDS, DIRECTIONAL, STAR_TIME, INK_TIME, FREEZE_TIME, MAGNET_TIME, GHOST_TIME, tickItemTimers } from './race.js';
import { aiControl, rubberBand } from './ai.js';
import { CHARACTERS, KARTS, WHEELS, PAINTS, STAT_KEYS, STAT_MAX, normBuild, signatureBuild, randomBuild, buildPoints, buildStats, paintColor } from './garage.js';
import { portrait, portraitHappy, kartThumb, wheelThumb } from './models.js';
import { GameRenderer, KartPreview } from './render.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Net, netAvailable } from './net.js';
import { encodeSnap, encodePose, applyPose, applyHostFields, applyInterpolated, SnapBuffer, PoseBuffer, NET_EVENTS, PROJ_TYPES } from './online.js';
import { account } from './account.js';
import { MissionTracker } from './missions.js';
import { ICONS, fillIcons } from './icons.js';
import { VERSION, CHANGELOG } from './version.js';
import { CONTROL_TABS, renderControls, quickHelp } from './controls.js';
import { SHOP_TABS, priceOf, fixBuild, randomOwnedBuild, raceReward } from './shop.js';
import { updateDraft, stepKart, MAX_COINS, DRAFT_TIME, startCheck, applyStart } from './physics.js';
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const $ = (id) => document.getElementById(id);
const audio = new GameAudio();
const input = new Input();
const gfx = new GameRenderer($('game'));
const preview = new KartPreview($('preview'));
const lpreview = new KartPreview($('lpreview'));
const spreview = new KartPreview($('spreview'));

const DIFFS = [
  { id: 'facil', name: 'Fácil', skill: [0.84, 0.9] },
  { id: 'normal', name: 'Normal', skill: [0.91, 0.96] },
  { id: 'dificil', name: 'Difícil', skill: [0.97, 1.02] },
];
const MODES = [{ id: 'copa', name: 'Copa Arcoíris (3 carreras)', ico: 'trophy' }, { id: 'copa2', name: 'Copa Estrella (3 carreras)', ico: 'star' },
  { id: 'copa3', name: 'Copa Trueno (3 carreras)', ico: 'bolt' }, { id: 'carrera', name: 'Carrera rápida', ico: 'flag' }, { id: 'crono', name: 'Contrarreloj', ico: 'stopwatch' }];
const ONLINE_MODES = () => MODES.filter((m) => m.id !== 'crono');
const isCrono = () => S.mode === 'crono' && !S.online;
/** Empieza una copa (si el modo es una copa) o una carrera suelta. */
function beginMode(mode, trackId) {
  const cup = CUPS.find((c) => c.id === mode);
  if (cup) { S.cup = { points: new Map(), idx: 0, tracks: cup.tracks, name: cup.name }; startRace(cup.tracks[0]); }
  else { S.cup = null; startRace(trackId); }
}
const PCOLORS = ['#ffd23f', '#22d3ee'];
const PNAMES = ['J1', 'J2'];

const S = {
  screen: 'title', mode: 'copa', diff: 1, players: 1, builds: [loadBuild(0), loadBuild(1)], picking: 0, gtab: 'c', trackId: 'playa',
  cup: null, race: null, track: null, paused: false, resultsShown: false, humanIds: [0],
  online: null, // { net, role:'host'|'client', code, lobby, myPid, myId, ... }
};
const MAX_ONLINE = 5;

// ---------------- garaje (personaje + kart + ruedas + pintura) ----------------
function loadBuild(p) {
  let b = null;
  try { const v = JSON.parse(localStorage.getItem('kartopia.build.' + p)); if (v) b = normBuild(v); } catch { /* sin almacenamiento */ }
  return b || signatureBuild(p); // las piezas no desbloqueadas se corrigen al cargar la cuenta (fixOwnedBuilds)
}
function owns(key) { return account.owns(key); }
function saveBuild(p, b) { try { localStorage.setItem('kartopia.build.' + p, JSON.stringify(b)); } catch { /* sin almacenamiento */ } }

/** Imagen de la cara de un personaje (para listas y marcadores). */
function faceImg(ci, size = 22) {
  const im = document.createElement('img'); im.className = 'face'; im.src = portrait(ci) || ''; im.alt = '';
  im.width = size; im.height = size; im.style.width = im.style.height = size + 'px';
  return im;
}

const GTABS = [['c', 'Personaje', 'user'], ['k', 'Kart', 'kart'], ['w', 'Ruedas', 'wheel'], ['p', 'Color', 'palette']];
/**
 * Selector de combinación con pestañas. state = {tab}; onChange(build) se llama con la nueva combinación.
 */
function renderGarage(tabsEl, gridEl, build, state, onChange, locked = false) {
  const keep = gridEl.dataset.tab === state.tab ? gridEl.scrollLeft : null; // al elegir, el carrusel no vuelve al principio
  tabsEl.innerHTML = ''; gridEl.innerHTML = '';
  for (const [id, name, ic] of GTABS) {
    const t = document.createElement('div'); t.className = 'gtab' + (state.tab === id ? ' sel' : ''); t.innerHTML = ICONS[ic]; t.append(name);
    t.onclick = () => { click(); state.tab = id; renderGarage(tabsEl, gridEl, build, state, onChange, locked); };
    tabsEl.appendChild(t);
  }
  const dice = document.createElement('div'); dice.className = 'gtab dice' + (locked ? ' off' : ''); dice.innerHTML = ICONS.dice; dice.append('Aleatorio'); dice.title = 'Combinación aleatoria';
  dice.onclick = () => { if (locked) return; click(); onChange(randomOwnedBuild(owns)); };
  tabsEl.appendChild(dice);
  const card = (selected, onPick, key) => {
    const own = owns(key);
    const d = document.createElement('div'); d.className = 'gcard' + (selected ? ' sel' : '') + (locked && !selected ? ' taken' : '') + (own ? '' : ' locked');
    d.style.setProperty('--i', gridEl.children.length);
    if (!own) { const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = priceOf(key); d.appendChild(pr); }
    d.onclick = () => { if (locked) return; click(); if (own) onPick(); else buyInGarage(d, gridEl, key, onPick); };
    gridEl.appendChild(d); return d;
  };
  const sub = (d, txt) => { const sm = document.createElement('small'); sm.textContent = txt; d.appendChild(sm); };
  const label = (d, txt) => { const b = document.createElement('b'); b.textContent = txt; d.appendChild(b); };
  const img = (d, src) => { const im = document.createElement('img'); im.src = src; im.alt = ''; d.appendChild(im); };
  gridEl.className = 'ggrid' + (state.tab === 'p' ? ' paints' : '');
  if (state.tab === 'c') CHARACTERS.forEach((c, i) => {
    const d = card(build.c === i, () => onChange({ ...build, c: i }), 'c:' + i);
    img(d, portrait(i)); label(d, c.name); sub(d, c.weight);
  });
  if (state.tab === 'k') KARTS.forEach((k, i) => {
    const d = card(build.k === i, () => onChange({ ...build, k: i }), 'k:' + i);
    img(d, kartThumb(i)); label(d, k.name); sub(d, k.desc);
  });
  if (state.tab === 'w') WHEELS.forEach((w, i) => {
    const d = card(build.w === i, () => onChange({ ...build, w: i }), 'w:' + i);
    img(d, wheelThumb(i)); label(d, w.name); sub(d, w.desc);
  });
  if (state.tab === 'p') PAINTS.forEach((pt, i) => {
    const d = card(build.p === i, () => onChange({ ...build, p: i }), 'p:' + i);
    const sw = document.createElement('div'); sw.className = 'swatch';
    sw.style.background = pt.c == null ? `conic-gradient(${hex(CHARACTERS[build.c].body)} 0 50%, ${hex(CHARACTERS[build.c].head)} 0)` : hex(pt.c);
    d.appendChild(sw); label(d, pt.name);
  });
  carouselAfterRender(gridEl, keep, state.tab);
}
/** Carrusel de 2 filas con flechas (si la rejilla está dentro de un .carousel). */
function carouselAfterRender(grid, keep, tab) {
  const car = grid.parentElement;
  if (!car?.classList.contains('carousel')) return;
  if (!car._arrows) {
    const mk = (cls, ic, dir) => {
      const a = document.createElement('div'); a.className = 'arr ' + cls; a.innerHTML = ICONS[ic];
      a.onclick = () => { click(); grid.scrollBy({ left: dir * grid.clientWidth * 0.75, behavior: 'smooth' }); };
      car.appendChild(a); return a;
    };
    car._arrows = [mk('l', 'chevL', -1), mk('r', 'chevR', 1)];
    grid.addEventListener('scroll', () => updateArrows(grid), { passive: true });
    window.addEventListener('resize', () => updateArrows(grid));
  }
  grid.dataset.tab = tab;
  grid.style.scrollBehavior = 'auto';
  if (keep != null) grid.scrollLeft = keep;
  else { const sel = grid.querySelector('.sel'); grid.scrollLeft = sel ? Math.max(0, sel.offsetLeft - grid.clientWidth / 2 + sel.offsetWidth / 2) : 0; }
  grid.style.scrollBehavior = '';
  requestAnimationFrame(() => updateArrows(grid));
}
function updateArrows(grid) {
  const [l, r] = grid.parentElement._arrows || [];
  if (!l) return;
  l.classList.toggle('off', grid.scrollLeft < 4);
  r.classList.toggle('off', grid.scrollLeft + grid.clientWidth > grid.scrollWidth - 4);
}
/** Comprar desde el garaje: primer clic pide confirmación, el segundo compra. */
function buyInGarage(d, gridEl, key, onPick) {
  for (const o of gridEl.querySelectorAll('.confirm, .cant')) if (o !== d) o.classList.remove('confirm', 'cant');
  if (account.coins < priceOf(key)) { d.classList.add('cant'); audio.sfx('driftCancel'); setTimeout(() => d.classList.remove('cant'), 1400); return; }
  if (!d.classList.contains('confirm')) { d.classList.add('confirm'); return; }
  d.classList.remove('confirm');
  account.buy(key).then(() => { audio.sfx('coin'); onPick(); }).catch((e) => { d.classList.add('cant'); d.title = e.message; flashToast(e.message); });
}
function flashToast(text) {
  const f = $('toast');
  f.textContent = text; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
const tracksBuilt = {};
const getTrack = (id) => (tracksBuilt[id] ||= buildTrack(TRACKS[id]));

function show(id) {
  for (const s of document.querySelectorAll('.screen')) {
    const on = s.id === id;
    if (on && !s.classList.contains('on')) { // al abrir: animación de entrada (solo una vez, no al cambiar de opción)
      s.classList.add('enter'); clearTimeout(s._enterT); s._enterT = setTimeout(() => s.classList.remove('enter'), 1400);
    }
    s.classList.toggle('on', on);
  }
  S.screen = id;
  fillIcons();
}
/** Cambia el texto de un botón sin borrar su icono. */
function setLabel(el, text) {
  for (const n of [...el.childNodes]) if (n.nodeType === 3) n.remove();
  el.appendChild(document.createTextNode(text));
}
function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const ord = (n) => `${n}º`;
function click() { audio.init(); audio.sfx('click'); }
const humanIdx = (id) => S.humanIds.indexOf(id);

// ---------------- menú ----------------
function opt(parent, text, selected, onClick, cls = 'sel', ico = null) {
  const d = document.createElement('div'); d.className = 'opt' + (selected ? ' ' + cls : '');
  d.style.setProperty('--i', parent.children.length);
  if (ico && ICONS[ico]) d.insertAdjacentHTML('beforeend', ICONS[ico]);
  const m = /^(.*?)\s*\((.+)\)$/.exec(text); // «Copa Estrella (3 carreras)» → título + subtítulo
  const t = document.createElement('span'); t.textContent = m ? m[1] : text;
  if (m) { const sm = document.createElement('small'); sm.textContent = `(${m[2]})`; t.appendChild(sm); }
  d.appendChild(t);
  d.onclick = () => { click(); onClick(); }; parent.appendChild(d); return d;
}

function buildSetup() {
  const modes = $('modes'); modes.innerHTML = '';
  MODES.forEach((m) => opt(modes, m.name, S.mode === m.id, () => { S.mode = m.id; buildSetup(); }, 'sel', m.ico));
  if (isCrono()) { S.players = 1; S.picking = 0; }
  for (const id of ['players', 'diffs']) { $(id).style.display = isCrono() ? 'none' : ''; $(id).previousElementSibling.style.display = isCrono() ? 'none' : ''; }
  const pl = $('players'); pl.innerHTML = '';
  [[1, '1 jugador', 'person'], [2, '2 jugadores · pantalla dividida', 'people']].forEach(([n, t, ic]) => opt(pl, t, S.players === n, () => { S.players = n; S.picking = 0; buildSetup(); }, 'sel', ic));
  const diffs = $('diffs'); diffs.innerHTML = '';
  DIFFS.forEach((m, i) => opt(diffs, m.name, S.diff === i, () => { S.diff = i; buildSetup(); }));

  const pk = $('picker'); pk.innerHTML = '';
  pk.style.display = S.players === 2 ? '' : 'none';
  if (S.players === 2) {
    opt(pk, 'Kart del Jugador 1 (WASD)', S.picking === 0, () => { S.picking = 0; buildSetup(); });
    opt(pk, 'Kart del Jugador 2 (flechas)', S.picking === 1, () => { S.picking = 1; buildSetup(); }, 'p2sel');
  }
  const gstate = { get tab() { return S.gtab; }, set tab(v) { S.gtab = v; } };
  renderGarage($('gtabs'), $('ggrid'), S.builds[S.picking], gstate, (b) => {
    S.builds[S.picking] = normBuild(b); saveBuild(S.picking, S.builds[S.picking]); buildSetup();
  });
  $('trackSec').style.display = S.mode === 'carrera' || isCrono() ? '' : 'none';
  renderCronoSetup();
  const tr = $('tracks'); tr.innerHTML = '';
  TRACK_ORDER.forEach((id) => {
    const t = getTrack(id);
    const d = trackCard(id, t, S.trackId === id); d.style.setProperty('--i', tr.children.length);
    d.onclick = () => { click(); S.trackId = id; buildSetup(); }; tr.appendChild(d);
  });
  const b = S.builds[S.picking];
  $('cname').textContent = (S.players === 2 ? `${PNAMES[S.picking]} · ` : '') + CHARACTERS[b.c].name + ' · ' + KARTS[b.k].name;
  $('cname').style.color = S.players === 2 ? PCOLORS[S.picking] : '';
  $('cdesc').textContent = `${CHARACTERS[b.c].desc} (${CHARACTERS[b.c].weight}) · ruedas ${WHEELS[b.w].name.toLowerCase()}`;
  const face = portrait(b.c); if (face && $('cface').src !== face) $('cface').src = face;
  preview.set(b);
  renderStats($('stats'), b);
  $('ctrlHelp').innerHTML = quickHelp(S.players) + '<div class="qrow"><a href="#" data-ctl="1">Ver todos los controles</a></div>';
  $('ctrlHelp').querySelector('[data-ctl]').onclick = (e) => { e.preventDefault(); click(); openControls(S.players === 2 ? 'duo' : 'kb'); };
}

/**
 * Tarjeta de circuito para la selección: si existe assets/tracks/<id>.jpg se muestra la imagen
 * (con la silueta pequeña en una esquina); si no, solo la silueta.
 */
const TRACK_IMG = {}; // id -> 'ok' | 'no' (para no pedir otra vez una imagen que no existe)
function trackCard(id, t, sel) {
  const d = document.createElement('div'); d.className = 'trk' + (sel ? ' sel' : '');
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 110; drawTrackThumb(cv, t);
  d.appendChild(cv); d.appendChild(document.createTextNode(t.def.name));
  if (TRACK_IMG[id] !== 'no') {
    const img = new Image(); img.alt = ''; img.decoding = 'async';
    const ok = () => { TRACK_IMG[id] = 'ok'; d.classList.add('hasimg'); d.insertBefore(img, cv); };
    img.onload = ok; img.onerror = () => { TRACK_IMG[id] = 'no'; };
    img.src = `assets/tracks/${id}.jpg`;
    if (img.complete && img.naturalWidth) { img.onload = null; ok(); }
  }
  return d;
}

function drawTrackThumb(cv, t, opts = {}) {
  const g = cv.getContext('2d');
  const { samples } = t;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of samples) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const pad = opts.pad ?? 12;
  const sc = Math.min((cv.width - pad * 2) / (maxX - minX), (cv.height - pad * 2) / (maxZ - minZ));
  const ox = (cv.width - (maxX - minX) * sc) / 2, oz = (cv.height - (maxZ - minZ) * sc) / 2;
  const tf = (x, z) => [ox + (maxX - x) * sc, oz + (z - minZ) * sc];
  g.clearRect(0, 0, cv.width, cv.height);
  g.lineJoin = 'round';
  g.beginPath();
  samples.forEach((p, i) => { const [x, y] = tf(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.closePath();
  g.strokeStyle = opts.outline || '#ffffff'; g.lineWidth = opts.w ? opts.w + 4 : 8; g.stroke();
  g.strokeStyle = opts.fill || '#ff2f86'; g.lineWidth = opts.w || 4; g.stroke();
  return tf;
}

$('btnPlay').onclick = () => { click(); buildSetup(); show('setup'); };
$('btnBack').onclick = () => { click(); show('title'); };
$('btnStart').onclick = () => {
  click();
  beginMode(S.mode, S.trackId);
};
$('btnResume').onclick = () => { click(); setPaused(false); };
$('btnRestart').onclick = () => { click(); setPaused(false); startRace(S.track.def.id); };
$('btnQuit').onclick = () => { click(); if (S.online) leaveOnline(); else quitToMenu(); };
$('btnMenu').onclick = () => {
  click();
  if (!S.online) quitToMenu();
  else if (S.online.role === 'host') backToLobby();
  else leaveOnline();
};

function quitToMenu() {
  S.paused = false; S.race = null; audio.stopMusic(); audio.engine(0, false, false);
  $('hud').classList.remove('on'); input.enabled = false;
  buildSetup(); show('setup');
}

// ---------------- carrera ----------------
let racersDef = null;
/** Corredores de la IA: personajes distintos a los humanos si es posible, cada uno con su kart típico. */
function aiRacers(humanBuilds, count, firstId, diff) {
  const [lo, hi] = DIFFS[diff].skill;
  const usedC = new Set(humanBuilds.map((b) => b.c));
  const pool = CHARACTERS.map((_, i) => i).filter((i) => !usedC.has(i)).sort(() => Math.random() - 0.5);
  while (pool.length < count) pool.push(Math.floor(Math.random() * CHARACTERS.length));
  return pool.slice(0, count).map((ci, i) => {
    const build = signatureBuild(ci);
    return { id: firstId + i, name: CHARACTERS[ci].name, build, char: CHARACTERS[ci], stats: buildStats(build), color: paintColor(build),
      isPlayer: false, skill: lo + (hi - lo) * (i / Math.max(1, count - 1)) };
  });
}
function racerFromBuild(base, buildIn) {
  const build = normBuild(buildIn);
  return { ...base, build, char: CHARACTERS[build.c], stats: buildStats(build), color: paintColor(build) };
}
const GRID_SIZE = 8;

function makeRacers() {
  if (S.cup && S.cup.racers) return S.cup.racers;
  if (isCrono()) return [racerFromBuild({ id: 0, name: CHARACTERS[S.builds[0].c].name, isPlayer: true, skill: 1, pnum: 0 }, S.builds[0])];
  if (S.online) return makeOnlineRacers();
  const n = S.players;
  const humans = S.builds.slice(0, n).map((b, p) => racerFromBuild({ id: p, name: CHARACTERS[b.c].name, isPlayer: true, skill: 1, pnum: p }, b));
  const ais = aiRacers(humans.map((h) => h.build), GRID_SIZE - n, n, S.diff);
  // los humanos salen al final de la parrilla en la primera carrera
  const grid = [...ais, ...humans];
  if (S.cup) S.cup.racers = grid;
  return grid;
}

function makeOnlineRacers() {
  const L = S.online.lobby;
  const humans = L.players.map((pl, i) => racerFromBuild({ id: i, name: pl.name, isPlayer: true, skill: 1,
    pid: pl.pid, remote: pl.pid !== 'host', label: pl.pid !== 'host' ? pl.name : undefined }, pl.build));
  const ais = aiRacers(humans.map((h) => h.build), Math.max(0, GRID_SIZE - humans.length), humans.length, L.diff);
  const grid = [...ais, ...humans];
  if (S.cup) S.cup.racers = grid;
  return grid;
}

const STAT_ICO = { spd: 'gauge', acc: 'bolt', han: 'steer', wgt: 'weight', off: 'mountain' };
function renderStats(el, build) {
  const P = buildPoints(build);
  el.innerHTML = '';
  for (const [k, label] of STAT_KEYS) {
    const row = document.createElement('div'); row.className = 'stat';
    const sp = document.createElement('span'); sp.innerHTML = ICONS[STAT_ICO[k]] || ''; sp.append(label); row.appendChild(sp);
    const bar = document.createElement('div'); bar.className = 'bar';
    for (let i = 1; i <= STAT_MAX; i++) { const e = document.createElement('i'); if (i <= P[k]) e.className = 'on'; bar.appendChild(e); }
    row.appendChild(bar); el.appendChild(row);
  }
  const tb = KARTS[normBuild(build).k].turbo;
  if (tb) { const n = document.createElement('div'); n.className = 'statnote'; n.textContent = `🚀 Turbos un ${Math.round((tb - 1) * 100)} % más largos`; el.appendChild(n); }
  const dr = CHARACTERS[normBuild(build).c].drift;
  if (dr) { const n = document.createElement('div'); n.className = 'statnote'; n.textContent = `🌀 Carga el derrape un ${Math.round((dr - 1) * 100)} % más rápido`; el.appendChild(n); }
}

function buildHUD(n) {
  const wrap = $('phuds'); wrap.innerHTML = '';
  S.hud = [];
  for (let p = 0; p < n; p++) {
    const d = document.createElement('div');
    d.className = 'phud' + (n > 1 ? ` half p${p}` : '');
    d.innerHTML = '<div class="lap"></div><div class="tag"></div><div class="time"></div><div class="itembox"></div><div class="itemname"></div>' +
      '<canvas class="minimap" width="400" height="400"></canvas><div class="coins"></div><div class="speed"></div><div class="pos"></div><div class="msg"></div><div class="rank"></div><div class="ink"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="warn"><b class="arrow">▲</b><span>🚀 ¡MISIL!</span><small></small></div><div class="draftbar"><i></i></div><div class="spec"></div>' +
      '<div class="laptime"></div><div class="feed"></div><div class="speedfx"></div><div class="startq">Acelera cuando se encienda la 2ª luz → ¡turbo de salida! (antes, se ahoga el motor)</div>';
    wrap.appendChild(d);
    const q = (c) => d.querySelector('.' + c);
    const h = { el: d, lap: q('lap'), tag: q('tag'), time: q('time'), item: q('itembox'), itemname: q('itemname'), mm: q('minimap'),
      speed: q('speed'), pos: q('pos'), msg: q('msg'), rank: q('rank'), ink: q('ink'), warn: q('warn'), warnArrow: q('arrow'), warnDist: q('warn').querySelector('small'),
      draft: q('draftbar'), laptime: q('laptime'), feed: q('feed'), speedfx: q('speedfx'), startq: q('startq'), lapStart: 0, lastLap: 0, bestLap: 0, shownPos: -1, draftFill: q('draftbar').querySelector('i'), spec: q('spec'), warnBeep: 0, rankKey: '', coins: q('coins'), lastCoins: -1, msgT: 0, lastIcon: '' };
    if (n > 1) { h.tag.textContent = `JUGADOR ${p + 1}`; h.tag.style.background = PCOLORS[p]; h.tag.style.color = '#14102a'; }
    else h.tag.style.display = 'none';
    S.hud.push(h);
  }
  $('help').textContent = n > 1
    ? 'J1: WASD · Espacio derrape · E objeto ▲ · Q objeto ▼   |   J2: flechas · Shift dcho. derrape · Enter objeto ▲ · - objeto ▼   |   Esc pausa · M silencio'
    : 'Flechas/WASD conducir · Espacio derrapar · E lanzar objeto adelante · X atrás · Esc pausa · M silencio';
}

function startRace(trackId) {
  const track = getTrack(trackId);
  S.track = track;
  let racers = makeRacers();
  if (S.cup && S.cup.idx > 0) {
    // parrilla: en el orden en que acabasteis la carrera anterior (el ganador sale el primero)
    const prev = S.cup.lastOrder || [];
    const at = (id) => { const i = prev.indexOf(id); return i < 0 ? 99 : i; };
    racers = [...racers].sort((a, b) => at(a.id) - at(b.id));
  }
  racersDef = racers;
  S.humanIds = S.online ? [0] : racers.filter((r) => r.isPlayer).map((r) => r.id).sort((a, b) => a - b);
  S.race = createRace(track, racers, Math.random, { timeTrial: isCrono() });
  if (S.race.timeTrial) loadGhosts(S.race);
  if (S.online) {
    S.online.poses = new Map(); S.online.uses = new Map(); S.online.evBuf = []; S.online.lastSnap = 0;
    S.online.seen = new Map(racers.filter((r) => r.remote).map((r) => [r.pid, performance.now() + 4000]));
    S.online.startMsg = { t: 'start', trackId, racers: racers.map((r) => ({ id: r.id, name: r.name, build: r.build,
      isPlayer: r.isPlayer, pid: r.pid, skill: r.skill })) };
    S.online.net.broadcast(S.online.startMsg);
  }
  gfx.setViews(S.humanIds);
  gfx.buildWorld(track, CHARACTERS);
  gfx.resetCamera(S.race);
  S.resultsShown = false; S.paused = false;
  buildHUD(S.humanIds.length);
  for (const e of document.querySelectorAll('.phud')) e.classList.toggle('tt', !!S.race.timeTrial);
  show('none');
  $('hud').classList.add('on');
  input.enabled = true;
  audio.init();
  audio.startMusic(TRACK_ORDER.indexOf(trackId));
  // mini-mapa estático
  S.mmBase = document.createElement('canvas'); S.mmBase.width = 400; S.mmBase.height = 400;
  S.mmTf = drawTrackThumb(S.mmBase, track, { pad: 30, w: 10, fill: '#ffffffcc', outline: '#0009' });
  flashMsg(track.def.name, 2.2);
}

function setPaused(p) {
  if (!S.race) return;
  S.paused = p;
  $('pauseNote').style.display = S.online ? '' : 'none';
  $('btnRestart').style.display = S.online && S.online.role === 'client' ? 'none' : '';
  if (p) { show('pause'); if (!S.online) audio.engine(0, false, false); } else show('none');
}

/** Mensaje grande. who: índice de jugador humano, o undefined para todos. */
function flashMsg(text, t = 1.4, who) {
  (S.hud || []).forEach((h, i) => {
    if (who != null && who !== i) return;
    h.msg.textContent = text; h.msg.style.opacity = 1; h.msgT = t;
  });
}

const controls = new Map();
const IDLE = { steer: 0, throttle: 0, brake: 0, drift: false, item: false };
/** Guarda la pose anterior de cada kart para dibujarlo entre dos pasos de física (sin tirones). */
function savePrev(karts) {
  for (const k of karts) { const p = k._p || (k._p = [0, 0, 0, 0, 0]); p[0] = k.x; p[1] = k.y; p[2] = k.z; p[3] = k.heading; p[4] = k.slide; }
}
/** Dibuja la escena con los karts interpolados (alpha = fracción del siguiente paso ya transcurrida). */
function drawInterpolated(race, dt, alpha) {
  const saved = [];
  for (const k of race.karts) {
    const p = k._p; if (!p) continue;
    saved.push([k, k.x, k.y, k.z, k.heading, k.slide]);
    const f = alpha - 1; // dibujamos entre el paso anterior (f=-1) y el actual (f=0)
    k.x += (k.x - p[0]) * f; k.y += (k.y - p[1]) * f; k.z += (k.z - p[2]) * f;
    k.heading = wrapAngle(k.heading + wrapAngle(k.heading - p[3]) * f); k.slide += (k.slide - p[4]) * f;
  }
  gfx.update(race, dt);
  updateHUD(dt);
  gfx.render();
  for (const [k, x, y, z, h, sl] of saved) { k.x = x; k.y = y; k.z = z; k.heading = h; k.slide = sl; }
}

function stepGame(dt) {
  const race = S.race;
  savePrev(race.karts);
  const humans = race.karts.filter((k) => k.isPlayer);
  const leader = humans.reduce((a, b) => (b.progress > a.progress ? b : a), humans[0]);
  const scheme = S.humanIds.length > 1 ? ['p1', 'p2'] : ['solo']; // en online cada uno juega en su PC: todas las teclas
  const O = S.online;
  for (const k of race.karts) {
    const hi = humanIdx(k.id);
    if (k.remote) {
      const pose = O.poses.get(k.id)?.sample(performance.now() / 1000);
      if (pose) applyPose(k, pose, race.track);
      const u = O.uses.get(k.id); O.uses.delete(k.id);
      controls.set(k.id, { steer: 0, throttle: 0, brake: 0, drift: false, item: u === false, itemBack: u === true });
      continue;
    }
    if (hi >= 0 && !k.finished) {
      controls.set(k.id, input.read(scheme[hi], hi)); // en la cuenta atrás sirve para el turbo de salida
      k.topMul = 1;
    } else {
      controls.set(k.id, aiControl(k, race, dt));
      k.topMul = hi >= 0 ? 0.95 : rubberBand(k, leader);
    }
    k._steer = controls.get(k.id).steer;
  }
  updateRace(race, dt, controls);
  if (O) for (const e of race.events) if (NET_EVENTS.has(e.type)) O.evBuf.push(e);
  handleEvents(race);
}

const MISSION_EVENTS = { miniturbo1: 'mini', miniturbo2: 'mini', trickBoost: 'trick', coin: 'coin', shortcut: 'shortcut' };
function handleEvents(race) {
  const near = (id, d) => {
    const k = race.karts.find((x) => x.id === id);
    return !k || race.karts.some((h) => h.isPlayer && Math.hypot(h.x - k.x, h.z - k.z) < d);
  };
  for (const e of race.events) {
    const hi = humanIdx(e.kart);
    const mine = hi >= 0;
    if (mine) { const mev = MISSION_EVENTS[e.type]; if (mev) missionEvent(mev); }
    if (mine && e.net && S.online?.me) {
      const me = S.online.me;
      if (e.type === 'hit') { me.spin = 1.15; me.speed *= 0.3; me.boost = 0; me.drift.dir = 0; me.drift.charge = 0; if (e.cause === 'hielo') { me.spin = me.frozen = FREEZE_TIME; } }
      if (e.type === 'use' && e.item === 'iman') me.magnet = MAGNET_TIME;
      if (e.type === 'use' && e.item === 'fantasma') { me.ghost = GHOST_TIME; me.spin = 0; }
      if (e.type === 'use' && e.item === 'turbo') me.boost = Math.max(me.boost, 1.5);
      if (e.type === 'use' && e.item === 'cometa') { me.star = STAR_TIME; me.spin = 0; me.boost = Math.max(me.boost, 0.6); }
      if (e.type === 'inked') { me.ink = INK_TIME; me.speed *= 0.85; }
      if (e.type === 'shrunk') me.speed *= 0.6;
    }
    switch (e.type) {
      case 'beep': audio.sfx('beep'); setLights(4 - e.n); break;
      case 'go': audio.sfx('go'); setLights(4); flashMsg('¡YA!', 1); setTimeout(() => setLights(-1), 900); break;
      case 'lap': if (mine) lapDone(race, hi); if (mine && e.lap === race.laps) audio.tempo = 1.12;
        if (mine) { if (e.lap === race.laps) { audio.sfx('finalLap'); flashMsg('¡VUELTA FINAL!', 1.8, hi); } else { audio.sfx('lap'); flashMsg(`VUELTA ${e.lap}`, 1.2, hi); } } break;
      case 'finish': if (mine) { lapDone(race, hi); raceRecord(race, hi); }
        if (mine && !race.timeTrial) { missionEvent('finish'); if (e.place === 1) missionEvent('win'); if (e.place <= 3) missionEvent('podium'); if (S.online) missionEvent('online'); }
        { const fk = race.karts.find((x) => x.id === e.kart); if (fk && (fk.isPlayer || fk.pid)) feed(`🏁 <b>${escapeHtml(fk.name)}</b> llega ${ord(e.place)}`); }
        if (mine) voiceOf(e.kart, 'win', 0); if (mine) { audio.sfx('finish'); flashMsg(`¡META! ${ord(e.place)}`, 3, hi); } break;
      case 'boom': audio.sfx('boom');
        for (const id of S.humanIds) { const h = race.karts.find((k) => k.id === id), k = race.karts.find((x) => x.id === e.kart); if (!k || Math.hypot(h.x - k.x, h.z - k.z) < 40) gfx.addShake(id, 0.6); }
        break;
      case 'shrunk': if (mine) { flashMsg('¡ENCOGIDO!', 1.2, hi); audio.sfx('shrunk'); } break;
      case 'startBoost': if (mine) missionEvent('startBoost'); if (mine) { audio.sfx('miniturbo2'); flashMsg('¡SALIDA TURBO!', 1, hi); } break;
      case 'startFail': if (mine) { audio.sfx('driftCancel'); flashMsg('¡MOTOR AHOGADO!', 1, hi); } break;
      case 'draft': if (mine) missionEvent('draft'); if (mine) { audio.sfx('draft'); flashMsg('¡REBUFO!', 0.7, hi); } break;
      case 'inked': if (mine) { audio.sfx('ink'); flashMsg('¡TINTA!', 1, hi); } break;
      case 'stolen': {
        const thief = humanIdx(e.by);
        if (mine) { audio.sfx('block'); flashMsg(`¡TE HAN ROBADO ${ITEM_INFO[e.item]?.icon || ''}!`, 1.2, hi); }
        if (thief >= 0) flashMsg(`¡ROBADO! ${ITEM_INFO[e.item]?.icon || ''}`, 1.2, thief);
        break;
      }
      case 'magnetSteal': if (mine) { audio.sfx('coin'); flashMsg(e.n ? `🧲 +${e.n} 🪙` : '🧲 ¡PILLADO!', 1, hi); } break;
      case 'use':
        if (mine) audio.sfx(e.item === 'turbo' ? 'turbo' : e.item === 'cometa' ? 'star' : 'use');
        if (mine && e.item === 'cometa') flashMsg('¡COMETA!', 1, hi);
        if (mine && e.item === 'monedas') flashMsg('+3 🪙', 0.9, hi);
        if (mine && e.item === 'fantasma') flashMsg('👻 ¡INVISIBLE!', 1, hi);
        if (mine && e.item === 'iman') flashMsg('🧲 ¡IMÁN!', 0.9, hi);
        if (e.item === 'rayo') { $('flash').style.opacity = 0.8; setTimeout(() => { $('flash').style.opacity = 0; }, 120); audio.sfx('shrunk'); }
        break;
      case 'hit': voiceOf(e.kart, 'ouch', 25); hitFeed(race, e);
        if (e.by !== e.kart && humanIdx(e.by) >= 0 && HIT_ICON[e.cause]) missionEvent('hit'); if (mine) { audio.sfx('hit'); gfx.addShake(e.kart, 0.4); if (e.cause === 'hielo') flashMsg('🧊 ¡CONGELADO!', 1, hi); else if (e.lost) flashMsg(`−${e.lost} 🪙`, 0.9, hi); } else if (near(e.kart, 30)) audio.sfx('hit'); break;
      case 'coin': if (mine) audio.sfx('coin'); break;
      case 'trick': if (mine) audio.sfx('trick'); break;
      case 'trickBoost': if (mine) { audio.sfx('miniturbo2'); flashMsg('¡TRUCO!', 0.8, hi); } break;
      case 'driftCancel': if (mine) audio.sfx('driftCancel'); break;
      case 'miniturbo2': if (mine) { audio.sfx('miniturbo2'); flashMsg('¡SÚPER TURBO!', 0.8, hi); } break;
      default:
        if (mine && ['box', 'gotItem', 'pad', 'miniturbo1', 'driftStart', 'jump', 'land', 'wall', 'bump', 'block'].includes(e.type)) audio.sfx(e.type);
    }
  }
  race.events.length = 0;
}

function setLights(n) {
  const L = $('lights');
  if (n < 0) { L.classList.remove('on'); return; }
  L.classList.add('on');
  [...L.children].forEach((el, i) => { el.className = n === 4 ? 'g' : i < n ? 'r' : ''; });
}

/**
 * Online: cuando ya has cruzado la meta, la cámara sigue a otro jugador humano que siga corriendo
 * (los bots no). ← → (o A D) cambia de jugador.
 */
function updateSpectate(keys) {
  const race = S.race, v = gfx.views[0];
  S.specTarget = null;
  if (!S.online || !race || !v) return;
  if (S.online.spectator) {
    // he entrado con la carrera empezada: miro a los jugadores (los que siguen corriendo primero)
    const pl = race.karts.filter((k) => k.pid);
    const list = pl.filter((k) => !k.finished).length ? pl.filter((k) => !k.finished) : pl;
    if (!list.length) return;
    S.specIdx = S.specIdx || 0;
    if (keys.has('ArrowRight') || keys.has('KeyD')) S.specIdx++;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) S.specIdx--;
    list.sort((a, b) => a.place - b.place);
    const t = list[((S.specIdx % list.length) + list.length) % list.length];
    if (v.id !== t.id) { v.id = t.id; v.camInit = false; v.camHeading = t.heading; S.humanIds[0] = t.id; if (S.hud[0]) S.hud[0].shownPos = -1; }
    S.specTarget = t;
    return;
  }
  const me = race.karts.find((k) => k.id === S.humanIds[0]);
  const others = race.karts.filter((k) => k !== me && k.pid && !k.finished);
  if (!me || !me.finished || race.phase === 'finished' || !others.length) {
    if (me && v.id !== me.id) { v.id = me.id; v.camInit = false; v.camHeading = me.heading; }
    return;
  }
  S.specIdx = S.specIdx || 0;
  if (keys.has('ArrowRight') || keys.has('KeyD')) S.specIdx++;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) S.specIdx--;
  others.sort((a, b) => a.place - b.place);
  const t = others[((S.specIdx % others.length) + others.length) % others.length];
  if (v.id !== t.id) { v.id = t.id; v.camInit = false; v.camHeading = t.heading; }
  S.specTarget = t;
}

function updateHUD(dt) {
  const race = S.race;
  // cuenta atrás de cierre (cuando ya ha llegado algún jugador)
  const g = $('grace'), showG = race.graceT != null && race.phase === 'racing';
  g.classList.toggle('on', showG);
  if (showG) {
    const left = S.humanIds.some((id) => !race.karts.find((k) => k.id === id)?.finished);
    g.innerHTML = `<b>${Math.ceil(race.graceT)}</b> s para el final${left ? ' · ¡cruza la meta!' : ' · esperando al resto'}`;
    g.classList.toggle('hurry', race.graceT < 10);
  }
  S.hud.forEach((h, i) => {
    const p = race.karts.find((k) => k.id === S.humanIds[i]);
    if (h.shownPos !== p.place) {
      h.pos.innerHTML = `${p.place + 1}<small>º/${race.karts.length}</small>`;
      if (h.shownPos >= 0) { h.pos.classList.remove('up', 'down'); void h.pos.offsetWidth; h.pos.classList.add(p.place < h.shownPos ? 'up' : 'down'); }
      h.shownPos = p.place;
    }
    h.startq.classList.toggle('on', race.phase === 'countdown' && !p.finished);
    h.speedfx.classList.toggle('on', (p.boost > 0.25 || p.star > 0) && p.speed > 20);
    h.laptime.textContent = h.lastLap ? `Última ${fmtTime(h.lastLap)} · Mejor ${fmtTime(h.bestLap)}` : '';
    h.lap.textContent = `VUELTA ${Math.min(race.laps, Math.max(1, p.lap + 1))}/${race.laps}`;
    h.time.textContent = fmtTime(p.finished ? p.finishTime : race.raceTime);
    h.speed.textContent = `${Math.round(Math.abs(p.speed) * 3.6)} km/h`;
    const nc = p.coins || 0;
    if (nc !== h.lastCoins) {
      h.coins.textContent = `🪙 ${nc}/${MAX_COINS}`; h.coins.classList.toggle('max', nc >= MAX_COINS);
      if (h.lastCoins >= 0 && nc > h.lastCoins) { h.coins.classList.remove('pop'); void h.coins.offsetWidth; h.coins.classList.add('pop'); }
      h.lastCoins = nc;
    }
    let icon = '', name = '';
    if (p.roulette > 0) icon = ITEM_INFO[ITEM_IDS[(Math.floor(race.time * 14) + i * 3) % ITEM_IDS.length]].icon;
    else if (p.item) { icon = ITEM_INFO[p.item].icon; name = ITEM_INFO[p.item].name + (p.itemStock ? ` ×${p.itemStock + 1}` : ''); }
    if (icon !== h.lastIcon) { h.item.textContent = icon; if (p.roulette > 0) audio.sfx('roulette'); h.lastIcon = icon; }
    if (name && DIRECTIONAL.has(p.item)) name += S.humanIds.length > 1 ? (i === 0 ? '  ·  E ▲  Q ▼' : '  ·  Enter ▲  - ▼') : '  ·  E ▲  X ▼';
    h.itemname.textContent = name;
    h.ink.style.opacity = Math.max(0, Math.min(1, (p.ink || 0) / 1.2)) * 0.82;
    // aviso de misil que viene a por ti (para que dé tiempo a sacar el escudo)
    let mis = null, md = Infinity;
    if (!p.finished) for (const pr of race.projectiles) {
      if (pr.type !== 'misil' || pr.target !== p.id) continue;
      const d = Math.hypot(pr.x - p.x, pr.z - p.z); if (d < md) { md = d; mis = pr; }
    }
    h.warn.classList.toggle('on', !!mis);
    if (mis) {
      const ang = Math.atan2(mis.x - p.x, mis.z - p.z) - p.heading; // 0 = delante
      h.warnArrow.style.transform = `rotate(${-ang}rad)`;
      h.warnDist.textContent = `${Math.round(md)} m`;
      h.warn.classList.toggle('close', md < 25);
      h.warnBeep -= dt;
      if (h.warnBeep <= 0) { audio.sfx('warn'); h.warnBeep = Math.max(0.14, Math.min(0.7, md / 90)); }
    }
    // carga del rebufo
    const dr = Math.min(1, (p.draft || 0) / DRAFT_TIME);
    h.draft.classList.toggle('on', dr > 0.05 && !p.finished);
    h.draftFill.style.width = `${dr * 100}%`;
    // espectador (online, cuando ya has llegado)
    const spec = i === 0 ? S.specTarget : null;
    h.spec.classList.toggle('on', !!spec);
    if (spec) h.spec.innerHTML = `👁 Viendo a <b>${escapeHtml(spec.name)}</b> · ${spec.place + 1}º · vuelta ${Math.min(race.laps, Math.max(1, spec.lap + 1))}/${race.laps}<br><small>← → cambiar de jugador</small>`;
    if (race.phase === 'racing' && h.lastPlace != null && p.place < h.lastPlace && race.time - (h.voiceT || 0) > 2.5) { h.voiceT = race.time; voiceOf(p.id, 'yay', 0); }
    h.lastPlace = p.place;
    if (h.msgT > 0) { h.msgT -= dt; if (h.msgT <= 0) h.msg.style.opacity = 0; }
    updateRank(h, race, p);
    // mini-mapa
    const g = h.mm.getContext('2d');
    g.clearRect(0, 0, 400, 400); g.drawImage(S.mmBase, 0, 0);
    const order = [...race.karts].sort((a, b) => (a.id === p.id) - (b.id === p.id) || a.isPlayer - b.isPlayer);
    for (const k of order) {
      const [x, y] = S.mmTf(k.x, k.z);
      const me = k.id === p.id, hum = humanIdx(k.id);
      g.beginPath(); g.arc(x, y, me ? 15 : hum >= 0 ? 12 : 9, 0, Math.PI * 2);
      g.fillStyle = hex(k.color ?? k.char.body); g.fill();
      g.lineWidth = me ? 6 : hum >= 0 ? 5 : 3;
      g.strokeStyle = hum >= 0 ? (S.humanIds.length > 1 ? PCOLORS[hum] : '#fff36b') : '#fff'; g.stroke();
    }
  });
}

/** Clasificación compacta arriba a la izquierda (solo se redibuja cuando cambia). */
// ---- registro de golpes, tiempos por vuelta y récords ----
const HIT_ICON = { misil: '🚀', bomba: '💣', aceite: '🛢️', cometa: '☄️', aplastado: '🦶', hielo: '🧊' };
function feed(html) {
  for (const h of S.hud || []) {
    const d = document.createElement('div'); d.innerHTML = html; h.feed.appendChild(d);
    while (h.feed.children.length > 4) h.feed.firstChild.remove();
    setTimeout(() => d.remove(), 4500);
  }
}
function hitFeed(race, e) {
  const v = race.karts.find((k) => k.id === e.kart), a = race.karts.find((k) => k.id === e.by);
  if (!v || !a || a === v || !HIT_ICON[e.cause]) return;
  const hum = (k) => humanIdx(k.id) >= 0 || !!k.pid;
  if (!hum(v) && !hum(a)) return; // entre bots no interesa
  feed(`<b>${escapeHtml(a.name)}</b> ${HIT_ICON[e.cause]} ${escapeHtml(v.name)}`);
}
function recKey(track, what) { return `kartopia.rec.${track.def.id}.${what}`; }
function getRec(k) { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }
function setRec(k, v) { try { localStorage.setItem(k, String(v)); } catch { /* sin almacenamiento */ } }
function lapDone(race, hi) {
  const h = S.hud[hi]; if (!h || S.online?.spectator) return;
  if (race.timeTrial) cronoSplit(race, hi);
  const t = race.raceTime - h.lapStart; h.lapStart = race.raceTime;
  if (t < 5) return;
  h.lastLap = t; h.bestLap = h.bestLap ? Math.min(h.bestLap, t) : t;
  const rk = recKey(race.track, 'lap'), old = getRec(rk);
  if (!old || t < old) { setRec(rk, t); if (old) { feed(`⭐ ¡Récord de vuelta! <b>${fmtTime(t)}</b>`); audio.sfx('trick'); } }
}
function raceRecord(race, hi) {
  if (S.online?.spectator) return;
  const k = race.karts.find((x) => x.id === S.humanIds[hi]); if (!k) return;
  const rk = recKey(race.track, 'race'), old = getRec(rk);
  if (!old || k.finishTime < old) { setRec(rk, k.finishTime); if (old) feed(`🏆 ¡Nuevo récord del circuito! <b>${fmtTime(k.finishTime)}</b>`); }
}

/** Voz del personaje de un kart (solo si está cerca de un jugador local, salvo maxDist = 0). */
function voiceOf(id, mood, maxDist = 0) {
  const race = S.race; if (!race) return;
  const k = race.karts.find((x) => x.id === id); if (!k) return;
  if (maxDist > 0 && !S.humanIds.some((hid) => { const h = race.karts.find((x) => x.id === hid); return h && Math.hypot(h.x - k.x, h.z - k.z) < maxDist; })) return;
  audio.voice(CHARACTERS[k.build ? k.build.c : 0].voice, mood);
}

function updateRank(h, race, me) {
  const rows = [...race.karts].sort((a, b) => a.place - b.place);
  const key = rows.map((k) => k.id + (k.finished ? 'f' : '')).join(',');
  if (key === h.rankKey) return;
  h.rankKey = key; h.rank.innerHTML = '';
  rows.forEach((k, i) => {
    const r = document.createElement('div');
    const hum = k.id === me.id ? 'me' : (k.isPlayer || k.pid || humanIdx(k.id) >= 0) ? 'hum' : '';
    r.className = [hum, k.finished ? 'fin' : ''].join(' ');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
    const dot = faceImg(k.build ? k.build.c : 0, 16);
    const nm = document.createElement('span'); nm.textContent = String(k.name || '').slice(0, 12);
    r.append(n, dot, nm); h.rank.appendChild(r);
  });
}

// ---------------- resultados ----------------
function nameOf(k) {
  const hi = humanIdx(k.id);
  if (S.online) return k.isPlayer || k.pid ? `${k.name}${hi >= 0 ? ' (tú)' : ''}` : k.name;
  if (hi < 0) return k.name;
  return `${k.name} (${S.humanIds.length > 1 ? 'J' + (hi + 1) : 'tú'})`;
}

/** Filas de resultados (también se envían a los invitados). */
function resultRows(order, cup) {
  return order.map((k, i) => ({ id: k.id, name: k.name, human: !!(k.isPlayer || k.pid), color: k.color ?? k.char.body, ci: k.build ? k.build.c : 0,
    time: k.finished ? (k.estimated ? '≈ ' : '') + fmtTime(k.finishTime) : '—', est: !!k.estimated, plus: cup ? CUP_POINTS[i] : null, total: cup ? cup.points.get(k.id) : null }));
}

function rowName(r) {
  const hi = humanIdx(r.id);
  if (S.online) return r.name + (hi >= 0 ? ' (tú)' : '');
  if (hi < 0) return r.name;
  return `${r.name} (${S.humanIds.length > 1 ? 'J' + (hi + 1) : 'tú'})`;
}

function renderResults(rows, isCup, lastCup = false) {
  giveRaceReward(rows, isCup && lastCup);
  const t = $('resTable');
  t.innerHTML = '';
  const head = t.insertRow(); ['#', 'Piloto', 'Tiempo', ...(isCup ? ['+Pts', 'Total'] : [])].forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
  rows.forEach((k, i) => {
    const r = t.insertRow(); if (humanIdx(k.id) >= 0) r.className = 'me';
    r.insertCell().textContent = ord(i + 1);
    const c = r.insertCell(); c.appendChild(faceImg(k.ci ?? 0, 26)); c.appendChild(document.createTextNode(rowName(k)));
    if (S.online && k.human && humanIdx(k.id) < 0) { const tg = document.createElement('span'); tg.className = 'ptag'; tg.textContent = 'jugador'; c.appendChild(tg); }
    r.insertCell().textContent = k.time;
    if (isCup) { r.insertCell().textContent = '+' + k.plus; r.insertCell().textContent = k.total; }
  });
  $('resEst').style.display = rows.some((k) => k.est) ? '' : 'none';
  const places = S.humanIds.map((id) => rows.findIndex((k) => k.id === id) + 1);
  if (S.online?.spectator) $('resTitle').textContent = 'RESULTADOS';
  else if (places.length === 1) $('resTitle').textContent = places[0] === 1 ? '¡HAS GANADO!' : `HAS QUEDADO ${ord(places[0])}`;
  else {
    const w = places.indexOf(Math.min(...places));
    $('resTitle').textContent = `¡GANA EL JUGADOR ${w + 1}!  (J1 ${ord(places[0])} · J2 ${ord(places[1])})`;
  }
}

/** Monedas ganadas en la carrera (una vez por carrera) y se suman al monedero. */
function giveRaceReward(rows, lastCup) {
  const box = $('resCoins');
  if (S.online?.spectator) { box.style.display = 'none'; return; }
  if (!S.race || S.rewardFor === S.race) return;
  S.rewardFor = S.race;
  const places = S.humanIds.map((id) => rows.findIndex((r) => r.id === id)).filter((p) => p >= 0);
  if (!places.length) { box.style.display = 'none'; return; }
  const place = Math.min(...places), meId = rows[place].id;
  const me = S.race.karts.find((k) => k.id === meId);
  let cupPlace = null;
  if (lastCup) cupPlace = [...rows].sort((a, b) => (b.total || 0) - (a.total || 0)).findIndex((r) => r.id === meId);
  const rw = raceReward({ place, coins: me ? me.coins | 0 : 0, diff: S.online ? 1 : S.diff, online: !!S.online, cupPlace });
  box.innerHTML = `<span class="tot">+${rw.total} 🪙</span>` + rw.parts.map(([t, n]) => `<small>${escapeHtml(t)}: ${n >= 0 ? '+' : ''}${n}</small>`).join('') + '<small class="st">Guardando…</small>';
  box.style.display = '';
  const st = box.querySelector('.st');
  account.award(rw.total)
    .then((c) => { st.textContent = `Ahora tienes ${c} 🪙` + (account.loggedIn ? ' (guardado en tu cuenta)' : ''); })
    .catch((e) => { st.textContent = e.message; st.style.color = '#ff9b9b'; });
}

function resButtons(list, note) {
  const btns = $('resBtns'); btns.innerHTML = '';
  for (const [txt, cls, fn] of list) {
    const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = txt; b.onclick = () => { click(); fn(); }; btns.appendChild(b);
  }
  $('resNote').textContent = note || '';
}

function showResults() {
  const race = S.race;
  if (race.timeTrial) { showCronoResults(race); return; }
  const order = standings(race);
  const cup = S.cup;
  if (cup) { order.forEach((k, i) => cup.points.set(k.id, (cup.points.get(k.id) || 0) + CUP_POINTS[i])); cup.lastOrder = order.map((k) => k.id); }
  const rows = resultRows(order, cup);
  const lastCup = !!cup && cup.idx + 1 >= cup.tracks.length;
  renderResults(rows, !!cup, lastCup);
  const list = [];
  if (cup) {
    cup.idx++;
    if (cup.idx < cup.tracks.length) list.push([`Siguiente: ${TRACKS[cup.tracks[cup.idx]].name}`, '', () => startRace(cup.tracks[cup.idx])]);
    else list.push(['Ver podio', '', showPodium]);
  } else list.push(['Repetir', '', () => startRace(S.track.def.id)]);
  if (S.online) {
    S.online.net.broadcast({ t: 'res', rows, cup: !!cup, last: lastCup });
    list.push(['Volver a la sala', 'alt', backToLobby]);
    list.push(['Cerrar sala', 'ghost', leaveOnline]);
  } else list.push(['Menú', 'ghost', quitToMenu]);
  resButtons(list);
  show('results');
}

function podiumRows() {
  const cup = S.cup;
  return [...racersDef].sort((a, b) => (cup.points.get(b.id) || 0) - (cup.points.get(a.id) || 0) || a.id - b.id)
    .map((r) => ({ id: r.id, name: r.name, human: !!(r.isPlayer || r.pid), color: r.color, ci: r.build ? r.build.c : 0, pts: cup.points.get(r.id) || 0 }));
}

function renderPodium(ranked) {
  const pod = $('podium'); pod.innerHTML = '';
  for (const [idx, cls] of [[1, 'p2'], [0, 'p1'], [2, 'p3']]) {
    const r = ranked[idx]; const d = document.createElement('div'); d.className = cls;
    d.textContent = ord(idx + 1);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = rowName(r); d.appendChild(nm);
    const fi = faceImg(r.ci ?? 0, 96); fi.src = portraitHappy(r.ci ?? 0) || fi.src; fi.classList.add('podface');
    if (idx === 0) fi.classList.add('champ');
    d.prepend(fi);
    pod.appendChild(d);
  }
  setTimeout(() => audio.voice(CHARACTERS[ranked[0].ci ?? 0].voice, 'win'), 350);
  const places = S.humanIds.map((id) => ranked.findIndex((r) => r.id === id) + 1);
  if (places.length === 1) $('podTitle').textContent = places[0] === 1 ? '¡CAMPEÓN DE LA COPA!' : `COPA TERMINADA · ${ord(places[0])}`;
  else $('podTitle').textContent = `COPA TERMINADA · J1 ${ord(places[0])} · J2 ${ord(places[1])}`;
  const t = $('podTable'); t.innerHTML = '';
  ranked.forEach((r, i) => {
    const row = t.insertRow(); if (humanIdx(r.id) >= 0) row.className = 'me';
    row.insertCell().textContent = ord(i + 1);
    const c = row.insertCell(); c.appendChild(faceImg(r.ci ?? 0, 26)); c.appendChild(document.createTextNode(rowName(r)));
    row.insertCell().textContent = r.pts + ' pts';
  });
  $('hud').classList.remove('on'); audio.stopMusic(); audio.engine(0, false, false);
  $('btnMenu').textContent = S.online ? (S.online.role === 'host' ? 'Volver a la sala' : 'Salir de la sala') : 'Menú principal';
  $('podNote').textContent = S.online && S.online.role === 'client' ? 'Espera en esta pantalla: el anfitrión os llevará de vuelta a la sala.' : '';
  show('podiumScr');
}

function showPodium() {
  const ranked = podiumRows();
  if (S.online) S.online.net.broadcast({ t: 'pod', ranked });
  renderPodium(ranked);
}

// ================= ONLINE =================
const PLAYER_NAME_KEY = 'kartopia-nombre';
function savedName() {
  try { return localStorage.getItem(PLAYER_NAME_KEY) || ''; } catch { return ''; }
}
function saveName(n) { try { localStorage.setItem(PLAYER_NAME_KEY, n); } catch { /* sin almacenamiento */ } }
function cleanName(n) { return (n || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Piloto ' + Math.floor(Math.random() * 90 + 10); }

function openOnline(code) {
  $('oname').value = savedName();
  $('ocode').value = code || '';
  ostatus(netAvailable() ? '' : 'Este navegador no permite conexiones entre jugadores (WebRTC). Prueba con Chrome, Edge o Firefox actualizados.', !netAvailable());
  show('online');
  if (code) $('oname').focus();
}
function ostatus(t, err) { const e = $('ostatus'); e.textContent = t; e.style.color = err ? '#ff8a8a' : '#cfc8ff'; }

function inviteLink() {
  const u = new URL(location.href);
  for (const k of [...u.searchParams.keys()]) if (k !== 'relay') u.searchParams.delete(k);
  u.searchParams.set('sala', S.online.code);
  u.hash = '';
  return u.toString();
}

async function createRoom() {
  if (!netAvailable()) return;
  const name = cleanName($('oname').value); saveName(name);
  ostatus('Creando sala… (puede tardar unos segundos)');
  const net = new Net();
  try {
    const code = await net.host();
    S.online = { net, role: 'host', code, myPid: 'host',
      lobby: { players: [{ pid: 'host', name, build: S.builds[0] }], mode: S.mode, trackId: S.trackId, diff: S.diff } };
    net.on('msg', hostOnMsg);
    net.on('leave', hostOnLeave);
    net.on('error', (e) => console.warn('red', e));
    showLobby();
  } catch (e) {
    ostatus('No se pudo crear la sala: ' + (e.message || e) + '. Comprueba tu conexión, desactiva el bloqueador de anuncios en esta web o prueba con otra red.', true);
    net.close();
  }
}

async function joinRoom() {
  if (!netAvailable()) return;
  const code = $('ocode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { ostatus('Escribe el código de la sala.', true); return; }
  const name = cleanName($('oname').value); saveName(name);
  ostatus('Buscando la sala ' + code + '… (puede tardar unos segundos)');
  const net = new Net();
  try {
    await net.join(code);
    S.online = { net, role: 'client', code, myPid: net.id, lobby: null };
    net.on('msg', (_, m) => clientOnMsg(m));
    net.on('hostLeft', () => { if (S.online && S.online.net === net) { leaveOnline(); ostatus('El anfitrión ha cerrado la sala.', true); show('online'); } });
    net.toHost({ t: 'hello', name, build: S.builds[0] });
    ostatus('Conectado. Esperando la sala…');
  } catch (e) {
    const why = e.message === 'timeout'
      ? 'No responde ninguna sala con ese código. Comprueba el código y que el anfitrión siga en la sala. Si es correcto, puede que vuestras redes no permitan la conexión directa (prueba con otra red).'
      : 'Error de conexión: ' + (e.message || e);
    ostatus(why, true);
    net.close();
  }
}

function leaveOnline() {
  if (S.online) S.online.net.close();
  S.online = null; S.race = null; S.paused = false; S.cup = null;
  audio.stopMusic(); audio.engine(0, false, false);
  $('hud').classList.remove('on'); input.enabled = false;
  show('title');
}

function backToLobby() {
  if (!S.online) return;
  S.race = null; S.cup = null; audio.stopMusic(); audio.engine(0, false, false);
  $('hud').classList.remove('on'); input.enabled = false;
  S.online.lobby.players.forEach((p) => { p.ready = false; p.spectator = false; });
  S.online.net.broadcast({ t: 'toLobby' });
  show('lobby');
  broadcastLobby();
}

// ---- anfitrión ----
function broadcastLobby() {
  const O = S.online;
  O.net.broadcast({ t: 'lobby', lobby: O.lobby, code: O.code });
  if (S.screen === 'lobby') showLobby();
}


function hostOnMsg(pid, m) {
  const O = S.online; if (!O || !m) return;
  const L = O.lobby;
  if (m.t === 'hello') {
    if (L.players.length >= MAX_ONLINE && !L.players.some((p) => p.pid === pid)) { O.net.send(pid, { t: 'deny', reason: `La sala está llena (máximo ${MAX_ONLINE}).` }); O.net.kick(pid); return; }
    const playing = !!S.race;
    L.players = L.players.filter((p) => p.pid !== pid);
    L.players.push({ pid, name: cleanName(String(m.name || '')), build: normBuild(m.build), ready: false, spectator: playing });
    audio.sfx('gotItem');
    broadcastLobby();
    // partida en marcha: entra como espectador y juega cuando volváis a la sala
    if (playing && O.startMsg) { O.net.send(pid, O.startMsg); feed(`👁 <b>${escapeHtml(L.players[L.players.length - 1].name)}</b> está mirando la carrera`); }
  } else if (m.t === 'build') {
    const pl = L.players.find((p) => p.pid === pid);
    if (pl && !pl.ready) { pl.build = normBuild(m.build); broadcastLobby(); }
  } else if (m.t === 'ready') {
    const pl = L.players.find((p) => p.pid === pid);
    if (pl && !S.race) { pl.ready = !!m.v; audio.sfx(pl.ready ? 'gotItem' : 'click'); broadcastLobby(); }
  } else if (m.t === 'p') {
    const k = S.race?.karts.find((x) => x.pid === pid && x.remote);
    if (k && Array.isArray(m.k) && m.k.length >= 14 && m.k.every(Number.isFinite)) {
      if (!O.poses.has(k.id)) O.poses.set(k.id, new PoseBuffer(0.1));
      O.poses.get(k.id).push(m.k, Number(m.ts), performance.now() / 1000);
      O.seen.set(pid, performance.now());
    }
  } else if (m.t === 'use') {
    const k = S.race?.karts.find((x) => x.pid === pid && x.remote);
    if (k) O.uses.set(k.id, !!m.back);
  }
}

function hostOnLeave(pid) {
  const O = S.online; if (!O) return;
  O.lobby.players = O.lobby.players.filter((p) => p.pid !== pid);
  O.seen?.delete(pid);
  // su kart pasa a la IA
  const fix = (r) => { if (r.pid === pid) { r.remote = false; r.isPlayer = false; r.pid = undefined; } };
  if (S.race) S.race.karts.forEach(fix);
  if (S.cup?.racers) S.cup.racers.forEach(fix);
  broadcastLobby();
}

function hostSendSnapshot(now) {
  const O = S.online;
  if (!O || O.role !== 'host' || !S.race) return;
  if (O.net.conns.size === 0) { O.evBuf = []; for (const pid of [...(O.seen?.keys() || [])]) hostOnLeave(pid); return; }
  if (now - O.lastSnap < 1000 / 20) return; // 20 instantáneas por segundo
  // un invitado que lleva 6 s sin enviar nada se da por desconectado (pestaña cerrada, red caída…)
  for (const [pid, t] of O.seen) if (now - t > 6000) { O.seen.delete(pid); O.net.kick(pid); hostOnLeave(pid); }
  O.lastSnap = now;
  O.net.broadcast(encodeSnap(S.race, O.evBuf));
  O.evBuf = [];
}

// ---- invitado ----
function clientOnMsg(m) {
  const O = S.online; if (!O || !m) return;
  switch (m.t) {
    case 'deny': leaveOnline(); openOnline(); ostatus(m.reason, true); break;
    case 'lobby': O.lobby = m.lobby; if (!S.race && S.screen !== 'results' && S.screen !== 'podiumScr') showLobby(); break;
    case 'toLobby': S.race = null; S.cup = null; audio.stopMusic(); audio.engine(0, false, false); $('hud').classList.remove('on'); input.enabled = false; showLobby(); break;
    case 'start': clientStartRace(m); break;
    case 's': clientOnSnap(m); break;
    case 'res': clientShowResults(m); break;
    case 'pod': renderPodium(m.ranked); break;
  }
}

function clientStartRace(m) {
  const O = S.online;
  const track = getTrack(m.trackId);
  const racers = m.racers.map((r) => {
    return racerFromBuild({ id: r.id, name: r.name, isPlayer: r.isPlayer, pid: r.pid, skill: r.skill,
      label: r.pid && r.pid !== O.myPid ? r.name : undefined }, r.build);
  });
  const mine = racers.find((r) => r.pid === O.myPid);
  // si no tengo kart (he entrado con la carrera empezada) → espectador
  O.spectator = !mine;
  const watch = mine || racers.find((r) => r.pid) || racers[0];
  racersDef = racers;
  S.track = track; S.cup = null;
  O.myId = mine ? mine.id : null;
  S.humanIds = [watch.id];
  S.race = createRace(track, racers);
  O.me = mine ? S.race.karts.find((k) => k.id === mine.id) : null;
  O.buf = new SnapBuffer(0.1); O.useLock = 0; O.lastPose = 0; O.prevItem = false; O.bumpCd = 0;
  gfx.setViews(S.humanIds);
  gfx.buildWorld(track, CHARACTERS);
  gfx.resetCamera(S.race);
  S.resultsShown = false; S.paused = false;
  buildHUD(1);
  show('none'); $('hud').classList.add('on'); input.enabled = true;
  audio.init(); audio.startMusic(TRACK_ORDER.indexOf(m.trackId));
  S.mmBase = document.createElement('canvas'); S.mmBase.width = 400; S.mmBase.height = 400;
  S.mmTf = drawTrackThumb(S.mmBase, track, { pad: 30, w: 10, fill: '#ffffffcc', outline: '#0009' });
  flashMsg(O.spectator ? '👁 MODO ESPECTADOR' : track.def.name, 2.2);
}

function clientOnSnap(snap) {
  const O = S.online, race = S.race;
  if (!race || !O.buf) return;
  O.buf.push(snap, performance.now() / 1000);
  race.phase = snap.ph; race.countdown = snap.cd; race.raceTime = snap.rt; race.graceT = snap.gt >= 0 ? snap.gt : null;
  [...snap.b].forEach((c, i) => { if (race.boxes[i]) race.boxes[i].active = c === '1'; });
  if (snap.c) [...snap.c].forEach((c, i) => { if (race.coins[i]) race.coins[i].active = c === '1'; });
  race.hazards = snap.h.map(([id, x, z]) => ({ id, x, z }));
  race.effects = snap.e.map(([id, type, x, z, t, life, r]) => ({ id, type, x, z, t, life, r }));
  O.projRecv = performance.now() / 1000;
  race.projectiles = snap.p.map(([id, ty, x, y, z, heading, t, fuse, target]) => ({ id, type: PROJ_TYPES[ty] || 'bomba', x, y, z, heading, t, fuse, target: target ?? -1, x0: x, z0: z }));
  const mineArr = snap.byId.get(O.myId);
  if (mineArr && O.me) applyHostFields(O.me, mineArr, O.useLock > 0);
  // eventos: sonidos, mensajes y efectos sobre mi kart
  race.events = snap.ev.map((e) => ({ ...e, net: true }));
  handleEvents(race);
}

function clientStep(dt) {
  const O = S.online, race = S.race, me = O.me;
  race.time += dt;
  if (!me) return; // espectador
  if (O.useLock > 0) O.useLock -= dt;
  tickItemTimers(me, dt);
  if (race.phase === 'countdown') { startCheck(me, input.read('solo', 0).throttle, race.countdown); O.startDone = false; }
  else if (!O.startDone) {
    O.startDone = true;
    const r = applyStart(me);
    if (r) handleEvents({ ...race, events: [{ type: r, kart: me.id }] });
  }
  if (race.phase === 'racing' || race.phase === 'ending' || race.phase === 'finished') {
    let ctrl = me.finished ? aiControl(me, race, dt) : input.read('solo', 0);
    me.topMul = me.finished ? 0.95 : 1;
    me._steer = ctrl.steer;
    const wantItem = !!(ctrl.item || ctrl.itemBack), wantBack = !ctrl.item && !!ctrl.itemBack;
    stepKart(me, ctrl, race.track, dt);
    if (race.phase === 'racing') updateDraft(me, race.karts, dt);
    // usar objeto: lo decide el anfitrión
    if (wantItem && !O.prevItem && me.item && O.useLock <= 0 && me.spin <= 0) { O.net.toHost({ t: 'use', back: wantBack }); O.useLock = 0.6; me.item = null; }
    O.prevItem = wantItem;
    // choques con los demás karts (sus posiciones mandan)
    for (const o of race.karts) {
      if (o === me || Math.abs(o.y - me.y) > 1.2) continue;
      const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz);
      if (d > 0 && d < 1.8) {
        me.x += dx / d * (1.8 - d); me.z += dz / d * (1.8 - d); me.speed *= 0.97; me.bumpGrace = 0.5;
        if (race.time - O.bumpCd > 0.3) { me.events.push('bump'); O.bumpCd = race.time; }
      }
    }
    race.events = me.events.map((type) => ({ type, kart: me.id }));
    me.events.length = 0;
    handleEvents(race);
  }
}

function clientFrame(now, dt) {
  const O = S.online, race = S.race;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 6) { if (O.me) savePrev([O.me]); clientStep(STEP); acc -= STEP; n++; }
  if (n >= 6) acc = 0;
  // pose propia al anfitrión (30 por segundo)
  if (O.me && now - O.lastPose > 1000 / 30) { O.lastPose = now; O.net.toHost({ t: 'p', k: encodePose(O.me), ts: now / 1000 }); }
  // karts ajenos interpolados
  const smp = O.buf.sample(now / 1000);
  if (smp) {
    const [a, b, f] = smp;
    for (const k of race.karts) {
      if (k === O.me) continue;
      const A = a.byId.get(k.id), B = b.byId.get(k.id);
      if (A && B) { applyInterpolated(k, A, B, f); k._p = null; }
    }
  }
  // proyectiles: avance estimado desde el último paquete
  const age = Math.min(0.12, now / 1000 - (O.projRecv || 0));
  for (const p of race.projectiles) if (p.type === 'misil') { p.x = p.x0 + Math.sin(p.heading) * 44 * age; p.z = p.z0 + Math.cos(p.heading) * 44 * age; }
  if (O.me) audio.engine(O.me.rev ? 16 + Math.sin(performance.now() / 70) * 4 : O.me.speed, O.me.boost > 0, S.screen === 'none');
  drawInterpolated(race, dt, acc / STEP);
  if (S.screen === 'none') gfx.watchPerf(dt);
}

function clientShowResults(m) {
  if (!S.online) return;
  renderResults(m.rows, m.cup, !!m.last);
  resButtons([['Salir de la sala', 'ghost', leaveOnline]], 'Esperando al anfitrión…');
  show('results');
}

// ---- sala (lobby) ----
function showLobby() {
  const O = S.online; if (!O) return;
  show('lobby');
  const L = O.lobby;
  $('lcode').textContent = O.code;
  $('llink').value = O.role === 'host' ? inviteLink() : '';
  $('linkRow').style.display = O.role === 'host' ? '' : 'none';
  if (!L) { $('lplayers').textContent = 'Conectando…'; return; }
  $('lcount').textContent = `${L.players.length}/${MAX_ONLINE}`;
  const pl = $('lplayers'); pl.innerHTML = '';
  L.players.forEach((p) => {
    const row = document.createElement('div'); row.className = 'lp';
    const pb = normBuild(p.build);
    row.appendChild(faceImg(pb.c, 30));
    const sw = document.createElement('span'); sw.className = 'dot'; sw.style.background = hex(paintColor(pb)); sw.title = 'Color del kart';
    const nm = document.createElement('b'); nm.textContent = p.name; row.appendChild(nm);
    row.appendChild(document.createTextNode(` · ${CHARACTERS[pb.c].name} · ${KARTS[pb.k].name} `)); row.appendChild(sw);
    if (p.pid === 'host') { const t = document.createElement('span'); t.className = 'ptag'; t.textContent = 'anfitrión'; row.appendChild(t); }
    else {
      const t = document.createElement('span'); t.className = 'ptag ' + (p.ready ? 'ok' : 'wait'); t.textContent = p.spectator ? '👁 mirando la carrera' : p.ready ? '✓ listo' : 'eligiendo…'; row.appendChild(t);
      if (p.ready) row.classList.add('rdy');
    }
    if (p.pid === O.myPid) { const t = document.createElement('span'); t.className = 'ptag me'; t.textContent = 'tú'; row.appendChild(t); }
    pl.appendChild(row);
  });
  const me = L.players.find((p) => p.pid === O.myPid);
  const locked = !!(me && me.ready);
  const myBuild = normBuild(me ? me.build : S.builds[0]);
  O.gstate ||= { tab: 'c' };
  renderGarage($('ltabs'), $('lgrid'), myBuild, O.gstate, (nb) => {
    const b2 = normBuild(nb); S.builds[0] = b2; saveBuild(0, b2);
    if (O.role === 'host') { const h = L.players.find((p) => p.pid === 'host'); h.build = b2; broadcastLobby(); showLobby(); }
    else { if (me) me.build = b2; O.net.toHost({ t: 'build', build: b2 }); showLobby(); }
  }, locked);
  // detalles de la combinación elegida
  lpreview.set(myBuild);
  $('lcname').textContent = `${CHARACTERS[myBuild.c].name} · ${KARTS[myBuild.k].name}`;
  $('lcdesc').textContent = `${CHARACTERS[myBuild.c].desc} (${CHARACTERS[myBuild.c].weight})`;
  renderStats($('lstats'), myBuild);
  const isHost = O.role === 'host';
  $('lhost').style.display = isHost ? '' : 'none';
  $('lwait').style.display = isHost ? 'none' : '';
  $('btnGo').style.display = isHost ? '' : 'none';
  $('btnReady').style.display = isHost ? 'none' : '';
  const guests = L.players.filter((p) => p.pid !== 'host');
  const nReady = guests.filter((p) => p.ready).length;
  if (isHost) {
    const all = nReady === guests.length;
    $('btnGo').disabled = !all;
    setLabel($('btnGo'), all ? '¡EMPEZAR!' : `LISTOS ${nReady}/${guests.length}`);
  } else {
    $('btnReady').textContent = me && me.ready ? 'CANCELAR LISTO' : '¡LISTO!';
    $('btnReady').className = 'btn' + (me && me.ready ? ' ghost' : '');
  }
  $('lsummary').textContent = `${MODES.find((m) => m.id === L.mode).name} · ${L.mode === 'carrera' ? TRACKS[L.trackId].name + ' · ' : ''}${DIFFS[L.diff].name}`;
  if (isHost) {
    const md = $('lmodes'); md.innerHTML = '';
    ONLINE_MODES().forEach((m) => opt(md, m.name, L.mode === m.id, () => { L.mode = m.id; broadcastLobby(); }, 'sel', m.ico));
    const df = $('ldiffs'); df.innerHTML = '';
    DIFFS.forEach((d, i) => opt(df, d.name, L.diff === i, () => { L.diff = i; broadcastLobby(); }));
    $('ltrackSec').style.display = L.mode === 'carrera' ? '' : 'none';
    const tr = $('ltracks'); tr.innerHTML = '';
    TRACK_ORDER.forEach((id) => {
      const t = getTrack(id);
      const d = trackCard(id, t, L.trackId === id);
      d.onclick = () => { click(); L.trackId = id; broadcastLobby(); }; tr.appendChild(d);
    });
  }
}

function hostStart() {
  const O = S.online; if (!O || O.role !== 'host') return;
  const L = O.lobby;
  if (L.players.some((p) => p.pid !== 'host' && !p.ready)) return;
  S.diff = L.diff;
  beginMode(L.mode, L.trackId);
}

$('btnOnline').onclick = () => { click(); openOnline(); };
$('btnCreate').onclick = () => { click(); createRoom(); };
$('btnJoin').onclick = () => { click(); joinRoom(); };
$('ocode').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom(); });
$('btnOBack').onclick = () => { click(); show('title'); };
$('btnLeave').onclick = () => { click(); leaveOnline(); };
$('btnGo').onclick = () => { click(); hostStart(); };
$('btnReady').onclick = () => {
  const O = S.online; if (!O || O.role !== 'client' || !O.lobby) return;
  const me = O.lobby.players.find((p) => p.pid === O.myPid); if (!me) return;
  click(); me.ready = !me.ready; O.net.toHost({ t: 'ready', v: me.ready }); showLobby();
};
$('btnCopy').onclick = async () => {
  click();
  const link = $('llink').value;
  try { await navigator.clipboard.writeText(link); $('btnCopy').textContent = '¡Copiado!'; }
  catch { $('llink').select(); $('btnCopy').textContent = 'Pulsa Ctrl+C'; }
  setTimeout(() => { $('btnCopy').textContent = 'Copiar enlace'; }, 1600);
};

// ---------------- bucle ----------------
let last = performance.now(), acc = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const keys = input.consume();
  if (keys.has('KeyM')) audio.setMuted(!audio.muted);
  if (S.race && S.online?.role === 'client') {
    if ((keys.has('Escape') || keys.has('KeyP') || keys.has('Pad9')) && (S.screen === 'none' || S.screen === 'pause')) setPaused(!S.paused);
    if (S.screen !== 'podiumScr' && S.screen !== 'results') { updateSpectate(keys); clientFrame(now, dt); }
  } else if (S.race) {
    if ((keys.has('Escape') || keys.has('KeyP') || keys.has('Pad9')) && S.screen !== 'results' && S.screen !== 'podiumScr') setPaused(!S.paused);
    if ((!S.paused || S.online) && S.screen !== 'podiumScr') {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) { stepGame(STEP); acc -= STEP; n++; }
      if (n >= 6) acc = 0;
      const hs = S.race.karts.filter((k) => k.isPlayer);
      const fast = hs.reduce((a, b) => (Math.abs(b.speed) > Math.abs(a.speed) ? b : a), hs[0]);
      audio.engine(fast.rev ? 16 + Math.sin(performance.now() / 70) * 4 : fast.speed, fast.boost > 0, S.screen === 'none');
      hostSendSnapshot(now);
      updateSpectate(keys);
      drawInterpolated(S.race, dt, acc / STEP);
      if (S.screen === 'none') gfx.watchPerf(dt);
      if (S.race.phase === 'finished' && !S.resultsShown) {
        S.resultsShown = true;
        setTimeout(() => { if (S.race && S.race.phase === 'finished') showResults(); }, 600);
      }
    } else gfx.render();
  } else if (S.screen === 'setup') {
    preview.draw(dt);
  } else if (S.screen === 'lobby') {
    lpreview.draw(dt);
  } else if (S.screen === 'shop') {
    spreview.draw(dt);
  }
}
requestAnimationFrame(frame);

// ================= MISIONES =================
const missions = new MissionTracker({
  get() { try { return JSON.parse(localStorage.getItem('kartopia.missions')); } catch { return null; } },
  set(v) { try { localStorage.setItem('kartopia.missions', JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
});
function missionEvent(ev, n = 1) {
  if (S.online?.spectator) return;
  for (const m of missions.track(ev, n)) { feed(`🎯 ¡Misión completada! <b>${escapeHtml(m.text)}</b> · cóbrala en el menú`); audio.sfx('trick'); }
  updateMissionBadge();
}
function updateMissionBadge() {
  const n = missions.missions().filter((m) => m.done && !account.claimed.has(m.key)).length;
  $('misBadge').textContent = n ? String(n) : '';
}
function renderMissions(msg = '') {
  const list = $('misList'); list.innerHTML = '';
  $('misInfo').textContent = msg || 'Cambian cada día. Se cuentan las carreras en este navegador; cóbralas para sumar las monedas a tu monedero' + (account.loggedIn ? ' (en tu cuenta).' : '.');
  for (const m of missions.missions()) {
    const claimed = account.claimed.has(m.key);
    const d = document.createElement('div'); d.className = 'mis' + (m.done ? ' done' : '') + (claimed ? ' claimed' : '');
    d.innerHTML = `<span class="ic">${m.icon}</span><div class="tx">${escapeHtml(m.text)}<small>${['Fácil', 'Media', 'Difícil'][m.level]} · ${m.prog}/${m.target} · 🪙 ${m.reward}</small><div class="bar"><i style="width:${(m.prog / m.target) * 100}%"></i></div></div>`;
    const b = document.createElement('button'); b.className = 'btn' + (m.done && !claimed ? '' : ' ghost');
    b.textContent = claimed ? '✓ Cobrada' : m.done ? `Cobrar ${m.reward} 🪙` : 'En curso'; b.disabled = claimed || !m.done;
    b.onclick = async () => {
      click(); b.disabled = true;
      try { await account.claimMission(m.key, m.reward); audio.sfx('coin'); renderMissions(`¡+${m.reward} 🪙!`); }
      catch (e) { renderMissions(e.message); }
      updateMissionBadge();
    };
    d.appendChild(b); list.appendChild(d);
  }
}
$('btnMissions').onclick = () => { click(); renderMissions(); show('missions'); };
$('btnMisBack').onclick = () => { click(); show('title'); };

// ================= CONTRARRELOJ Y RANKING =================
S.ghostMine = true; S.ghostWorld = true; S.worldCache = {};
const ghostKey = (id) => 'kartopia.ghost.' + id;
function loadGhost(id) { try { const g = JSON.parse(localStorage.getItem(ghostKey(id))); return g && Array.isArray(g.f) ? g : null; } catch { return null; } }
function saveGhost(id, g) { try { localStorage.setItem(ghostKey(id), JSON.stringify(g)); } catch { /* sin espacio */ } }

function fetchWorld(id) {
  if (!account.cloud || S.worldCache[id]) return;
  S.worldCache[id] = { loading: true };
  account.ranking(id).then((r) => { S.worldCache[id] = r && r[0] ? r[0] : { none: true }; if (S.screen === 'setup' && isCrono()) renderCronoSetup(); })
    .catch(() => { S.worldCache[id] = { err: true }; });
}
function renderCronoSetup() {
  $('cronoSec').style.display = isCrono() ? '' : 'none';
  if (!isCrono()) return;
  const go = $('ghostOpts'); go.innerHTML = '';
  opt(go, '👻 Mi fantasma', S.ghostMine, () => { S.ghostMine = !S.ghostMine; buildSetup(); });
  if (account.cloud) opt(go, '🏆 Fantasma del récord', S.ghostWorld, () => { S.ghostWorld = !S.ghostWorld; buildSetup(); });
  const mine = loadGhost(S.trackId); fetchWorld(S.trackId);
  const w = S.worldCache[S.trackId] || {};
  $('cronoInfo').innerHTML = `Tu mejor tiempo aquí: <b>${mine ? fmtTime(mine.time) : '—'}</b>` +
    (account.cloud ? `<br>Récord mundial: <b>${w.time_ms ? fmtTime(w.time_ms / 1000) + ' · ' + escapeHtml(w.name) : w.loading ? '…' : '—'}</b>` : '');
}

function loadGhosts(race) {
  const id = race.track.def.id;
  if (S.ghostMine) {
    const g = loadGhost(id);
    if (g) race.ghosts.push({ frames: g.f, hz: g.hz, build: normBuild(g.build || {}), label: '👻 Tú · ' + fmtTime(g.time), tint: 0x66ccff, splits: g.splits || [], mine: true });
  }
  if (S.ghostWorld && account.cloud) {
    account.recordGhost(id).then((r) => {
      if (!r || !r.ghost || !Array.isArray(r.ghost.f) || S.race !== race) return;
      race.ghosts.push({ frames: r.ghost.f, hz: r.ghost.hz || GHOST_HZ, build: normBuild(r.build || {}), label: `🏆 ${r.name} · ${fmtTime(r.time_ms / 1000)}`, tint: 0xffd23f, splits: r.ghost.splits || [] });
    }).catch(() => { /* sin conexión: sin fantasma del récord */ });
  }
}

/** Al pasar por meta en contrarreloj: diferencia con tu fantasma (o el del récord). */
function cronoSplit(race, hi) {
  const k = race.karts.find((x) => x.id === S.humanIds[hi]); if (!k || !k.splits?.length) return;
  const i = k.splits.length - 1;
  const ref = race.ghosts.find((g) => g.mine && g.splits[i] != null) || race.ghosts.find((g) => g.splits[i] != null);
  if (!ref) return;
  const d = k.splits[i] - ref.splits[i];
  const h = S.hud[hi];
  h.msg.innerHTML = `<span class="split ${d <= 0 ? 'good' : 'bad'}">${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}</span>`;
  h.msg.style.opacity = 1; h.msgT = 2;
}

function showCronoResults(race) {
  const k = race.karts[0], id = race.track.def.id;
  const t = k.finishTime, splits = k.splits || [];
  const laps = splits.map((x, i) => x - (i ? splits[i - 1] : 0));
  const best = Math.min(...laps);
  const old = loadGhost(id);
  const improved = !old || t < old.time;
  if (improved) saveGhost(id, { time: t, splits, build: k.build, hz: GHOST_HZ, f: race.ghostRec.length >= 32 ? race.ghostRec : [], name: account.label });
  missionEvent('crono', 1);
  const tb = $('resTable'); tb.innerHTML = '';
  const head = tb.insertRow(); ['', 'Tiempo', ''].forEach((x) => { const th = document.createElement('th'); th.textContent = x; head.appendChild(th); });
  laps.forEach((l, i) => { const r = tb.insertRow(); r.insertCell().textContent = `Vuelta ${i + 1}`; r.insertCell().textContent = fmtTime(l); r.insertCell().textContent = l === best ? '⭐ mejor vuelta' : ''; });
  const tr = tb.insertRow(); tr.className = 'me'; tr.insertCell().textContent = 'TOTAL'; tr.insertCell().textContent = fmtTime(t);
  tr.insertCell().textContent = old ? (improved ? `−${(old.time - t).toFixed(2)} s` : `+${(t - old.time).toFixed(2)} s`) : '';
  $('resTitle').textContent = improved ? (old ? '¡NUEVO RÉCORD PERSONAL!' : '¡PRIMER TIEMPO GUARDADO!') : 'CONTRARRELOJ';
  $('resEst').style.display = 'none';
  const box = $('resCoins'); box.style.display = '';
  box.innerHTML = `<span class="tot">${fmtTime(Math.min(t, old ? old.time : t))}</span><small>Tu récord en ${escapeHtml(race.track.def.name)}${improved ? ' · fantasma guardado 👻' : ''}</small><small class="st"></small>`;
  const st = box.querySelector('.st');
  if (account.loggedIn) {
    st.textContent = 'Subiendo al ranking…';
    account.submitRecord(id, t * 1000, k.build, { hz: GHOST_HZ, f: race.ghostRec, splits })
      .then((r) => { st.textContent = r.improved ? `🏆 ¡Puesto ${r.pos} del ranking mundial!` : `Tu mejor tiempo online sigue siendo ${fmtTime(r.best / 1000)} (puesto ${r.pos})`; delete S.worldCache[id]; })
      .catch((e) => { st.textContent = e.message; });
  } else st.textContent = account.cloud ? 'Inicia sesión para entrar en el ranking mundial.' : '';
  resButtons([['Repetir', '', () => startRace(id)], ['🏆 Ranking', 'alt', () => { quitToMenu(); openRanking(id); }], ['Menú', 'ghost', quitToMenu]]);
  show('results');
}

const RK = { tab: 'playa' };
function openRanking(id) { if (id) RK.tab = id; renderRanking(); show('ranking'); }
function renderRanking() {
  const tabs = $('rkTabs'); tabs.innerHTML = '';
  for (const [id, name] of [...TRACK_ORDER.map((t) => [t, TRACKS[t].name]), ['$coins', '🪙 Monedas ganadas']]) {
    const d = document.createElement('div'); d.className = 'gtab' + (RK.tab === id ? ' sel' : ''); d.textContent = name;
    d.onclick = () => { click(); RK.tab = id; renderRanking(); }; tabs.appendChild(d);
  }
  const tb = $('rkTable'); tb.innerHTML = '';
  const isTrack = RK.tab !== '$coins';
  $('btnRkPlay').style.display = isTrack ? '' : 'none';
  const mine = isTrack ? loadGhost(RK.tab) : null;
  const local = isTrack ? `Tu mejor contrarreloj aquí: <b>${mine ? fmtTime(mine.time) : '—'}</b>. ` : '';
  if (!account.cloud) {
    $('rkInfo').innerHTML = local + 'El ranking mundial necesita las cuentas activadas (README → «Cuentas y tienda»). Tus tiempos de este navegador:';
    const head = tb.insertRow(); ['Circuito', 'Tu mejor tiempo'].forEach((x) => { const th = document.createElement('th'); th.textContent = x; head.appendChild(th); });
    for (const t of TRACK_ORDER) { const g = loadGhost(t); const r = tb.insertRow(); r.insertCell().textContent = TRACKS[t].name; r.insertCell().textContent = g ? fmtTime(g.time) : '—'; }
    return;
  }
  $('rkInfo').innerHTML = local + 'Cargando…';
  const tab = RK.tab;
  (isTrack ? account.ranking(tab) : account.coinRanking()).then((list) => {
    if (RK.tab !== tab || S.screen !== 'ranking') return;
    $('rkInfo').innerHTML = local + (list.length ? (isTrack ? 'Los 20 mejores tiempos (3 vueltas en contrarreloj):' : 'Quién ha ganado más monedas jugando:') : 'Todavía no hay nadie. ¡Sé el primero!') +
      (account.loggedIn ? '' : ' Inicia sesión para aparecer.');
    const head = tb.insertRow(); ['#', 'Piloto', isTrack ? 'Tiempo' : 'Monedas'].forEach((x) => { const th = document.createElement('th'); th.textContent = x; head.appendChild(th); });
    list.forEach((e, i) => {
      const r = tb.insertRow(); if (e.me) r.className = 'me';
      r.insertCell().textContent = ['🥇', '🥈', '🥉'][i] || `${i + 1}º`;
      r.insertCell().textContent = e.name;
      r.insertCell().textContent = isTrack ? fmtTime(e.time_ms / 1000) : `🪙 ${e.total_earned}`;
    });
  }).catch((e) => { if (RK.tab === tab) $('rkInfo').textContent = e.message; });
}
$('btnRanking').onclick = () => { click(); openRanking(); };
// ---------------- controles ----------------
const CTL = { tab: 'kb', back: 'title' };
function openControls(tab) {
  if (tab) CTL.tab = tab;
  CTL.back = S.screen && S.screen !== 'controls' ? S.screen : 'title';
  renderCtl(); show('controls');
}
function renderCtl() {
  const tabs = $('ctlTabs'); tabs.innerHTML = '';
  for (const t of CONTROL_TABS) {
    const d = document.createElement('div'); d.className = 'gtab' + (CTL.tab === t.id ? ' sel' : '');
    d.innerHTML = ICONS[t.ico] || ''; d.append(t.name);
    d.onclick = () => { click(); CTL.tab = t.id; renderCtl(); };
    tabs.appendChild(d);
  }
  renderControls($('ctlBody'), CTL.tab);
}
$('btnControls').onclick = () => { click(); openControls(); };
$('lnkControls').onclick = (e) => { e.preventDefault(); click(); openControls('kb'); };
$('btnPauseCtl').onclick = () => { click(); openControls(); };
$('btnCtlBack').onclick = () => { click(); show(CTL.back === 'pause' && !S.race ? 'title' : CTL.back); };
$('btnRkBack').onclick = () => { click(); show('title'); };
$('btnRkPlay').onclick = () => { click(); S.mode = 'crono'; S.trackId = RK.tab; buildSetup(); show('setup'); };

// ================= CUENTA Y TIENDA =================
let lastCoins = account.coins;
function updateAcct() {
  const chip = $('acctChip');
  chip.querySelector('.who').textContent = account.label;
  for (const w of [chip.querySelector('.wallet'), $('shopWallet')]) {
    w.textContent = account.coins;
    if (account.coins !== lastCoins) { w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump'); }
  }
  lastCoins = account.coins;
}
account.onChange(() => {
  // al cambiar de cuenta, lo que no tengas desbloqueado vuelve a una pieza tuya
  fixOwnedBuilds();
  updateAcct(); updateMissionBadge();
  if (S.screen === 'shop') renderShop();
  if (S.screen === 'account') renderAccount();
});

let acMode = 'login';
function renderAccount(msg = '', ok = false) {
  const inn = account.loggedIn;
  $('acOut').style.display = inn ? 'none' : '';
  $('acIn').style.display = inn ? '' : 'none';
  $('acMsg').textContent = msg; $('acMsg').className = 'note ' + (ok ? 'ok' : 'err');
  if (inn) {
    $('acUser').textContent = '👤 ' + account.user.name;
    $('acCoins').textContent = '🪙 ' + account.coins;
    const n = SHOP_TABS.reduce((a, t) => a + t.list.filter((_, i) => owns(`${t.t}:${i}`)).length, 0);
    const all = SHOP_TABS.reduce((a, t) => a + t.list.length, 0);
    $('acOwned').textContent = `Tienes ${n} de ${all} piezas desbloqueadas. Tu progreso se guarda en la nube: entra con este usuario desde cualquier PC.`;
    return;
  }
  for (const t of document.querySelectorAll('.actabs .gtab')) t.classList.toggle('sel', t.dataset.m === acMode);
  $('btnAcGo').textContent = acMode === 'login' ? 'Entrar' : 'Crear cuenta';
  $('acPass').autocomplete = acMode === 'login' ? 'current-password' : 'new-password';
  const off = !account.cloud;
  $('acInfo').innerHTML = off
    ? 'Las cuentas online aún no están configuradas en esta web (mira «Cuentas y tienda» en el README). Mientras tanto juegas como <b>invitado</b>: tus monedas y desbloqueos se guardan en este navegador.'
    : 'Con una cuenta, tus monedas y lo que desbloquees se guardan en la nube. Sin cuenta juegas como <b>invitado</b> y se guarda solo en este navegador (son monederos separados).';
}
for (const t of document.querySelectorAll('.actabs .gtab')) t.onclick = () => { click(); acMode = t.dataset.m; renderAccount(); };
async function accountGo() {
  const name = $('acName').value, pass = $('acPass').value;
  $('btnAcGo').disabled = true; renderAccount(acMode === 'login' ? 'Entrando…' : 'Creando cuenta…', true);
  try {
    if (acMode === 'login') await account.login(name, pass); else await account.signup(name, pass);
    $('acPass').value = '';
    renderAccount(acMode === 'login' ? '¡Hola de nuevo!' : '¡Cuenta creada! Empiezas con 300 🪙', true);
  } catch (e) { renderAccount(e.message); }
  $('btnAcGo').disabled = false;
}
$('btnAcGo').onclick = () => { click(); accountGo(); };
$('acPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') accountGo(); });
$('acctChip').onclick = () => { click(); renderAccount(); show('account'); };
$('btnAcBack').onclick = () => { click(); show('title'); };
$('btnAcOut').onclick = () => { click(); account.logout(); renderAccount('Sesión cerrada. Ahora juegas como invitado.', true); };
$('btnAcShop').onclick = () => { click(); openShop(); };

const SH = { tab: 0, sel: null };
function itemThumb(t, i) {
  if (t === 'c') return portrait(i);
  if (t === 'k') return kartThumb(i);
  if (t === 'w') return wheelThumb(i);
  return null;
}
function openShop() { SH.sel = null; renderShop(); show('shop'); }
function renderShop() {
  updateAcct();
  const tabsEl = $('shopTabs'), grid = $('shopGrid');
  tabsEl.innerHTML = ''; grid.innerHTML = '';
  SHOP_TABS.forEach((tb, ti) => {
    const locked = tb.list.filter((_, i) => !owns(`${tb.t}:${i}`)).length;
    const d = document.createElement('div'); d.className = 'gtab' + (SH.tab === ti ? ' sel' : '');
    d.textContent = tb.name + (locked ? ` (${locked})` : ' ✓');
    d.onclick = () => { click(); SH.tab = ti; SH.sel = null; renderShop(); };
    tabsEl.appendChild(d);
  });
  const tb = SHOP_TABS[SH.tab];
  grid.className = 'ggrid' + (tb.t === 'p' ? ' paints' : '');
  // por defecto, el primero que no tengas
  if (SH.sel == null || !SH.sel.startsWith(tb.t + ':')) {
    const i = tb.list.findIndex((_, j) => !owns(`${tb.t}:${j}`));
    SH.sel = `${tb.t}:${Math.max(0, i)}`;
  }
  const base = S.builds[0];
  tb.list.forEach((it, i) => {
    const key = `${tb.t}:${i}`, own = owns(key);
    const d = document.createElement('div');
    d.className = 'gcard' + (SH.sel === key ? ' sel' : '') + (own ? ' owned' : ' locked');
    const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = own ? '✓' : priceOf(key); d.appendChild(pr);
    const src = itemThumb(tb.t, i);
    if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; d.appendChild(im); }
    else {
      const sw = document.createElement('div'); sw.className = 'swatch';
      sw.style.background = it.c == null ? `conic-gradient(${hex(CHARACTERS[base.c].body)} 0 50%, ${hex(CHARACTERS[base.c].head)} 0)` : hex(it.c);
      d.appendChild(sw);
    }
    const b = document.createElement('b'); b.textContent = it.name; d.appendChild(b);
    d.onclick = () => { click(); SH.sel = key; renderShop(); };
    grid.appendChild(d);
  });
  // detalle: se prueba sobre tu kart actual
  const [t, si] = SH.sel.split(':'); const idx = +si, it = tb.list[idx];
  const tryB = { ...base, [t]: idx };
  $('shopName').textContent = it.name;
  $('shopDesc').textContent = t === 'c' ? `${it.desc} (${it.weight})` : t === 'p' ? 'Color de la carrocería' : it.desc;
  spreview.set(tryB);
  renderStats($('shopStats'), tryB);
  const own = owns(SH.sel), price = priceOf(SH.sel), equipped = base[t] === idx;
  const btn = $('btnBuy');
  btn.disabled = (own && equipped) || (!own && account.coins < price);
  btn.textContent = own ? (equipped ? 'Equipado' : 'Equipar') : `Comprar · 🪙 ${price}`;
  $('shopMsg').className = 'note err';
  $('shopMsg').textContent = !own && account.coins < price ? `Te faltan ${price - account.coins} 🪙. ¡A correr!` : '';
}
$('btnBuy').onclick = async () => {
  click();
  const key = SH.sel, [t, si] = key.split(':');
  const equip = () => { S.builds[0] = normBuild({ ...S.builds[0], [t]: +si }); saveBuild(0, S.builds[0]); };
  if (owns(key)) { equip(); renderShop(); return; }
  $('btnBuy').disabled = true;
  try {
    await account.buy(key);
    audio.sfx('coin'); equip(); renderShop();
    $('shopMsg').className = 'note ok'; $('shopMsg').textContent = '¡Desbloqueado y equipado!';
  } catch (e) { renderShop(); $('shopMsg').className = 'note err'; $('shopMsg').textContent = e.message; }
};
$('btnShop').onclick = () => { click(); openShop(); };
$('btnShopBack').onclick = () => { click(); show('title'); };

/** Cambia en memoria (sin guardar) las piezas que esta cuenta no tiene, para que tu elección vuelva al entrar con tu cuenta. */
function fixOwnedBuilds() {
  S.builds = S.builds.map((b, p) => fixBuild(normBuild(loadBuildRaw(p) || b), owns));
}
function loadBuildRaw(p) { try { const v = JSON.parse(localStorage.getItem('kartopia.build.' + p)); return v ? normBuild(v) : null; } catch { return null; } }
fixOwnedBuilds(); updateAcct(); updateMissionBadge();
account.init().then(() => { fixOwnedBuilds(); updateAcct(); });

// ganchos de depuración para pruebas automáticas
// ---------- versión y novedades ----------
setLabel($('btnVersion'), 'v' + VERSION);
$('btnVersion').onclick = () => {
  click();
  $('clBody').innerHTML = CHANGELOG.map((e, i) => `<div class="clv${i ? '' : ' cur'}"><h4><span class="vtag">v${e.v}</span>${e.title}<small>${e.date}</small></h4><ul>${e.items.map((t) => `<li>${t}</li>`).join('')}</ul></div>`).join('');
  $('changelog').classList.add('on'); $('clBody').scrollTop = 0;
};
$('btnClClose').onclick = () => { click(); $('changelog').classList.remove('on'); };
$('changelog').onclick = (e) => { if (e.target.id === 'changelog') $('changelog').classList.remove('on'); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('changelog').classList.contains('on')) { e.stopPropagation(); $('changelog').classList.remove('on'); } }, true);

window.__kart = { S, gfx, startRace, show, getTrack, buildSetup, openOnline, account };

// enlace de invitación: ?sala=CODIGO
const salaParam = new URLSearchParams(location.search).get('sala');
if (salaParam) openOnline(salaParam.toUpperCase());

// iconos de los menús y animación de entrada de la pantalla de inicio
fillIcons();
$('title').classList.add('enter'); setTimeout(() => $('title').classList.remove('enter'), 1600);
