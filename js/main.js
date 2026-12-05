// Kartopía — bucle principal, menús y HUD (1 jugador o 2 en pantalla dividida).
import { TRACKS, TRACK_ORDER, CUPS, ARENAS, ARENA_ORDER, OPEN_ORDER, buildTrack, wrapAngle } from './track.js';
import { createRace, updateRace, standings, GHOST_HZ, CUP_POINTS, ITEM_INFO, ITEM_IDS, ITEM_AFTER_USE, PICKABLE_ITEMS, DIRECTIONAL, STAR_TIME, INK_TIME, FREEZE_TIME, MAGNET_TIME, GHOST_TIME, NITRO_PULSE, tickItemTimers, ruleTopMul, CROWN_GOAL, trackClock, FALL_COINS } from './race.js';
import { initAnalytics, track as trackEvent, analyticsEnabled, setAnalyticsEnabled } from './analytics.js';
import { aiControl, rubberBand } from './ai.js';
import { CHARACTERS, KARTS, WHEELS, PAINTS, STAT_KEYS, STAT_MAX, normBuild, signatureBuild, randomBuild, buildPoints, buildStats, paintColor } from './garage.js';
import { portrait, portraitHappy, kartThumb, wheelThumb } from './models.js';
import { GameRenderer, KartPreview, gfxSetting } from './render.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Net, netAvailable } from './net.js';
import { encodeSnap, encodePose, applyPose, applyHostFields, applyInterpolated, SnapBuffer, PoseBuffer, NET_EVENTS, PROJ_TYPES } from './online.js';
import { account } from './account.js';
import { MissionTracker } from './missions.js';
import { ICONS, fillIcons } from './icons.js';
import { VERSION, CHANGELOG } from './version.js';
import { achievements, ACHIEVEMENTS } from './achievements.js';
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
  { id: 'copa3', name: 'Copa Trueno (3 carreras)', ico: 'bolt' }, { id: 'copa4', name: 'Copa Vértigo (3 carreras)', ico: 'mountain' }, { id: 'copa5', name: 'Copa Derrape (3 carreras)', ico: 'drift' }, { id: 'carrera', name: 'Carrera rápida', ico: 'flag' },
  { id: 'supervivencia', name: 'Supervivencia (cae el último)', ico: 'skull' }, { id: 'batalla', name: 'Batalla de globos', ico: 'balloon' },
  { id: 'corona', name: 'Rey de la corona', ico: 'crown' }, { id: 'cazamonedas', name: 'Caza de monedas', ico: 'coin' },
  { id: 'infeccion', name: 'Infección', ico: 'virus' }, { id: 'bombacaliente', name: 'Bomba caliente', ico: 'bomb' },
  { id: 'personalizada', name: 'Personalizada', ico: 'sliders' }, { id: 'crono', name: 'Contrarreloj', ico: 'stopwatch' }];
const ONLINE_MODES = () => MODES.filter((m) => m.id !== 'crono');
const isCrono = () => S.mode === 'crono' && !S.online;
/** Modos en los que se elige circuito (o arena, en batalla). */
const PICKS_TRACK = new Set(['carrera', 'crono', 'supervivencia', 'personalizada', 'batalla', 'corona', 'cazamonedas', 'infeccion', 'bombacaliente']);
/** Modos de la explanada abierta → regla de la batalla. */
const ARENA_RULES = { corona: 'corona', cazamonedas: 'monedas', infeccion: 'infeccion', bombacaliente: 'bomba' };
/** ¿El modo se juega en una arena (en vez de un circuito)? */
const isArenaMode = (mode) => mode === 'batalla' || !!ARENA_RULES[mode];
const trackListFor = (mode) => (ARENA_RULES[mode] ? OPEN_ORDER : mode === 'batalla' ? ARENA_ORDER : TRACK_ORDER);
const trackName = (id) => (TRACKS[id] || ARENAS[id] || {}).name || id;
/** Opciones por defecto de la carrera personalizada. items: null = todos. */
const CUSTOM_DEF = { type: 'race', laps: 3, rivals: 7, items: null, coins: 20, speed: 1, elim: 25, fair: false };
function loadCustom() { try { return { ...CUSTOM_DEF, ...JSON.parse(localStorage.getItem('kartopia.custom')) }; } catch { return { ...CUSTOM_DEF }; } }
function saveCustom(c) { try { localStorage.setItem('kartopia.custom', JSON.stringify(c)); } catch { /* sin almacenamiento */ } }
/** Opciones de createRace para un modo del menú. */
function raceOpts(mode, cu) {
  if (mode === 'supervivencia') return { mode: 'survival' };
  if (mode === 'batalla') return { mode: 'battle' };
  if (ARENA_RULES[mode]) return { mode: 'battle', rule: ARENA_RULES[mode] };
  if (mode === 'personalizada' && cu) {
    return { mode: cu.type === 'survival' ? 'survival' : 'race', laps: cu.laps, items: cu.items, maxCoins: cu.coins, speed: cu.speed, elimEvery: cu.elim, fair: !!cu.fair };
  }
  return { mode: 'race' };
}
/** Empieza una copa (si el modo es una copa) o una carrera suelta. */
function beginMode(mode, trackId, custom = S.custom) {
  S.play = { mode, custom: mode === 'personalizada' ? { ...custom } : null };
  const cup = CUPS.find((c) => c.id === mode);
  if (cup) { S.cup = { points: new Map(), idx: 0, tracks: cup.tracks, name: cup.name }; startRace(cup.tracks[0]); }
  else {
    S.cup = null;
    const list = trackListFor(mode);
    startRace(list.includes(trackId) ? trackId : list[0]);
  }
}
const PCOLORS = ['#ffd23f', '#22d3ee'];
const PNAMES = ['J1', 'J2'];

const S = {
  screen: 'title', mode: 'copa', diff: 1, players: 1, builds: [loadBuild(0), loadBuild(1)], picking: 0, gtab: 'c', trackId: 'playa',
  cup: null, race: null, track: null, paused: false, resultsShown: false, humanIds: [0], arenaId: 'coliseo', custom: loadCustom(), play: { mode: 'copa', custom: null },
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
  const keep = gridEl.dataset.tab === state.tab ? gridEl.scrollTop : null; // al elegir, la lista no vuelve al principio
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
/** Lista vertical con scroll (si la rejilla está dentro de un .carousel): conserva la posición o centra lo elegido. */
function carouselAfterRender(grid, keep, tab) {
  if (!grid.parentElement?.classList.contains('carousel')) return;
  grid.dataset.tab = tab;
  grid.style.scrollBehavior = 'auto';
  if (keep != null) grid.scrollTop = keep;
  else {
    // la lista puede estar oculta (otro paso del menú): se centra en cuanto se vea
    requestAnimationFrame(() => { const sel = grid.querySelector('.sel'); grid.scrollTop = sel ? Math.max(0, sel.offsetTop - grid.clientHeight / 2 + sel.offsetHeight / 2) : 0; });
  }
  grid.style.scrollBehavior = '';
}
/** Comprar desde el garaje: primer clic pide confirmación, el segundo compra. */
function buyInGarage(d, gridEl, key, onPick) {
  for (const o of gridEl.querySelectorAll('.confirm, .cant')) if (o !== d) o.classList.remove('confirm', 'cant');
  if (account.coins < priceOf(key)) { d.classList.add('cant'); audio.sfx('driftCancel'); setTimeout(() => d.classList.remove('cant'), 1400); return; }
  if (!d.classList.contains('confirm')) { d.classList.add('confirm'); return; }
  d.classList.remove('confirm');
  const price = priceOf(key);
  account.buy(key).then(() => { audio.sfx('coin'); trackEvent('compra', { objeto: key, precio: price }); onPick(); }).catch((e) => { d.classList.add('cant'); d.title = e.message; flashToast(e.message); });
}
function flashToast(text) {
  const f = $('toast');
  f.textContent = text; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
const tracksBuilt = {};
const getTrack = (id) => (tracksBuilt[id] ||= buildTrack(TRACKS[id] || ARENAS[id]));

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

/** Pasos del menú: 1 modo, 2 piloto y kart, 3 circuito (solo en los modos que lo eligen). */
const lastStep = () => (PICKS_TRACK.has(S.mode) ? 3 : 2);
function renderSteps() {
  S.setupStep = Math.max(1, Math.min(S.setupStep || 1, lastStep()));
  const names = ['Modo de juego', 'Piloto y kart', isArenaMode(S.mode) ? 'Arena' : 'Circuito'];
  const st = $('steps'); st.innerHTML = '';
  names.forEach((n, i) => {
    const d = document.createElement('div'); const k = i + 1;
    d.className = 'st' + (k === S.setupStep ? ' on' : k < S.setupStep ? ' done' : '') + (k > lastStep() ? ' skip' : '');
    d.innerHTML = `<b>${k < S.setupStep ? '✓' : k}</b>`; d.append(n);
    d.onclick = () => { click(); goStep(k); };
    st.appendChild(d);
  });
  ['stepMode', 'stepKart', 'stepTrack'].forEach((id, i) => { $(id).style.display = i + 1 === S.setupStep ? '' : 'none'; });
  setLabel($('btnStart'), S.setupStep < lastStep() ? 'SIGUIENTE ▶' : '¡A CORRER!');
  setLabel($('btnBack'), S.setupStep > 1 ? 'Atrás' : 'Volver');
}
function goStep(k) {
  if (k === S.setupStep) return;
  S.setupStep = k; buildSetup();
  const p = $('stepMode').closest('.panel'); if (p) p.scrollTop = 0;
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
  $('trackSec').style.display = PICKS_TRACK.has(S.mode) ? '' : 'none';
  $('trackSec').querySelector('h3').lastChild.textContent = isArenaMode(S.mode) ? 'Arena' : 'Circuito';
  renderCronoSetup();
  renderCustom($('customSec'), S.mode === 'personalizada' ? S.custom : null, (c) => { S.custom = c; saveCustom(c); buildSetup(); });
  const battle = isArenaMode(S.mode);
  if (battle && !trackListFor(S.mode).includes(S.arenaId)) S.arenaId = trackListFor(S.mode)[0];
  const tr = $('tracks'); tr.innerHTML = '';
  trackListFor(S.mode).forEach((id) => {
    const t = getTrack(id);
    const sel = battle ? S.arenaId === id : S.trackId === id;
    const d = trackCard(id, t, sel); d.style.setProperty('--i', tr.children.length);
    d.onclick = () => { click(); if (battle) S.arenaId = id; else S.trackId = id; buildSetup(); }; tr.appendChild(d);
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
  renderSteps();
}

/**
 * Panel de opciones de la carrera personalizada. cfg null → oculto. onChange null → solo lectura (invitados online).
 */
function renderCustom(el, cfg, onChange) {
  el.style.display = cfg ? '' : 'none';
  if (!cfg) return;
  el.innerHTML = '<h3>' + (ICONS.sliders || '') + 'Personalizada</h3>';
  const set = (k, v) => onChange && onChange({ ...cfg, [k]: v });
  const row = (label, choices, key) => {
    const r = document.createElement('div'); r.className = 'cusrow';
    const l = document.createElement('span'); l.className = 'cuslbl'; l.textContent = label; r.appendChild(l);
    const o = document.createElement('div'); o.className = 'opts mini'; r.appendChild(o);
    choices.forEach(([v, t]) => { const d = opt(o, t, cfg[key] === v, () => set(key, v)); if (!onChange) d.classList.add('ro'); });
    el.appendChild(r);
  };
  row('Tipo', [['race', 'Carrera'], ['survival', 'Supervivencia']], 'type');
  row('Reglas', [[false, 'Normales'], [true, '⚖️ Competitivo']], 'fair');
  if (cfg.fair) { const n = document.createElement('div'); n.className = 'cusnote'; n.textContent = 'Competitivo: la IA no te «persigue» con goma elástica y todos reciben los mismos objetos vayan donde vayan, sin cometa, rayo, tinta ni imán.'; el.appendChild(n); }
  if (cfg.type === 'race') row('Vueltas', [1, 2, 3, 4, 5, 7, 9].map((n) => [n, String(n)]), 'laps');
  else row('Eliminación cada', [[15, '15 s'], [25, '25 s'], [40, '40 s']], 'elim');
  row(S.online ? 'IA (máx.)' : 'Rivales IA', [0, 1, 3, 5, 7].map((n) => [n, String(n)]), 'rivals');
  row('Velocidad', [[1, 'Normal'], [1.2, 'Rápida'], [1.4, 'Turbo']], 'speed');
  row('Monedas (límite)', [[0, 'Sin monedas'], [5, '5'], [10, '10'], [20, '20']], 'coins');
  // objetos: todos / ninguno / a elegir
  const r = document.createElement('div'); r.className = 'cusrow';
  r.innerHTML = '<span class="cuslbl">Objetos</span>';
  const o = document.createElement('div'); o.className = 'itchips'; r.appendChild(o);
  const on = (id) => !cfg.items || cfg.items.includes(id);
  const all = document.createElement('button'); all.className = 'itall'; all.textContent = cfg.items && !cfg.items.length ? 'Ninguno' : !cfg.items ? 'Todos' : `${cfg.items.length} de ${PICKABLE_ITEMS.length}`;
  all.title = 'Todos / ninguno';
  all.onclick = () => { click(); set('items', cfg.items && !cfg.items.length ? null : []); };
  if (!onChange) all.disabled = true;
  o.appendChild(all);
  for (const id of PICKABLE_ITEMS) {
    const b = document.createElement('button'); b.className = 'itchip' + (on(id) ? ' on' : '');
    b.textContent = ITEM_INFO[id].icon; b.title = ITEM_INFO[id].name;
    if (!onChange) b.disabled = true;
    b.onclick = () => {
      click();
      const cur = cfg.items ? [...cfg.items] : [...PICKABLE_ITEMS];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      set('items', next.length === PICKABLE_ITEMS.length ? null : next);
    };
    o.appendChild(b);
  }
  el.appendChild(r);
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
  if (TRACK_IMG[id] !== 'no') { // circuitos y arenas: assets/tracks/<id>.jpg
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
  // explanada: se dibuja el borde exterior (el muro), no el círculo central
  const samples = t.open ? t.samples.map((p) => ({ x: p.x * t.outerR / t.radius, z: p.z * t.outerR / t.radius })) : t.samples;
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
  if (t.open) { g.fillStyle = opts.fill || '#ff2f86'; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; } // explanada: todo es pista
  g.strokeStyle = opts.outline || '#ffffff'; g.lineWidth = opts.w ? opts.w + 4 : 8; g.stroke();
  g.strokeStyle = opts.fill || '#ff2f86'; g.lineWidth = opts.w || 4; g.stroke();
  // rocas de la explanada
  g.fillStyle = opts.outline || '#0d1b4f';
  for (const o of t.solids || []) { const [x, y] = tf(o.x, o.z); g.beginPath(); g.arc(x, y, Math.max(2, o.r * sc), 0, Math.PI * 2); g.fill(); }
  return tf;
}

$('btnPlay').onclick = () => { click(); S.setupStep = 1; buildSetup(); show('setup'); };
$('btnBack').onclick = () => { click(); if (S.setupStep > 1) goStep(S.setupStep - 1); else show('title'); };
$('btnStart').onclick = () => {
  click();
  if (S.setupStep < lastStep()) { goStep(S.setupStep + 1); return; }
  beginMode(S.mode, isArenaMode(S.mode) ? S.arenaId : S.trackId);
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
  const cu = S.play.mode === 'personalizada' && S.play.custom;
  // supervivencia necesita al menos dos karts
  const nAi = cu ? Math.max(cu.type === 'survival' && n < 2 ? 1 : 0, Math.min(cu.rivals, GRID_SIZE - n)) : GRID_SIZE - n;
  const ais = aiRacers(humans.map((h) => h.build), nAi, n, S.diff);
  // los humanos salen al final de la parrilla en la primera carrera
  const grid = [...ais, ...humans];
  if (S.cup) S.cup.racers = grid;
  return grid;
}

function makeOnlineRacers() {
  const L = S.online.lobby;
  const humans = L.players.map((pl, i) => racerFromBuild({ id: i, name: pl.name, isPlayer: true, skill: 1,
    pid: pl.pid, remote: pl.pid !== 'host', label: pl.pid !== 'host' ? pl.name : undefined }, pl.build));
  const free = Math.max(0, GRID_SIZE - humans.length);
  const nAi = S.play.mode === 'personalizada' && S.play.custom ? Math.min(S.play.custom.rivals, free) : free;
  const ais = aiRacers(humans.map((h) => h.build), Math.max(humans.length < 2 ? 1 : 0, nAi), humans.length, L.diff);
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
    d.innerHTML = '<div class="lap"></div><div class="tag"></div><div class="time"></div><div class="itembox"></div><div class="itembox2"></div><div class="itemname"></div>' +
      '<canvas class="minimap" width="400" height="400"></canvas><div class="coins"></div><div class="speed"></div><div class="pos"></div><div class="msg"></div><div class="rank"></div><div class="ink"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="warn"><b class="arrow">▲</b><span>🚀 ¡MISIL!</span><small></small></div><div class="draftbar"><i></i></div><div class="spec"></div>' +
      '<div class="laptime"></div><div class="bigtimer"></div><div class="feed"></div><div class="speedfx"></div><div class="startq">Acelera cuando se encienda la 2ª luz → ¡turbo de salida! (antes, se ahoga el motor)</div>';
    wrap.appendChild(d);
    const q = (c) => d.querySelector('.' + c);
    const h = { el: d, lap: q('lap'), tag: q('tag'), time: q('time'), item: q('itembox'), item2: q('itembox2'), itemname: q('itemname'), mm: q('minimap'),
      speed: q('speed'), pos: q('pos'), msg: q('msg'), rank: q('rank'), ink: q('ink'), warn: q('warn'), warnArrow: q('arrow'), warnDist: q('warn').querySelector('small'),
      draft: q('draftbar'), laptime: q('laptime'), bigtimer: q('bigtimer'), feed: q('feed'), speedfx: q('speedfx'), startq: q('startq'), lapStart: 0, lastLap: 0, bestLap: 0, shownPos: -1, draftFill: q('draftbar').querySelector('i'), spec: q('spec'), warnBeep: 0, rankKey: '', coins: q('coins'), lastCoins: -1, msgT: 0, lastIcon: '' };
    if (n > 1) { h.tag.textContent = `JUGADOR ${p + 1}`; h.tag.style.background = PCOLORS[p]; h.tag.style.color = '#14102a'; }
    else h.tag.style.display = 'none';
    S.hud.push(h);
  }
  $('help').textContent = n > 1
    ? 'J1: WASD · Espacio derrape · E objeto ▲ · Q objeto ▼   |   J2: flechas · Shift dcho. derrape · Enter objeto ▲ · - objeto ▼   |   Esc pausa · M silencio'
    : 'Flechas/WASD conducir · Espacio derrapar · E lanzar objeto adelante · X atrás · Esc pausa · M silencio';
}

function startRace(trackId) {
  cancelReplay();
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
  S.race = createRace(track, racers, Math.random, { timeTrial: isCrono(), ...raceOpts(S.play.mode, S.play.custom) });
  if (S.race.timeTrial) loadGhosts(S.race);
  S.raceStartAt = performance.now();
  trackEvent('carrera_inicio', { circuito: trackId, modo: S.play.mode, online: !!S.online, jugadores: S.humanIds.length, rivales: racers.length, dificultad: S.diff, copa: S.cup ? S.cup.id || S.play.mode : null, carrera_copa: S.cup ? S.cup.idx + 1 : null });
  if (S.online) {
    S.online.poses = new Map(); S.online.uses = new Map(); S.online.evBuf = []; S.online.lastSnap = 0;
    S.online.seen = new Map(racers.filter((r) => r.remote).map((r) => [r.pid, performance.now() + 4000]));
    S.online.startMsg = { t: 'start', trackId, play: S.play, racers: racers.map((r) => ({ id: r.id, name: r.name, build: r.build,
      isPlayer: r.isPlayer, pid: r.pid, skill: r.skill })) };
    S.online.net.broadcast(S.online.startMsg);
  }
  gfx.setViews(S.humanIds);
  gfx.buildWorld(track, CHARACTERS);
  gfx.resetCamera(S.race);
  S.resultsShown = false; S.paused = false;
  buildHUD(S.humanIds.length);
  for (const e of document.querySelectorAll('.phud')) { e.classList.toggle('tt', !!S.race.timeTrial); e.classList.toggle('modes', S.race.mode !== 'race'); }
  show('none');
  $('hud').classList.add('on');
  input.enabled = true;
  audio.init();
  audio.startMusic(musicIdx(trackId));
  // mini-mapa estático
  S.mmBase = document.createElement('canvas'); S.mmBase.width = 400; S.mmBase.height = 400;
  S.mmTf = drawTrackThumb(S.mmBase, track, { pad: 30, w: 10, fill: '#ffffffcc', outline: '#0009' });
  flashMsg(track.def.name, 2.2);
}

/** Música: cada circuito la suya; las arenas usan la de su tema. */
function musicIdx(id) { const i = TRACK_ORDER.indexOf(id); return i >= 0 ? i : TRACK_ORDER.indexOf(ARENAS[id]?.theme) ; }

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
  recordFrame(race);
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
      k.topMul = ruleTopMul(race, k);
    } else {
      controls.set(k.id, aiControl(k, race, dt));
      // competitivo: la IA no se acelera ni se frena según vaya respecto al jugador
      k.topMul = hi >= 0 ? 0.95 : race.mode === 'battle' ? ruleTopMul(race, k) : race.fair ? k.skill : rubberBand(k, leader);
    }
    k._steer = controls.get(k.id).steer;
  }
  updateRace(race, dt, controls);
  if (O) for (const e of race.events) if (NET_EVENTS.has(e.type)) O.evBuf.push(e);
  handleEvents(race);
}

const MISSION_EVENTS = { miniturbo1: 'mini', miniturbo2: 'mini', miniturbo3: 'mini', trickBoost: 'trick', coin: 'coin', shortcut: 'shortcut' };
function handleEvents(race) {
  const near = (id, d) => {
    const k = race.karts.find((x) => x.id === id);
    return !k || race.karts.some((h) => h.isPlayer && Math.hypot(h.x - k.x, h.z - k.z) < d);
  };
  for (const e of race.events) {
    const hi = humanIdx(e.kart);
    const mine = hi >= 0;
    if (mine) { const mev = MISSION_EVENTS[e.type]; if (mev) missionEvent(mev); }
    achEvent(race, e, mine, hi);
    if (mine && e.net && S.online?.me) {
      const me = S.online.me;
      if (e.type === 'hit') { me.spin = 1.15; me.speed *= 0.3; me.boost = 0; me.drift.dir = 0; me.drift.charge = 0; if (e.cause === 'hielo') { me.spin = me.frozen = FREEZE_TIME; } }
      if (e.type === 'use' && e.item === 'iman') me.magnet = MAGNET_TIME;
      if (e.type === 'use' && e.item === 'fantasma') { me.ghost = GHOST_TIME; me.spin = 0; }
      if (e.type === 'use' && e.item === 'turbo') me.boost = Math.max(me.boost, 1.5);
      if (e.type === 'nitro') me.boost = Math.max(me.boost, NITRO_PULSE);
      if (e.type === 'use' && e.item === 'cometa') { me.star = STAR_TIME; me.spin = 0; me.boost = Math.max(me.boost, 0.6); }
      if (e.type === 'inked') { me.ink = INK_TIME; me.speed *= 0.85; }
      if (e.type === 'shrunk') me.speed *= 0.6;
    }
    switch (e.type) {
      case 'beep': audio.sfx('beep'); setLights(4 - e.n); break;
      case 'go': audio.sfx('go'); setLights(4); flashMsg('¡YA!', 1); setTimeout(() => setLights(-1), 900); break;
      case 'lap': if (mine) lapDone(race, hi); if (mine && e.lap === race.laps && race.mode === 'race') audio.finalLap();
        if (mine) { if (e.lap === race.laps) { audio.sfx('finalLap'); flashMsg('¡VUELTA FINAL!', 1.8, hi); } else { audio.sfx('lap'); flashMsg(`VUELTA ${e.lap}`, 1.2, hi); } } break;
      case 'finish': if (mine) { lapDone(race, hi); raceRecord(race, hi); }
        if (mine && !race.timeTrial) { missionEvent('finish'); if (e.place === 1) missionEvent('win'); if (e.place <= 3) missionEvent('podium'); if (S.online) missionEvent('online'); }
        { const fk = race.karts.find((x) => x.id === e.kart); if (fk && (fk.isPlayer || fk.pid)) feed(`🏁 <b>${escapeHtml(fk.name)}</b> llega ${ord(e.place)}`); }
        if (mine) voiceOf(e.kart, 'win', 0);
        if (mine) { audio.sfx('finish'); flashMsg(race.mode === 'race' ? `¡META! ${ord(e.place)}` : '🏆 ¡HAS GANADO!', 3, hi); gfx.finishCam?.(e.kart); }
        if (mine && REC && REC.race === S.race && REC.finishAt == null) { REC.finishAt = REC.lastT ?? race.time; REC.kartId = e.kart; }
        break;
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
        if (mine && e.item === 'nitro') flashMsg(`🔥 ¡MACHACA LA ${S.humanIds.length > 1 && hi > 0 ? 'TECLA' : 'E'}!`, 1.3, hi);
        if (e.item === 'rayo') { $('flash').style.opacity = 0.8; setTimeout(() => { $('flash').style.opacity = 0; }, 120); audio.sfx('shrunk'); }
        break;
      case 'hit': voiceOf(e.kart, 'ouch', 25); hitFeed(race, e);
        if (e.by !== e.kart && humanIdx(e.by) >= 0 && HIT_ICON[e.cause]) missionEvent('hit'); if (mine) { audio.sfx('hit'); gfx.addShake(e.kart, 0.4); if (e.cause === 'hielo') flashMsg('🧊 ¡CONGELADO!', 1, hi); else if (e.lost) flashMsg(`−${e.lost} 🪙`, 0.9, hi); } else if (near(e.kart, 30)) audio.sfx('hit'); break;
      case 'coin': if (mine) audio.sfx('coin'); break;
      case 'nitro': if (mine) audio.sfx('miniturbo1'); break;
      case 'eliminated': {
        if (e.end) { if (mine) flashMsg('🏁 ¡SE ACABÓ!', 2.5, hi); break; } // reparto final de puestos
        const k = race.karts.find((x) => x.id === e.kart);
        if (k && (k.isPlayer || k.pid || mine)) feed(`💀 <b>${escapeHtml(k.name)}</b> eliminado · quedan ${e.left}`);
        else if (k) feed(`💀 ${escapeHtml(k.name)} eliminado`, 3);
        audio.sfx(mine ? 'eliminated' : 'elimOther');
        if (e.left <= 3 && e.left > 1 && !audio.intensity) { audio.finalLap(); feed(`🔥 ¡Quedan ${e.left}!`); }
        if (mine) { flashMsg('💀 ¡ELIMINADO!', 2.5, hi); watchOther(race, hi); }
        break;
      }
      case 'balloon': if (mine) flashMsg(e.left ? `🎈 −1 · te quedan ${e.left}` : '💥 ¡SIN GLOBOS!', 1.2, hi); if (mine || near(e.kart, 40)) audio.sfx('pop'); break;
      case 'zap': if (mine) { flashMsg('⛈️ ¡RAYO!', 1.2, hi); $('flash').style.opacity = 0.6; setTimeout(() => { $('flash').style.opacity = 0; }, 100); } if (mine || near(e.kart, 50)) audio.sfx('thunder'); break;
      case 'cloudPass': if (mine) { flashMsg('⛈️ ¡TE HAN PASADO LA NUBE!', 1.3, hi); audio.sfx('cloud'); } if (humanIdx(e.from) >= 0) { flashMsg('⛈️ ¡NUBE PASADA!', 1, humanIdx(e.from)); audio.sfx('cloud'); } break;
      case 'crown': {
        const k = race.karts.find((x) => x.id === e.kart), byMe = humanIdx(e.from) >= 0;
        if (mine) { audio.sfx('trick'); flashMsg(e.from >= 0 ? '👑 ¡CORONA ROBADA!' : '👑 ¡TIENES LA CORONA!', 1.3, hi); }
        if (byMe) { audio.sfx('block'); flashMsg('👑 ¡TE HAN QUITADO LA CORONA!', 1.3, humanIdx(e.from)); }
        if (k && !mine) feed(`👑 <b>${escapeHtml(k.name)}</b> tiene la corona`, 3);
        break;
      }
      case 'crownDrop': if (mine) flashMsg('👑 ¡SE TE HA CAÍDO LA CORONA!', 1.2, hi); break;
      case 'coinDrop': if (mine) flashMsg(`−${e.n} 🪙`, 0.9, hi); if (mine || near(e.kart, 30)) audio.sfx('coin'); break;
      case 'infect': {
        const k = race.karts.find((x) => x.id === e.kart);
        if (mine) { audio.sfx('shrunk'); flashMsg(e.by < 0 ? '🦠 ¡ERES EL PACIENTE CERO! ¡CONTAGIA A TODOS!' : '🦠 ¡TE HAN CONTAGIADO!', 1.8, hi); }
        if (humanIdx(e.by) >= 0) { audio.sfx('trick'); flashMsg('🦠 ¡CONTAGIADO!', 1, humanIdx(e.by)); }
        if (k) feed(e.by < 0 ? `🦠 <b>${escapeHtml(k.name)}</b> es el paciente cero` : `🦠 ${escapeHtml(k.name)} se ha contagiado`, 3);
        break;
      }
      case 'bombGet': {
        const k = race.karts.find((x) => x.id === e.kart);
        if (mine) { audio.sfx('warn'); flashMsg('💣 ¡TE HA TOCADO LA BOMBA! ¡PÁSALA!', 1.6, hi); }
        if (k) feed(`💣 <b>${escapeHtml(k.name)}</b> tiene la bomba`, 3);
        break;
      }
      case 'bombPass': if (mine) { audio.sfx('warn'); flashMsg('💣 ¡TE HAN PASADO LA BOMBA!', 1.3, hi); } if (humanIdx(e.from) >= 0) { audio.sfx('catch'); flashMsg('💣 ¡BOMBA PASADA!', 1, humanIdx(e.from)); } break;
      case 'bombBoom': audio.sfx('boom'); if (mine) { $('flash').style.opacity = 0.7; setTimeout(() => { $('flash').style.opacity = 0; }, 140); } break;
      case 'catch': if (mine) { audio.sfx('catch'); if (e.again) flashMsg('🪃 ¡OTRO TIRO!', 0.9, hi); } break;
      // Copa Vértigo: caídas, dron, géiseres y caminos
      case 'fall': case 'splash': if (mine) { audio.sfx(e.type); gfx.addShake(e.kart, 0.3); flashMsg(`${e.type === 'splash' ? '🌊 ¡AL AGUA!' : '😱 ¡AL VACÍO!'} −🎁 −${FALL_COINS} 🪙`, 1.6, hi); } else if (near(e.kart, 30)) audio.sfx(e.type); break;
      case 'drone': if (mine) audio.sfx('drone'); break;
      case 'geyser': if (mine) { audio.sfx('geyser'); flashMsg('💨 ¡GÉISER!', 0.7, hi); } break;
      case 'route': if (mine) flashMsg('🔀 ¡CAMINO ALTERNATIVO!', 0.9, hi); break;
      case 'trick': if (mine) audio.sfx('trick'); break;
      case 'trickBoost': if (mine) { audio.sfx('miniturbo2'); flashMsg('¡TRUCO!', 0.8, hi); } break;
      case 'driftCancel': if (mine) audio.sfx('driftCancel'); break;
      case 'miniturbo2': if (mine) { audio.sfx('miniturbo2'); flashMsg('¡SÚPER TURBO!', 0.8, hi); } break;
      case 'miniturbo3': if (mine) { audio.sfx('miniturbo2'); audio.sfx('turbo'); flashMsg('¡ULTRA TURBO!', 1, hi); } break;
      default:
        if (mine && ['box', 'gotItem', 'pad', 'miniturbo1', 'driftStart', 'jump', 'land', 'wall', 'bump', 'block'].includes(e.type)) audio.sfx(e.type);
    }
  }
  race.events.length = 0;
}

/** Logros a partir de los eventos de la carrera (solo los de los jugadores de este PC). */
function achEvent(race, e, mine) {
  const byMe = e.by != null && e.by !== e.kart && humanIdx(e.by) >= 0;
  if (byMe && e.type === 'hit') {
    achievements.bump('hits'); if (e.cause === 'boomerang') achievements.bump('boomerang');
    const v = race.karts.find((x) => x.id === e.kart);
    if (v && (v.isPlayer || v.pid) && humanIdx(v.id) < 0) achievements.tally('victims', v.name); // solo jugadores de verdad
  }
  if (byMe && e.type === 'balloon') achievements.bump('pops');
  if (!mine) return;
  const k = race.karts.find((x) => x.id === e.kart);
  switch (e.type) {
    case 'miniturbo3': achievements.bump('ultra'); break;
    case 'trickBoost': achievements.bump('tricks'); break;
    case 'block': achievements.bump('blocks'); break;
    case 'hit': {
      if (k) k.achHit = true;
      achievements.bump('hitsTaken');
      const a = e.by != null && e.by !== e.kart ? race.karts.find((x) => x.id === e.by) : null;
      if (a && (a.isPlayer || a.pid) && humanIdx(a.id) < 0) achievements.tally('nemesis', a.name);
      break;
    }
    case 'use': achievements.bump('itemsUsed'); break;
    case 'coin': achievements.bump('coins'); if (k && race.maxCoins && k.coins >= race.maxCoins) achievements.max('coinsFull', 1); break;
  }
  if (e.type === 'cloudPass' && e.from != null && humanIdx(e.from) >= 0) achievements.bump('cloudPass');
}
/** Logros al acabar la partida (una vez por carrera). */
function achFinish(race) {
  if (race.achDone) return; race.achDone = true;
  const mode = S.play?.mode;
  for (const id of S.humanIds) {
    const k = race.karts.find((x) => x.id === id);
    if (!k || (S.online?.spectator)) continue;
    const won = k.place === 1 || (standings(race)[0] === k);
    if (race.timeTrial) { if (k.finished) achievements.bump('cronos'); continue; }
    achievements.bump('races');
    if (S.online) { achievements.bump('online'); if (won) achievements.bump('onlineWins'); }
    if (mode === 'personalizada') achievements.bump('customs');
    if (race.mode === 'survival' && won) achievements.bump('survivalWins');
    else if (race.mode === 'battle' && won) achievements.bump('battleWins');
    else if (race.mode === 'race') {
      if (won) { achievements.bump('wins'); if (!k.achHit) achievements.bump('cleanWins'); }
      if (k.place <= 3 && !k.out) achievements.bump('podiums');
    }
  }
}

/** Eliminado: la cámara pasa a otro kart que siga en juego (mejor un jugador). */
function watchOther(race, hi) {
  if (S.online) return; // online lo hace updateSpectate
  const v = gfx.views[hi]; if (!v) return;
  const act = race.karts.filter((k) => !k.out);
  const t = act.find((k) => humanIdx(k.id) >= 0) || standings(race).find((k) => !k.out);
  if (t) { v.id = t.id; v.camInit = false; v.camHeading = t.heading; }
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
  g.classList.toggle('on', showG); g.classList.toggle('mid', S.humanIds.length > 1);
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
    if (race.mode === 'race') h.lap.textContent = `VUELTA ${Math.min(race.laps, Math.max(1, p.lap + 1))}/${race.laps}`;
    else {
      const act = race.karts.filter((k) => !k.out);
      const lastOne = race.mode === 'survival' && !p.out && act.length > 1 && act.every((k) => k === p || k.progress > p.progress);
      const t = race.phase === 'countdown' ? (race.mode === 'battle' ? race.modeT : race.elimEvery) : race.modeT;
      const rule = race.rule && race.rule !== 'globos' ? race.rule : null;
      const key = `${race.mode}${Math.ceil(t)}|${act.length}|${lastOne}|${p.out}|${rule ? `${p.crown}${p.infected}${p.bomb > 0}${Math.floor(p.score || 0)}${race.crown?.holder}` : ''}`;
      if (h.lapKey !== key) {
        h.lapKey = key;
        const nInf = race.karts.filter((k) => k.infected).length;
        h.lap.innerHTML = rule === 'corona' ? `👑 ${Math.floor(p.score || 0)}/${CROWN_GOAL}` : rule === 'monedas' ? `🪙 ${Math.floor(p.score || 0)}`
          : rule === 'infeccion' ? `🦠 ${nInf}/${race.karts.length}` : `QUEDAN ${act.length}` + (p.out ? '<small>💀 eliminado</small>' : '');
        // contador grande abajo en el centro
        const bt = h.bigtimer, secs = Math.max(0, Math.ceil(t));
        bt.classList.add('on');
        if (race.mode === 'survival') {
          bt.innerHTML = `<small>${p.out ? 'ELIMINADO · SIGUE MIRANDO' : lastOne ? '⚠️ ¡ERES EL ÚLTIMO!' : '💀 CAE EL ÚLTIMO EN'}</small>${secs} s`;
          bt.classList.toggle('danger', lastOne); bt.classList.toggle('warn', !lastOne && secs <= 5);
        } else if (rule === 'bomba') {
          const live = race.karts.some((k) => k.bomb > 0 && !k.out);
          bt.innerHTML = `<small>${p.out ? 'ELIMINADO · SIGUE MIRANDO' : p.bomb > 0 ? '💣 ¡TIENES LA BOMBA! ¡CHOCA CON ALGUIEN!' : live ? '💣 EXPLOTA EN' : '💣 NUEVA BOMBA EN'}</small>${secs} s`;
          bt.classList.toggle('danger', p.bomb > 0); bt.classList.toggle('warn', !(p.bomb > 0) && live && secs <= 4);
        } else {
          const lbl = rule === 'corona' ? (p.crown ? '👑 ¡LA CORONA ES TUYA! ¡QUE NO TE LA QUITEN!' : race.crown?.holder < 0 ? '👑 ¡LA CORONA ESTÁ SUELTA!' : '👑 ¡CHOCA CON QUIEN LA LLEVA!')
            : rule === 'monedas' ? '🪙 ¡COGE MONEDAS! · LOS GOLPES LAS TIRAN'
              : rule === 'infeccion' ? (p.infected ? '🦠 ¡INFECTADO! CONTAGIA A LOS DEMÁS' : '😷 ¡QUE NO TE TOQUEN LOS INFECTADOS!') : '⏱ TIEMPO';
          bt.innerHTML = `<small>${lbl}</small>${fmtTime(Math.max(0, t)).slice(0, -3)}`;
          bt.classList.toggle('warn', t < 30); bt.classList.toggle('danger', t < 10);
        }
        h.lap.classList.toggle('danger', lastOne && t < 8);
        if (race.mode === 'battle' && rule !== 'bomba' && race.phase === 'racing' && t < 30 && !audio.intensity) { audio.finalLap(); flashMsg('⏱ ¡ÚLTIMOS 30 SEGUNDOS!', 1.6); }
        if (lastOne && Math.ceil(t) <= 5 && race.phase === 'racing') audio.sfx('warn');
      }
    }
    h.time.textContent = fmtTime(p.finished ? p.finishTime : race.raceTime);
    h.speed.textContent = `${Math.round(Math.abs(p.speed) * 3.6)} km/h`;
    const arenaRule = race.mode === 'battle' && race.rule !== 'globos' ? race.rule : null;
    // bomba e infección: el marcador cambia con el estado (los puntos de la infección suben solos cada segundo)
    const nc = arenaRule === 'bomba' ? 1000 + (p.bomb > 0 ? 1 : 0) + (p.out ? 2 : 0) : arenaRule === 'infeccion' ? 1000 + (p.infected ? 100 : 0) + (p.infections || 0)
      : arenaRule ? 1000 + Math.floor(p.score || 0) : race.mode === 'battle' ? 100 + p.balloons : p.coins || 0;
    if (nc !== h.lastCoins) {
      if (arenaRule) {
        h.coins.textContent = arenaRule === 'corona' ? `👑 ${Math.floor(p.score || 0)} s` : arenaRule === 'monedas' ? `🪙 ${Math.floor(p.score || 0)}`
          : arenaRule === 'infeccion' ? (p.infected ? `🦠 ${p.infections || 0} contagio${p.infections === 1 ? '' : 's'}` : '😷 sano') : p.out ? '💥' : p.bomb > 0 ? '💣' : '😅';
        h.lastCoins = nc;
      } else if (race.mode === 'battle') { h.coins.textContent = p.balloons ? '🎈'.repeat(p.balloons) : '💥'; h.lastCoins = nc; }
      else h.coins.textContent = race.maxCoins ? `🪙 ${nc}/${race.maxCoins}` : '';
      h.coins.classList.toggle('max', !!race.maxCoins && nc >= race.maxCoins);
      if (h.lastCoins >= 0 && nc > h.lastCoins) { h.coins.classList.remove('pop'); void h.coins.offsetWidth; h.coins.classList.add('pop'); }
      h.lastCoins = nc;
    }
    let icon = '', name = '';
    if (p.roulette > 0) icon = ITEM_INFO[ITEM_IDS[(Math.floor(race.time * 14) + i * 3) % ITEM_IDS.length]].icon;
    else if (p.item) { icon = ITEM_INFO[p.item].icon; name = ITEM_INFO[p.item].name + (p.itemStock ? ` ×${p.itemStock + 1}` : ''); }
    h.item.classList.toggle('has', !!p.item && !(p.roulette > 0)); h.item.classList.toggle('roll', p.roulette > 0);
    h.el.classList.toggle('cd', race.phase === 'countdown');
    if (icon !== h.lastIcon) { h.item.textContent = icon; if (p.roulette > 0) audio.sfx('roulette'); h.lastIcon = icon; }
    if (name && DIRECTIONAL.has(p.item)) name += S.humanIds.length > 1 ? (i === 0 ? '  ·  E ▲  Q ▼' : '  ·  Enter ▲  - ▼') : '  ·  E ▲  X ▼';
    if (p.item === 'nitro' && p.nitro > 0) name = `🔥 ¡Machaca ${S.humanIds.length > 1 ? (i === 0 ? 'E' : 'Enter') : 'E'}! ${p.nitro.toFixed(1)} s`;
    h.item.classList.toggle('nitro', p.item === 'nitro' && p.nitro > 0);
    h.itemname.textContent = name;
    // segunda ranura
    const i2 = p.roulette2 > 0 ? ITEM_INFO[ITEM_IDS[(Math.floor(race.time * 11) + 5) % ITEM_IDS.length]].icon : p.item2 ? ITEM_INFO[p.item2].icon : '';
    if (i2 !== h.lastIcon2) { h.item2.textContent = i2; h.lastIcon2 = i2; }
    h.item2.classList.toggle('on', !!i2); h.item2.classList.toggle('roll', p.roulette2 > 0);
    h.ink.style.opacity = Math.max(0, Math.min(1, (p.ink || 0) / 1.2)) * 0.82;
    // aviso de misil que viene a por ti (para que dé tiempo a sacar el escudo)
    let mis = null, md = Infinity;
    if (!p.finished) for (const pr of race.projectiles) {
      if ((pr.type !== 'misil' && pr.type !== 'serpiente') || pr.target !== p.id || (pr.type === 'serpiente' && pr.owner === p.id && pr.t < 3)) continue;
      const d = Math.hypot(pr.x - p.x, pr.z - p.z); if (d < md) { md = d; mis = pr; }
    }
    h.warn.classList.toggle('on', !!mis);
    const wl = mis?.type === 'serpiente' ? '🐍 ¡SERPIENTE!' : '🚀 ¡MISIL!';
    if (mis && h.warnLabel !== wl) { h.warnLabel = wl; h.warn.querySelector('span').textContent = wl; }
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
      if (k.out) continue;
      const [x, y] = S.mmTf(k.x, k.z);
      const me = k.id === p.id, hum = humanIdx(k.id), rad = me ? 15 : hum >= 0 ? 12 : 9;
      // arenas: flecha hacia donde mira cada kart (la tuya, grande) para orientarse en el mapa
      if (race.mode === 'battle') {
        const [ax, ay] = S.mmTf(k.x + Math.sin(k.heading), k.z + Math.cos(k.heading));
        const l = Math.hypot(ax - x, ay - y) || 1, dx = (ax - x) / l, dy = (ay - y) / l;
        const tip = rad * (me ? 2.6 : 1.9), w = rad * (me ? 0.95 : 0.8);
        g.beginPath(); g.moveTo(x + dx * tip, y + dy * tip); g.lineTo(x - dy * w, y + dx * w); g.lineTo(x + dy * w, y - dx * w); g.closePath();
        g.fillStyle = me ? '#fff36b' : hum >= 0 ? (S.humanIds.length > 1 ? PCOLORS[hum] : '#fff36b') : '#ffffffcc'; g.fill();
        g.lineWidth = me ? 4 : 2; g.strokeStyle = '#0d1b4f'; g.stroke();
      }
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2);
      g.fillStyle = hex(k.color ?? k.char.body); g.fill();
      g.lineWidth = me ? 6 : hum >= 0 ? 5 : 3;
      g.strokeStyle = hum >= 0 ? (S.humanIds.length > 1 ? PCOLORS[hum] : '#fff36b') : '#fff'; g.stroke();
    }
    // explanada: quién lleva la corona, la bomba o está infectado (y la corona si está en el suelo)
    if (race.rule && race.rule !== 'globos') {
      g.font = '30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const k of race.karts) {
        const mk = k.out ? '' : k.crown ? '👑' : k.bomb > 0 ? '💣' : k.infected ? '🦠' : '';
        if (mk) { const [x, y] = S.mmTf(k.x, k.z); g.fillText(mk, x, y - 26); }
      }
      if (race.crown && race.crown.holder < 0) { const [x, y] = S.mmTf(race.crown.x, race.crown.z); g.fillText('👑', x, y); }
    }
  });
}

/** Clasificación compacta arriba a la izquierda (solo se redibuja cuando cambia). */
// ---- registro de golpes, tiempos por vuelta y récords ----
const HIT_ICON = { misil: '🚀', bomba: '💣', aceite: '🛢️', cometa: '☄️', aplastado: '🦶', hielo: '🧊', boomerang: '🪃', nube: '⛈️', platano: '🍌', serpiente: '🐍' };
function feed(html, t = 4.5) {
  for (const h of S.hud || []) {
    const d = document.createElement('div'); d.innerHTML = html; h.feed.appendChild(d);
    while (h.feed.children.length > 5) h.feed.firstChild.remove();
    setTimeout(() => d.remove(), t * 1000);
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
  // explanada: marca de la regla (corona, bomba, infectado) y puntos
  const rule = race.mode === 'battle' && race.rule !== 'globos' ? race.rule : null;
  const tag = (k) => (!rule || k.out ? '' : `${k.crown ? ' 👑' : ''}${k.bomb > 0 ? ' 💣' : ''}${k.infected ? ' 🦠' : ''}${rule === 'corona' || rule === 'monedas' ? ` ${Math.floor(k.score || 0)}` : ''}`);
  const key = rows.map((k) => k.id + (k.finished ? 'f' : '') + tag(k)).join(',');
  if (key === h.rankKey) return;
  h.rankKey = key; h.rank.innerHTML = '';
  rows.forEach((k, i) => {
    const r = document.createElement('div');
    const hum = k.id === me.id ? 'me' : (k.isPlayer || k.pid || humanIdx(k.id) >= 0) ? 'hum' : '';
    r.className = [hum, k.finished ? 'fin' : ''].join(' ');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
    const dot = faceImg(k.build ? k.build.c : 0, 16);
    const nm = document.createElement('span'); nm.textContent = String(k.name || '').slice(0, 12) + tag(k);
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
  const mode = S.race?.mode || 'race', rule = S.race?.rule;
  const res = (k, i) => {
    const win = i === 0 ? '🏆 ' : '';
    if (rule === 'corona') return `${win}👑 ${Math.floor(k.score || 0)} s con la corona`;
    if (rule === 'monedas') return `${win}🪙 ${Math.floor(k.score || 0)} monedas`;
    if (rule === 'infeccion') return `${win}${k.infected ? `🦠 infectado (${fmtTime(k.infectedAt || 0)})` : '😷 sano'} · ${k.infections || 0} contagio${k.infections === 1 ? '' : 's'} · ⭐${Math.floor(k.score || 0)}`;
    if (rule === 'bomba') return i === 0 ? '🏆 ¡último en pie!' : `💥 explotó (${fmtTime(k.outAt || 0)})`;
    if (mode === 'battle') {
      const pops = k.pops ? ` · 📌${k.pops}` : '';
      if (i === 0) return `🏆 ${'🎈'.repeat(k.balloons)}${pops}`;
      return k.balloons ? `${'🎈'.repeat(k.balloons)}${pops}` : `💥 sin globos (${fmtTime(k.outAt || 0)})${pops}`;
    }
    if (mode === 'survival') return k.out ? `💀 eliminado (${fmtTime(k.outAt || 0)})` : `🏆 sobrevive (${fmtTime(k.finishTime)})`;
    return k.finished ? (k.estimated ? '≈ ' : '') + fmtTime(k.finishTime) : '—';
  };
  return order.map((k, i) => ({ id: k.id, name: k.name, human: !!(k.isPlayer || k.pid), color: k.color ?? k.char.body, ci: k.build ? k.build.c : 0,
    time: res(k, i), est: !!k.estimated && mode === 'race', plus: cup ? CUP_POINTS[i] : null, total: cup ? cup.points.get(k.id) : null }));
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
  const head = t.insertRow(); ['#', 'Piloto', S.race && S.race.mode !== 'race' ? 'Resultado' : 'Tiempo', ...(isCup ? ['+Pts', 'Total'] : [])].forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
  rows.forEach((k, i) => {
    const r = t.insertRow(); if (humanIdx(k.id) >= 0) r.className = 'me';
    r.insertCell().textContent = ord(i + 1);
    const c = r.insertCell(); c.appendChild(faceImg(k.ci ?? 0, 26)); c.appendChild(document.createTextNode(rowName(k)));
    if (S.online && k.human && humanIdx(k.id) < 0) { const tg = document.createElement('span'); tg.className = 'ptag'; tg.textContent = 'jugador'; c.appendChild(tg); }
    r.insertCell().textContent = k.time;
    if (isCup) { r.insertCell().textContent = '+' + k.plus; r.insertCell().textContent = k.total; }
  });
  $('resEst').style.display = rows.some((k) => k.est) ? '' : 'none';
  renderCupStandings(rows, isCup, lastCup);
  const places = S.humanIds.map((id) => rows.findIndex((k) => k.id === id) + 1);
  if (S.online?.spectator) $('resTitle').textContent = 'RESULTADOS';
  else if (places.length === 1) $('resTitle').textContent = places[0] === 1 ? '¡HAS GANADO!' : `HAS QUEDADO ${ord(places[0])}`;
  else {
    const w = places.indexOf(Math.min(...places));
    $('resTitle').textContent = `¡GANA EL JUGADOR ${w + 1}!  (J1 ${ord(places[0])} · J2 ${ord(places[1])})`;
  }
}

/**
 * Copa: clasificación general ordenada por puntos totales, con lo que ha subido o bajado cada uno
 * respecto a antes de esta carrera (▲/▼).
 */
function renderCupStandings(rows, isCup, lastCup) {
  const box = $('resCup');
  if (!isCup) { box.style.display = 'none'; return; }
  const by = (key) => [...rows].sort((a, b) => (b[key] || 0) - (a[key] || 0) || rows.indexOf(a) - rows.indexOf(b));
  const now = by('total');
  const before = [...rows].map((r) => ({ ...r, prev: (r.total || 0) - (r.plus || 0) }));
  const prevOrder = before.sort((a, b) => b.prev - a.prev || rows.findIndex((x) => x.id === a.id) - rows.findIndex((x) => x.id === b.id)).map((r) => r.id);
  box.style.display = ''; box.innerHTML = `<h3>${lastCup ? '🏆 Clasificación final de la copa' : '🏆 Clasificación de la copa'}</h3>`;
  now.forEach((r, i) => {
    const d = document.createElement('div'); d.className = 'cgr' + (humanIdx(r.id) >= 0 ? ' me' : '');
    const pi = prevOrder.indexOf(r.id), mv = pi - i;
    const b = document.createElement('b'); b.textContent = ord(i + 1); d.appendChild(b);
    d.appendChild(faceImg(r.ci ?? 0, 22));
    const n = document.createElement('span'); n.textContent = rowName(r); d.appendChild(n);
    if (mv && rows.some((x) => (x.total || 0) !== (x.plus || 0))) { const m = document.createElement('i'); m.className = mv > 0 ? 'up' : 'dn'; m.textContent = mv > 0 ? `▲${mv}` : `▼${-mv}`; d.appendChild(m); }
    const p = document.createElement('strong'); p.textContent = `${r.total || 0} pts`; d.appendChild(p);
    box.appendChild(d);
  });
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
  const wait = account.awardWait();
  box.innerHTML = `<span class="tot">+${rw.total} 🪙</span>` + rw.parts.map(([t, n]) => `<small>${escapeHtml(t)}: ${n >= 0 ? '+' : ''}${n}</small>`).join('') +
    `<small class="st">${wait > 0 ? `Guardando… (el servidor admite un premio cada 30 s: se suman en ${Math.ceil(wait / 1000)} s)` : 'Guardando…'}</small>`;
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
  achFinish(race);
  {
    const me = race.karts.find((k) => k.id === S.humanIds[0]);
    trackEvent('carrera_fin', { circuito: race.track?.def?.id || S.trackId, modo: S.play.mode, online: !!S.online, puesto: me ? standings(race).indexOf(me) + 1 : null,
      de: race.karts.length, tiempo_carrera: me?.finishTime ? Math.round(me.finishTime * 10) / 10 : null, duracion_s: S.raceStartAt ? Math.round((performance.now() - S.raceStartAt) / 1000) : null });
  }
  if (race.timeTrial) { showCronoResults(race); return; }
  const order = standings(race);
  const cup = S.cup;
  if (cup) { order.forEach((k, i) => cup.points.set(k.id, (cup.points.get(k.id) || 0) + CUP_POINTS[i])); cup.lastOrder = order.map((k) => k.id); }
  const rows = resultRows(order, cup);
  const lastCup = !!cup && cup.idx + 1 >= cup.tracks.length;
  if (lastCup) {
    const tot = [...cup.points.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    trackEvent('copa_fin', { copa: S.play.mode, puesto: tot.indexOf(S.humanIds[0]) + 1, de: tot.length, online: !!S.online });
  }
  renderResults(rows, !!cup, lastCup);
  const list = [];
  if (cup) {
    cup.idx++;
    if (cup.idx < cup.tracks.length) list.push([`Siguiente: ${TRACKS[cup.tracks[cup.idx]].name}`, '', () => startRace(cup.tracks[cup.idx])]);
    else list.push(['Ver podio', '', showPodium]);
  } else if (S.online) list.push(['🔁 Revancha', '', hostRematch]);
  else list.push(['Repetir', '', () => startRace(S.track.def.id)]);
  if (S.online) {
    S.online.net.broadcast({ t: 'res', rows, cup: !!cup, last: lastCup });
    if (!cup) { S.online.lobby.votes = {}; broadcastLobby(); }
    if (replayAvailable()) list.push(['🎬 Ver la llegada', 'alt', startReplay]);
    list.push(['Volver a la sala', 'alt', backToLobby]);
    list.push(['Cerrar sala', 'ghost', leaveOnline]);
  } else { if (replayAvailable()) list.push(['🎬 Ver la llegada', 'alt', startReplay]); list.push(['Menú', 'ghost', quitToMenu]); }
  resButtons(list, S.online && !cup ? 'Votad el siguiente circuito y dale a Revancha (si nadie vota, se repite este).' : '');
  show('results');
  renderResVote();
}

/**
 * Revancha (online): votación rápida del siguiente circuito en la pantalla de resultados, sin volver a la sala.
 * Todos siguen en la partida (los que miraban entran a correr). Sin votos, se repite el mismo circuito.
 */
function renderResVote() {
  const box = $('resVote'), O = S.online, L = O?.lobby;
  if (!O || !L || S.cup || !PICKS_TRACK.has(L.mode) || S.screen !== 'results') { box.style.display = 'none'; return; }
  box.style.display = ''; box.innerHTML = `<div class="rvt">🗳️ ${isArenaMode(L.mode) ? 'Vota la siguiente arena' : 'Vota el siguiente circuito'}</div>`;
  const votes = L.votes || {};
  for (const id of trackListFor(L.mode)) {
    const b = document.createElement('button'); b.className = 'rvchip' + (votes[O.myPid] === id ? ' on' : '');
    b.textContent = trackName(id);
    const n = Object.values(votes).filter((v) => v === id).length;
    if (n) { const i = document.createElement('i'); i.textContent = '×' + n; b.appendChild(i); }
    b.onclick = () => {
      click();
      if (O.role === 'host') { L.votes[O.myPid] = id; broadcastLobby(); }
      else { votes[O.myPid] = id; L.votes = votes; O.net.toHost({ t: 'vote', id }); }
      renderResVote();
    };
    box.appendChild(b);
  }
}
function hostRematch() {
  const O = S.online; if (!O || O.role !== 'host') return;
  const L = O.lobby;
  L.players.forEach((p) => { p.ready = true; p.spectator = false; });
  const prev = S.track?.def.id;
  const id = Object.keys(L.votes || {}).length || !trackListFor(L.mode).includes(prev) ? pickVoted(L) : prev;
  S.diff = L.diff; L.trackId = id;
  broadcastLobby();
  beginMode(L.mode, id, L.custom || CUSTOM_DEF);
  feed(`🔁 Revancha en <b>${escapeHtml(trackName(id))}</b>`, 5);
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
  if (places.includes(1) && !(S.online?.spectator)) achievements.bump('cups');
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
  trackEvent('online_crear_sala');
  const name = cleanName($('oname').value); saveName(name);
  ostatus('Creando sala… (puede tardar unos segundos)');
  const net = new Net();
  try {
    const code = await net.host();
    S.online = { net, role: 'host', code, myPid: 'host',
      lobby: { players: [{ pid: 'host', name, build: S.builds[0] }], mode: S.mode === 'crono' ? 'carrera' : S.mode, trackId: S.trackId, diff: S.diff,
        custom: { ...S.custom }, votes: {}, chat: [] } };
    net.on('msg', hostOnMsg);
    net.on('leave', hostOnLeave);
    net.on('error', (e) => console.warn('red', e));
    showLobby();
  } catch (e) {
    ostatus('No se pudo crear la sala: ' + (e.message || e) + '. Comprueba tu conexión, desactiva el bloqueador de anuncios en esta web o prueba con otra red.', true);
    net.close();
  }
}

/** Identificador fijo de este navegador: sirve para volver a tu kart si te desconectas a mitad de carrera. */
function playerToken() {
  try {
    let t = localStorage.getItem('kartopia.ptoken');
    if (!t) { t = Math.random().toString(36).slice(2, 12); localStorage.setItem('kartopia.ptoken', t); }
    return t;
  } catch { return ''; }
}

async function joinRoom() {
  if (!netAvailable()) return;
  const code = $('ocode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { ostatus('Escribe el código de la sala.', true); return; }
  trackEvent('online_unirse');
  const name = cleanName($('oname').value); saveName(name);
  ostatus('Buscando la sala ' + code + '… (puede tardar unos segundos)');
  const net = new Net();
  try {
    await net.join(code);
    S.online = { net, role: 'client', code, myPid: net.id, lobby: null };
    net.on('msg', (_, m) => clientOnMsg(m));
    net.on('hostLeft', () => { if (S.online && S.online.net === net) { leaveOnline(); ostatus('El anfitrión ha cerrado la sala.', true); show('online'); } });
    net.toHost({ t: 'hello', name, build: S.builds[0], tok: playerToken() });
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
  cancelReplay();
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
  else if (S.screen === 'results') renderResVote();
}


function hostOnMsg(pid, m) {
  const O = S.online; if (!O || !m) return;
  const L = O.lobby;
  if (m.t === 'hello') {
    if (L.players.length >= MAX_ONLINE && !L.players.some((p) => p.pid === pid)) { O.net.send(pid, { t: 'deny', reason: `La sala está llena (máximo ${MAX_ONLINE}).` }); O.net.kick(pid); return; }
    const playing = !!S.race;
    const tok = typeof m.tok === 'string' ? m.tok.slice(0, 20) : '';
    if (playing && tok && hostRejoin(pid, tok, m)) return;
    L.players = L.players.filter((p) => p.pid !== pid);
    L.players.push({ pid, name: cleanName(String(m.name || '')), build: normBuild(m.build), ready: false, spectator: playing, tok });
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
  } else if (m.t === 'vote') {
    if ((!S.race || S.screen === 'results') && trackListFor(L.mode).includes(m.id) && L.players.some((p) => p.pid === pid)) { L.votes[pid] = m.id; broadcastLobby(); }
  } else if (m.t === 'chat') {
    const pl = L.players.find((p) => p.pid === pid);
    if (pl) chatSend(pl.name, m.text, pl.build);
  }
}

// ---- chat (Enter) ----
const cleanChat = (t) => String(t || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
/** Anfitrión: reparte un mensaje a todos (y lo muestra). */
function chatSend(name, text, build) {
  const O = S.online; if (!O) return;
  const msg = { t: 'chat', name: cleanName(String(name || '')), text: cleanChat(text), color: hex(paintColor(normBuild(build))) };
  if (!msg.text) return;
  O.net.broadcast(msg);
  chatShow(msg);
}
const CHAT_LOG = [];
function chatShow(m) {
  CHAT_LOG.push(m); if (CHAT_LOG.length > 30) CHAT_LOG.shift();
  const html = `<b style="color:${m.color}">${escapeHtml(m.name)}</b>: ${escapeHtml(m.text)}`;
  if (S.race && S.screen === 'none') feed('💬 ' + html, 7);
  renderChatLog();
  audio.sfx('chat');
  achievements.bump('chat');
}
function renderChatLog() {
  const el = $('lchatLog'); if (!el) return;
  el.innerHTML = CHAT_LOG.map((m) => `<div><b style="color:${m.color}">${escapeHtml(m.name)}</b>: ${escapeHtml(m.text)}</div>`).join('');
  el.scrollTop = el.scrollHeight;
}
/** Envía mi mensaje: el anfitrión lo reparte directamente; el invitado se lo manda al anfitrión. */
function chatSubmit(text) {
  const O = S.online; text = cleanChat(text);
  if (!O || !text) return;
  if (O.role === 'host') chatSend(O.lobby.players.find((p) => p.pid === 'host')?.name || 'Anfitrión', text, S.builds[0]);
  else O.net.toHost({ t: 'chat', text });
}
function openChat() {
  $('chatbar').classList.add('on'); const i = $('chatIn'); i.value = ''; i.focus();
  input.keys.clear();
}
function closeChat() { $('chatbar').classList.remove('on'); $('chatIn').blur(); }
$('chatIn').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') { chatSubmit($('chatIn').value); closeChat(); }
  else if (e.key === 'Escape') closeChat();
});
$('lchatIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { chatSubmit($('lchatIn').value); $('lchatIn').value = ''; } });
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !S.online || !S.race || S.screen !== 'none' || $('chatbar').classList.contains('on')) return;
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  e.preventDefault(); openChat();
});

function hostOnLeave(pid) {
  const O = S.online; if (!O) return;
  // si se cae a mitad de carrera, apuntamos su kart para devolvérselo si vuelve a entrar
  const pl = O.lobby.players.find((p) => p.pid === pid);
  const kart = S.race?.karts.find((k) => k.pid === pid);
  if (pl?.tok && kart && S.race.phase !== 'finished') (O.left ||= new Map()).set(pl.tok, { kartId: kart.id, name: pl.name, build: pl.build, race: S.race });
  O.lobby.players = O.lobby.players.filter((p) => p.pid !== pid);
  O.seen?.delete(pid);
  // su kart pasa a la IA
  const fix = (r) => { if (r.pid === pid) { r.remote = false; r.isPlayer = false; r.pid = undefined; } };
  if (S.race) S.race.karts.forEach(fix);
  if (S.cup?.racers) S.cup.racers.forEach(fix);
  broadcastLobby();
}

/**
 * Un jugador que se había caído vuelve a entrar con la carrera en marcha: recupera su kart (que mientras tanto
 * llevaba la IA) en el punto donde esté. Devuelve false si no hay nada que recuperar.
 */
function hostRejoin(pid, tok, m) {
  const O = S.online, L = O.lobby, race = S.race;
  const info = O.left?.get(tok);
  if (!info || info.race !== race || race.phase === 'finished' || L.players.some((p) => p.tok === tok)) return false;
  const k = race.karts.find((x) => x.id === info.kartId);
  if (!k || k.pid) return false;
  O.left.delete(tok);
  const set = (r) => { if (r.id === k.id) { r.remote = true; r.isPlayer = true; r.pid = pid; } };
  race.karts.forEach(set); if (S.cup?.racers) S.cup.racers.forEach(set); racersDef?.forEach(set);
  const sr = O.startMsg.racers.find((r) => r.id === k.id); if (sr) { sr.pid = pid; sr.isPlayer = true; }
  O.poses.delete(k.id); O.uses.delete(k.id); O.seen.set(pid, performance.now() + 4000);
  L.players = L.players.filter((p) => p.pid !== pid);
  L.players.push({ pid, name: info.name, build: info.build, ready: true, spectator: false, tok });
  audio.sfx('gotItem');
  broadcastLobby();
  // lo que necesita para seguir donde estaba su kart
  O.net.send(pid, { ...O.startMsg, resume: { id: k.id, x: k.x, z: k.z, y: k.y, heading: k.heading, speed: k.speed, lap: k.lap } });
  feed(`🔌 <b>${escapeHtml(info.name)}</b> ha vuelto a la carrera`, 5);
  return true;
}

function hostSendSnapshot(now) {
  const O = S.online;
  if (!O || O.role !== 'host' || !S.race) return;
  if (O.net.conns.size === 0) { O.evBuf = []; for (const pid of [...(O.seen?.keys() || [])]) hostOnLeave(pid); return; }
  if (now - O.lastSnap < 1000 / 20) return; // 20 instantáneas por segundo
  // un invitado que lleva 6 s sin enviar nada se da por desconectado (pestaña cerrada, red caída…)
  // (con la carrera ya terminada los invitados están en resultados y dejan de mandar su posición: no cuenta)
  if (S.race.phase !== 'finished') for (const [pid, t] of O.seen) if (now - t > 6000) { O.seen.delete(pid); O.net.kick(pid); hostOnLeave(pid); }
  O.lastSnap = now;
  O.net.broadcast(encodeSnap(S.race, O.evBuf));
  O.evBuf = [];
}

// ---- invitado ----
function clientOnMsg(m) {
  const O = S.online; if (!O || !m) return;
  switch (m.t) {
    case 'deny': leaveOnline(); openOnline(); ostatus(m.reason, true); break;
    case 'lobby': O.lobby = m.lobby; if (!S.race && S.screen !== 'results' && S.screen !== 'podiumScr') showLobby(); else if (S.screen === 'results') renderResVote(); break;
    case 'toLobby': S.race = null; S.cup = null; audio.stopMusic(); audio.engine(0, false, false); $('hud').classList.remove('on'); input.enabled = false; showLobby(); break;
    case 'start': clientStartRace(m); break;
    case 's': clientOnSnap(m); break;
    case 'res': clientShowResults(m); break;
    case 'pod': renderPodium(m.ranked); break;
    case 'chat': chatShow({ name: cleanName(String(m.name || '')), text: cleanChat(m.text), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#fff' }); break;
  }
}

function clientStartRace(m) {
  cancelReplay();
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
  S.play = m.play || { mode: 'carrera', custom: null };
  S.race = createRace(track, racers, Math.random, raceOpts(S.play.mode, S.play.custom));
  S.raceStartAt = performance.now();
  trackEvent('carrera_inicio', { circuito: track.def.id, modo: S.play.mode, online: true, invitado: true, jugadores: 1, rivales: racers.length });
  O.me = mine ? S.race.karts.find((k) => k.id === mine.id) : null;
  O.buf = new SnapBuffer(0.1); O.useLock = 0; O.lastPose = 0; O.prevItem = false; O.bumpCd = 0; O.startDone = false;
  // vuelta a una carrera empezada tras desconectarse: el kart sigue donde lo dejó la IA
  const rs = m.resume;
  if (O.me && rs && rs.id === O.me.id) {
    Object.assign(O.me, { x: rs.x, z: rs.z, y: rs.y || 0, heading: rs.heading, speed: rs.speed || 0, lap: rs.lap });
    const n = track.nearest(O.me.x, O.me.z, -1); O.me.hint = n.i; O.me.s = n.s; O.me.prevS = n.s; O.me.lateral = n.lateral;
    S.race.phase = 'racing'; S.race.countdown = 0; O.startDone = true;
  }
  gfx.setViews(S.humanIds);
  gfx.buildWorld(track, CHARACTERS);
  gfx.resetCamera(S.race);
  S.resultsShown = false; S.paused = false;
  buildHUD(1);
  for (const e of document.querySelectorAll('.phud')) e.classList.toggle('modes', S.race.mode !== 'race');
  show('none'); $('hud').classList.add('on'); input.enabled = true;
  audio.init(); audio.startMusic(musicIdx(m.trackId));
  S.mmBase = document.createElement('canvas'); S.mmBase.width = 400; S.mmBase.height = 400;
  S.mmTf = drawTrackThumb(S.mmBase, track, { pad: 30, w: 10, fill: '#ffffffcc', outline: '#0009' });
  flashMsg(O.spectator ? '👁 MODO ESPECTADOR' : m.resume ? '🔌 ¡DE VUELTA EN LA CARRERA!' : track.def.name, 2.2);
}

function clientOnSnap(snap) {
  const O = S.online, race = S.race;
  if (!race || !O.buf) return;
  O.buf.push(snap, performance.now() / 1000);
  race.phase = snap.ph; race.countdown = snap.cd; race.raceTime = snap.rt; race.graceT = snap.gt >= 0 ? snap.gt : null; race.modeT = snap.mt || 0;
  [...snap.b].forEach((c, i) => { if (race.boxes[i]) race.boxes[i].active = c === '1'; });
  if (snap.c) [...snap.c].forEach((c, i) => { if (race.coins[i]) race.coins[i].active = c === '1'; });
  race.hazards = snap.h.map(([id, x, z, ty]) => ({ id, x, z, type: ty === 1 ? 'platano' : 'aceite' }));
  race.effects = snap.e.map(([id, type, x, z, t, life, r]) => ({ id, type, x, z, t, life, r }));
  if (race.crown && snap.cw) [race.crown.x, race.crown.z, race.crown.holder] = snap.cw;
  if (snap.dr) race.drops = snap.dr.map(([id, x, z, t]) => ({ id, x, z, t }));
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
  trackClock(race);
  if (!me) return; // espectador
  if (O.useLock > 0) O.useLock -= dt;
  tickItemTimers(me, dt);
  if (me.out) { me.speed = 0; return; } // eliminado: ya no conduce
  if (race.phase === 'countdown') { startCheck(me, input.read('solo', 0).throttle, race.countdown); O.startDone = false; }
  else if (!O.startDone) {
    O.startDone = true;
    const r = applyStart(me);
    if (r) handleEvents({ ...race, events: [{ type: r, kart: me.id }] });
  }
  if (race.phase === 'racing' || race.phase === 'ending' || race.phase === 'finished') {
    let ctrl = me.finished ? aiControl(me, race, dt) : input.read('solo', 0);
    me.topMul = me.finished ? 0.95 : ruleTopMul(race, me);
    me._steer = ctrl.steer;
    const wantItem = !!(ctrl.item || ctrl.itemBack), wantBack = !ctrl.item && !!ctrl.itemBack;
    stepKart(me, ctrl, race.track, dt);
    if (race.phase === 'racing') updateDraft(me, race.karts, dt);
    // usar objeto: lo decide el anfitrión
    if (wantItem && !O.prevItem && me.item && O.useLock <= 0 && me.spin <= 0) { O.net.toHost({ t: 'use', back: wantBack }); O.useLock = 0.6; if (ITEM_AFTER_USE[me.item]) me.item = ITEM_AFTER_USE[me.item]; else { me.item = me.item2 || null; me.item2 = null; } }
    O.prevItem = wantItem;
    // choques con los demás karts (sus posiciones mandan)
    for (const o of race.karts) {
      if (o === me || o.out || Math.abs(o.y - me.y) > 1.2) continue;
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
  if (S.race) achFinish(S.race);
  renderResults(m.rows, m.cup, !!m.last);
  resButtons([...(replayAvailable() ? [['🎬 Ver la llegada', 'alt', startReplay]] : []), ['Salir de la sala', 'ghost', leaveOnline]], m.cup ? 'Esperando al anfitrión…' : 'Vota el siguiente circuito: el anfitrión lanzará la revancha.');
  show('results');
  renderResVote();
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
  const mode = MODES.find((m) => m.id === L.mode) || MODES[0];
  const votes = L.votes || {};
  const nv = Object.keys(votes).length;
  $('lsummary').textContent = `${mode.name} · ${PICKS_TRACK.has(L.mode) ? (nv ? `${nv} voto${nv > 1 ? 's' : ''} de circuito` : 'sin votos (circuito al azar)') + ' · ' : ''}${DIFFS[L.diff].name}`;
  if (isHost) {
    const md = $('lmodes'); md.innerHTML = '';
    ONLINE_MODES().forEach((m) => opt(md, m.name, L.mode === m.id, () => {
      if (trackListFor(L.mode) !== trackListFor(m.id)) L.votes = {}; // circuitos ↔ arenas: los votos no valen
      L.mode = m.id; broadcastLobby();
    }, 'sel', m.ico));
    const df = $('ldiffs'); df.innerHTML = '';
    DIFFS.forEach((d, i) => opt(df, d.name, L.diff === i, () => { L.diff = i; broadcastLobby(); }));
  }
  renderCustom($('lcustom'), L.mode === 'personalizada' ? L.custom || CUSTOM_DEF : null,
    isHost ? (c) => { L.custom = c; S.custom = c; saveCustom(c); broadcastLobby(); } : null);
  // votación de circuito (todos)
  $('ltrackSec').style.display = PICKS_TRACK.has(L.mode) ? '' : 'none';
  $('ltrackTitle').textContent = isArenaMode(L.mode) ? 'Vota la arena' : 'Vota el circuito';
  const tr = $('ltracks'); tr.innerHTML = '';
  trackListFor(L.mode).forEach((id) => {
    const d = trackCard(id, getTrack(id), false);
    if (votes[O.myPid] === id) d.classList.add('sel', 'myvote');
    const who = L.players.filter((p) => votes[p.pid] === id);
    if (who.length) {
      const v = document.createElement('div'); v.className = 'votes';
      for (const p of who) { const i = document.createElement('i'); i.style.background = hex(paintColor(normBuild(p.build))); i.textContent = p.name.slice(0, 1).toUpperCase(); i.title = p.name; v.appendChild(i); }
      d.appendChild(v);
    }
    d.onclick = () => {
      click();
      if (isHost) { L.votes[O.myPid] = id; broadcastLobby(); }
      else { votes[O.myPid] = id; O.net.toHost({ t: 'vote', id }); showLobby(); }
    };
    tr.appendChild(d);
  });
  renderChatLog();
}

/** Sorteo entre los circuitos votados (cada voto es una papeleta); sin votos, uno al azar. */
function pickVoted(L) {
  const list = trackListFor(L.mode);
  const ballots = Object.entries(L.votes || {}).filter(([pid, id]) => list.includes(id) && L.players.some((p) => p.pid === pid)).map(([, id]) => id);
  const pool = ballots.length ? ballots : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

function hostStart() {
  const O = S.online; if (!O || O.role !== 'host') return;
  const L = O.lobby;
  if (L.players.some((p) => p.pid !== 'host' && !p.ready)) return;
  S.diff = L.diff;
  const id = PICKS_TRACK.has(L.mode) ? pickVoted(L) : L.trackId;
  L.trackId = id;
  beginMode(L.mode, id, L.custom || CUSTOM_DEF);
  if (PICKS_TRACK.has(L.mode)) feed(`🗳️ Circuito sorteado: <b>${escapeHtml(trackName(id))}</b>`, 5);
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
  if (keys.has('KeyM')) { audio.setMuted(!audio.muted); saveSettings(); }
  if (S.replay) { replayFrame(dt, keys); return; }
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

// Partida online con la pestaña oculta o minimizada: el navegador deja de llamar a requestAnimationFrame
// y frena los temporizadores, así que el anfitrión dejaba de simular y de mandar instantáneas (a los demás
// se les congelaba la carrera) y un invitado dejaba de mandar su posición (y el anfitrión lo echaba a los 6 s).
// Un worker hace de reloj (a los workers no se les frena) y mientras la pestaña está oculta seguimos
// simulando y enviando, sin dibujar.
function bgTick() {
  const O = S.online;
  if (!document.hidden || !O || !S.race || S.replay || S.screen === 'podiumScr' || S.screen === 'results') return;
  const now = performance.now();
  if (now - last < 50) return; // requestAnimationFrame sigue funcionando: no simular dos veces
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  acc += dt;
  let n = 0;
  if (O.role === 'client') {
    while (acc >= STEP && n < 15) { if (O.me) savePrev([O.me]); clientStep(STEP); acc -= STEP; n++; }
    if (n >= 15) acc = 0;
    if (O.me && now - O.lastPose > 1000 / 30) { O.lastPose = now; O.net.toHost({ t: 'p', k: encodePose(O.me), ts: now / 1000 }); }
    return;
  }
  while (acc >= STEP && n < 15) { stepGame(STEP); acc -= STEP; n++; }
  if (n >= 15) acc = 0;
  hostSendSnapshot(now);
  if (S.race.phase === 'finished' && !S.resultsShown) { S.resultsShown = true; showResults(); }
}
try {
  const src = 'setInterval(() => postMessage(0), 1000 / 30);';
  const bgClock = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  bgClock.onmessage = bgTick;
} catch { /* sin workers: la partida se para con la pestaña oculta, como antes */ }

// ================= REPETICIÓN DE LA LLEGADA =================
// Se graban las posiciones de todos los karts (30 por segundo) de los últimos segundos de carrera. Cuando
// cruzas la meta se guardan los 5 s anteriores y 1,5 s más; en resultados, «Ver la llegada» los reproduce
// con cámara lenta al cruzar la línea y una cámara de televisión junto a la meta.
const REPLAY_BEFORE = 5, REPLAY_AFTER = 1.5, REC_HZ = 30;
let REC = null; // { race, frames: [{ t, k: [[x, y, z, heading, slide, tilt, spin, driftDir, boost, shrink, speed]] }], finishAt, kartId, done }
function recordFrame(race) {
  if (race.mode !== 'race' || race.timeTrial || S.replay) return;
  if (!REC || REC.race !== race) REC = { race, frames: [], finishAt: null, kartId: null, done: false };
  if (REC.done) return;
  const t = race.time, last = REC.frames[REC.frames.length - 1];
  REC.lastT = t;
  if (last && t - last.t < 1 / REC_HZ) return;
  REC.frames.push({ t, k: race.karts.map((k) => [k.x, k.y, k.z, k.heading, k.slide || 0, k.tilt || 0, k.spin || 0, k.drift.dir, k.boost || 0, k.shrink || 0, k.speed || 0]) });
  if (REC.finishAt == null) { while (REC.frames.length > 2 && t - REC.frames[0].t > REPLAY_BEFORE + 0.5) REC.frames.shift(); }
  else if (t > REC.finishAt + REPLAY_AFTER) REC.done = true;
}
function replayAvailable() { return !!(REC && REC.race === S.race && REC.finishAt != null && REC.frames.length > 20); }
function startReplay() {
  if (!replayAvailable()) return;
  const race = S.race;
  S.replay = {
    t: Math.max(REC.frames[0].t, REC.finishAt - REPLAY_BEFORE), i: 0, back: S.screen,
    saved: race.karts.map((k) => [k.x, k.y, k.z, k.heading, k.slide, k.tilt, k.spin, k.drift.dir, k.boost, k.shrink, k.speed]),
    proj: race.projectiles, eff: race.effects, tv: false, hud: $('hud').classList.contains('on'),
  };
  race.projectiles = []; race.effects = [];
  for (const k of race.karts) k._p = null;
  gfx.setReplayCam({ id: REC.kartId, tv: null });
  show('none'); $('hud').classList.remove('on'); $('replayTag').classList.add('on');
}
function setKartState(k, a) {
  [k.x, k.y, k.z, k.heading, k.slide, k.tilt, k.spin] = a; k.drift.dir = a[7]; k.boost = a[8]; k.shrink = a[9]; k.speed = a[10];
}
function replayFrame(dt, keys) {
  const R = S.replay, race = S.race;
  if (!race || keys.has('Escape') || keys.has('Enter') || keys.has('Space') || keys.has('Pad9')) { endReplay(); return; }
  const slow = R.t > REC.finishAt - 1.0 && R.t < REC.finishAt + 0.5;
  const sdt = dt * (slow ? 0.35 : 1);
  R.t += sdt;
  const F = REC.frames, end = F[F.length - 1].t;
  if (R.t >= end) { endReplay(); return; }
  // a 1 s de la meta, la cámara pasa a una de televisión junto a la línea
  if (!R.tv && R.t > REC.finishAt - 1.2) {
    R.tv = true;
    const p = race.track.sampleAt(0), fw = [Math.sin(p.heading), Math.cos(p.heading)], k = race.karts.find((x) => x.id === REC.kartId);
    const side = k ? Math.sign((k.x - p.x) * p.nx + (k.z - p.z) * p.nz) || 1 : 1; // del lado por el que llega
    gfx.setReplayCam({ id: REC.kartId, tv: [p.x + p.nx * side * (p.hw + 5) + fw[0] * 7, 3.2, p.z + p.nz * side * (p.hw + 5) + fw[1] * 7] });
  }
  let i = R.i; while (i < F.length - 2 && F[i + 1].t <= R.t) i++; R.i = i;
  const A = F[i], B = F[i + 1], f = Math.max(0, Math.min(1, (R.t - A.t) / ((B.t - A.t) || 1)));
  race.karts.forEach((k, j) => {
    const a = A.k[j], b = B.k[j]; if (!a || !b) return;
    const v = b.slice();
    for (const n of [0, 1, 2, 4, 5]) v[n] = a[n] + (b[n] - a[n]) * f;
    v[3] = wrapAngle(a[3] + wrapAngle(b[3] - a[3]) * f);
    setKartState(k, v);
  });
  gfx.update(race, sdt);
  gfx.render();
}
function endReplay() {
  const R = S.replay, race = S.race;
  S.replay = null;
  $('replayTag').classList.remove('on');
  gfx.setReplayCam(null);
  if (race) {
    race.karts.forEach((k, j) => { if (R.saved[j]) setKartState(k, R.saved[j]); });
    race.projectiles = R.proj; race.effects = R.eff;
    gfx.resetCamera(race);
    if (R.hud) $('hud').classList.add('on');
    show(R.back || 'results');
  }
}
/** Corta la repetición sin volver a resultados (empieza otra carrera o se sale de la sala). */
function cancelReplay() {
  if (!S.replay) return;
  S.replay = null; $('replayTag').classList.remove('on'); gfx.setReplayCam(null);
}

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
// ---------- logros ----------
let achTab = 'logros';
function renderAch() {
  $('achTabL').classList.toggle('sel', achTab === 'logros'); $('achTabS').classList.toggle('sel', achTab === 'stats');
  if (achTab === 'stats') { renderStatsScr(); return; }
  $('achInfo').textContent = `${achievements.count()} de ${ACHIEVEMENTS.length} conseguidos · ${account.loggedIn ? 'se guardan en tu cuenta' : 'se guardan en este navegador (inicia sesión para guardarlos en tu cuenta)'}`;
  $('achList').innerHTML = ACHIEVEMENTS.map((a) => {
    const got = !!achievements.done[a.id], p = achievements.progress(a), n = Math.min(a.goal, achievements.stats[a.stat] || 0);
    return `<div class="ach ${got ? 'done' : 'lock'}"><div class="ai">${a.icon}</div><div style="flex:1"><b>${a.name}</b><small>${a.desc} · ${a.coins} 🪙</small>` +
      (got ? '' : `<div class="prog"><i style="width:${(p * 100).toFixed(0)}%"></i></div><small>${n}/${a.goal}</small>`) + '</div></div>';
  }).join('');
}
/** Estadísticas del jugador (se guardan en este navegador, junto a los logros). */
function renderStatsScr() {
  const st = achievements.stats, n = (k) => st[k] || 0;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + ' %' : '—');
  const vic = achievements.top('victims'), nem = achievements.top('nemesis');
  const races = n('races');
  const groups = [
    ['🏁 Carreras', [['Partidas terminadas', races], ['Victorias', n('wins')], ['Podios (top 3)', n('podiums')], ['% de victorias', pct(n('wins'), races)], ['Copas ganadas', n('cups')], ['Supervivencias ganadas', n('survivalWins')], ['Batallas ganadas', n('battleWins')]]],
    ['🌍 Online', [['Partidas online', n('online')], ['Victorias online', n('onlineWins')], ['% de victorias online', pct(n('onlineWins'), n('online'))], ['Mensajes de chat', n('chat')]]],
    ['🎯 Objetos y golpes', [['Objetos usados', n('itemsUsed')], ['Golpes dados', n('hits')], ['Golpes recibidos', n('hitsTaken')], ['Ataques parados con escudo', n('blocks')], ['Globos reventados', n('pops')], ['Aciertos con boomerang', n('boomerang')]]],
    ['😈 Entre amigos', [['Tu víctima favorita', vic ? `${vic[0]} (${vic[1]})` : '—'], ['Tu némesis (quien más te da)', nem ? `${nem[0]} (${nem[1]})` : '—']]],
    ['🏎️ Pilotaje', [['Derrapes morados', n('ultra')], ['Trucos en rampa', n('tricks')], ['Monedas recogidas', n('coins')], ['Contrarrelojes', n('cronos')]]],
  ];
  $('achInfo').textContent = (account.loggedIn ? 'Se guardan en tu cuenta.' : 'Se guardan en este navegador (inicia sesión para guardarlas en tu cuenta).') + ' «Entre amigos» solo cuenta a jugadores de verdad (no a la IA).';
  $('achList').innerHTML = groups.map(([t, rows]) => `<div class="stgrp"><h3>${t}</h3>` +
    rows.map(([k, v]) => `<div class="strow"><span>${k}</span><b>${escapeHtml(String(v))}</b></div>`).join('') + '</div>').join('');
}
function updateAchBadge() { const n = achievements.count(); $('achBadge').textContent = n ? `${n}/${ACHIEVEMENTS.length}` : ''; }
let achQueue = [], achBusy = false;
function achToast() {
  if (achBusy || !achQueue.length) return;
  const a = achQueue.shift(); achBusy = true;
  const t = $('achToast');
  t.innerHTML = `<span class="ai">${a.icon}</span><div>¡LOGRO! ${escapeHtml(a.name)}<small>${escapeHtml(a.desc)} · +${a.coins} 🪙</small></div>`;
  t.classList.add('on'); audio.sfx('achievement');
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => { achBusy = false; achToast(); }, 500); }, 3200);
}
achievements.onUnlock((a) => {
  achQueue.push(a); achToast(); updateAchBadge();
  if (a.coins) account.award(a.coins).catch(() => {});
});
$('btnAch').onclick = () => { click(); achTab = 'logros'; renderAch(); show('achScr'); };
$('achTabL').onclick = () => { click(); achTab = 'logros'; renderAch(); };
$('achTabS').onclick = () => { click(); achTab = 'stats'; renderAch(); };
$('btnAchBack').onclick = () => { click(); show('title'); };
updateAchBadge();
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
// ---------- ajustes (volumen) ----------
function loadSettings() { try { return { music: 80, sfx: 90, mute: false, gfx: 'auto', ...JSON.parse(localStorage.getItem('kartopia.settings')) }; } catch { return { music: 80, sfx: 90, mute: false, gfx: 'auto' }; } }
function saveSettings() {
  const v = { music: +$('volMusic').value, sfx: +$('volSfx').value, mute: audio.muted, gfx: $('gfxSel').value };
  try { localStorage.setItem('kartopia.settings', JSON.stringify(v)); } catch { /* sin almacenamiento */ }
  $('volMute').checked = audio.muted;
}
function applySettings(v) {
  $('volMusic').value = v.music; $('volSfx').value = v.sfx; $('volMute').checked = v.mute;
  $('volMusicV').textContent = v.music + ' %'; $('volSfxV').textContent = v.sfx + ' %';
  audio.setVolumes(v.music / 100, v.sfx / 100); audio.setMuted(v.mute);
}
applySettings(loadSettings());
const onVol = () => { applySettings({ music: +$('volMusic').value, sfx: +$('volSfx').value, mute: $('volMute').checked }); saveSettings(); };
$('volMusic').oninput = onVol;
$('volSfx').oninput = onVol;
$('volSfx').onchange = () => { audio.init(); audio.sfx('coin'); };
$('volMute').onchange = onVol;
// calidad gráfica: resolución y sombras cambian al momento; el suavizado de bordes, al recargar
const GFX_LOADED = gfxSetting();
$('gfxSel').value = loadSettings().gfx;
const gfxNote = () => {
  const m = $('gfxSel').value;
  $('gfxNote').textContent = (m === 'baja') !== (GFX_LOADED === 'baja') ? 'Recarga la página (F5) para aplicar también el suavizado de bordes.'
    : m === 'baja' ? 'Menos resolución, sin sombras ni suavizado de bordes.' : m === 'auto' ? 'Empieza en alta y baja sola si el ordenador no llega a 45 fps.' : '';
};
gfxNote();
$('gfxSel').onchange = () => { click(); gfx.setGfxMode($('gfxSel').value); saveSettings(); gfxNote(); };
// estadísticas anónimas (PostHog): se pueden desactivar
$('anaChk').checked = analyticsEnabled();
$('anaChk').onchange = () => { click(); setAnalyticsEnabled($('anaChk').checked); };
initAnalytics();
const openSettings = () => { click(); applySettings(loadSettings()); $('anaChk').checked = analyticsEnabled(); $('settings').classList.add('on'); };
$('btnSettings').onclick = openSettings;
$('btnPauseSet').onclick = openSettings;
$('btnSetClose').onclick = () => { click(); $('settings').classList.remove('on'); };
$('settings').onclick = (e) => { if (e.target.id === 'settings') $('settings').classList.remove('on'); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('settings').classList.contains('on')) { e.stopPropagation(); $('settings').classList.remove('on'); } }, true);
$('btnCtlBack').onclick = () => { click(); show(CTL.back === 'pause' && !S.race ? 'title' : CTL.back); };
$('btnRkBack').onclick = () => { click(); show('title'); };
$('btnRkPlay').onclick = () => { click(); S.mode = 'crono'; S.trackId = RK.tab; S.setupStep = 2; buildSetup(); show('setup'); };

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
  updateAcct(); updateMissionBadge(); updateAchBadge(); // los logros pueden llegar de la cuenta
  if (S.screen === 'achScr') renderAch();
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

window.__kart = { S, gfx, startRace, beginMode, show, getTrack, buildSetup, openOnline, account, achievements };

// enlace de invitación: ?sala=CODIGO
const salaParam = new URLSearchParams(location.search).get('sala');
if (salaParam) openOnline(salaParam.toUpperCase());

// iconos de los menús y animación de entrada de la pantalla de inicio
fillIcons();
$('title').classList.add('enter'); setTimeout(() => $('title').classList.remove('enter'), 1600);
