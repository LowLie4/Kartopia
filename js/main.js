// Kartopía — bucle principal, menús y HUD (1 jugador o 2 en pantalla dividida).
import { TRACKS, TRACK_ORDER, buildTrack } from './track.js';
import { createRace, updateRace, standings, CUP_POINTS, ITEM_INFO, ITEM_IDS } from './race.js';
import { aiControl, rubberBand } from './ai.js';
import { CHARACTERS, statBars } from './characters.js';
import { GameRenderer, KartPreview } from './render.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Net, netAvailable } from './net.js';
import { encodeSnap, encodePose, applyPose, applyHostFields, applyInterpolated, SnapBuffer, NET_EVENTS } from './online.js';
import { stepKart, MAX_COINS } from './physics.js';

const $ = (id) => document.getElementById(id);
const audio = new GameAudio();
const input = new Input();
const gfx = new GameRenderer($('game'));
const preview = new KartPreview($('preview'));
const lpreview = new KartPreview($('lpreview'));

const DIFFS = [
  { id: 'facil', name: 'Fácil', skill: [0.84, 0.9] },
  { id: 'normal', name: 'Normal', skill: [0.91, 0.96] },
  { id: 'dificil', name: 'Difícil', skill: [0.97, 1.02] },
];
const MODES = [{ id: 'copa', name: 'Copa Arcoíris (3 carreras)' }, { id: 'carrera', name: 'Carrera rápida' }];
const PCOLORS = ['#ffd23f', '#22d3ee'];
const PNAMES = ['J1', 'J2'];

const S = {
  screen: 'title', mode: 'copa', diff: 1, players: 1, chars: [0, 1], picking: 0, trackId: 'playa',
  cup: null, race: null, track: null, paused: false, resultsShown: false, humanIds: [0],
  online: null, // { net, role:'host'|'client', code, lobby, myPid, myId, ... }
};
const MAX_ONLINE = 5;
const tracksBuilt = {};
const getTrack = (id) => (tracksBuilt[id] ||= buildTrack(TRACKS[id]));

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  S.screen = id;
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
function opt(parent, text, selected, onClick, cls = 'sel') {
  const d = document.createElement('div'); d.className = 'opt' + (selected ? ' ' + cls : ''); d.textContent = text;
  d.onclick = () => { click(); onClick(); }; parent.appendChild(d); return d;
}

function buildSetup() {
  const modes = $('modes'); modes.innerHTML = '';
  MODES.forEach((m) => opt(modes, m.name, S.mode === m.id, () => { S.mode = m.id; buildSetup(); }));
  const pl = $('players'); pl.innerHTML = '';
  [[1, '1 jugador'], [2, '2 jugadores · pantalla dividida']].forEach(([n, t]) => opt(pl, t, S.players === n, () => { S.players = n; S.picking = 0; buildSetup(); }));
  const diffs = $('diffs'); diffs.innerHTML = '';
  DIFFS.forEach((m, i) => opt(diffs, m.name, S.diff === i, () => { S.diff = i; buildSetup(); }));

  const pk = $('picker'); pk.innerHTML = '';
  pk.style.display = S.players === 2 ? '' : 'none';
  if (S.players === 2) {
    opt(pk, 'Elige Jugador 1 (WASD)', S.picking === 0, () => { S.picking = 0; buildSetup(); });
    opt(pk, 'Elige Jugador 2 (flechas)', S.picking === 1, () => { S.picking = 1; buildSetup(); }, 'p2sel');
  }
  const chars = $('chars'); chars.innerHTML = '';
  CHARACTERS.forEach((c, i) => {
    const d = document.createElement('div');
    const mine = S.chars[S.picking] === i;
    const other = S.players === 2 && S.chars[1 - S.picking] === i;
    d.className = 'char' + (S.chars[0] === i ? ' sel' : '') + (S.players === 2 && S.chars[1] === i ? ' sel2' : '') + (other ? ' taken' : '');
    const sw = document.createElement('div'); sw.className = 'sw'; sw.style.background = `linear-gradient(135deg, ${hex(c.head)}, ${hex(c.body)})`;
    d.appendChild(sw); d.appendChild(document.createTextNode(c.name));
    for (let p = 0; p < S.players; p++) if (S.chars[p] === i) {
      const b = document.createElement('span'); b.className = 'badge b' + (p + 1); b.textContent = PNAMES[p]; d.appendChild(b);
    }
    d.onclick = () => {
      if (other) return;
      click(); S.chars[S.picking] = i;
      if (S.players === 2 && S.picking === 0 && !mine) S.picking = 1; // pasa a elegir el J2
      buildSetup();
    };
    chars.appendChild(d);
  });
  $('trackSec').style.display = S.mode === 'carrera' ? '' : 'none';
  const tr = $('tracks'); tr.innerHTML = '';
  TRACK_ORDER.forEach((id) => {
    const t = getTrack(id);
    const d = document.createElement('div'); d.className = 'trk' + (S.trackId === id ? ' sel' : '');
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 110; drawTrackThumb(cv, t);
    d.appendChild(cv); d.appendChild(document.createTextNode(t.def.name));
    d.onclick = () => { click(); S.trackId = id; buildSetup(); }; tr.appendChild(d);
  });
  const c = CHARACTERS[S.chars[S.picking]];
  $('cname').textContent = (S.players === 2 ? `${PNAMES[S.picking]} · ` : '') + c.name;
  $('cname').style.color = S.players === 2 ? PCOLORS[S.picking] : '';
  $('cdesc').textContent = c.desc;
  preview.set(c);
  renderStats($('stats'), c);
  $('ctrlHelp').innerHTML = S.players === 2
    ? '<b style="color:#ffd23f">J1:</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · <kbd>Espacio</kbd> derrape · <kbd>E</kbd> objeto<br>' +
      '<b style="color:#22d3ee">J2:</b> flechas · <kbd>Shift dcho.</kbd> o <kbd>Ctrl dcho.</kbd> derrape · <kbd>Enter</kbd> o <kbd>-</kbd> objeto<br>' +
      'Mandos: el 1.º es del J1 y el 2.º del J2'
    : 'Flechas o <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · <kbd>Espacio</kbd> derrape (mantén en la curva) · <kbd>X</kbd> objeto';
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
  if (S.mode === 'copa') { S.cup = { points: new Map(), idx: 0 }; startRace(TRACK_ORDER[0]); }
  else { S.cup = null; startRace(S.trackId); }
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
function makeRacers() {
  if (S.cup && S.cup.racers) return S.cup.racers;
  if (S.online) return makeOnlineRacers();
  const [lo, hi] = DIFFS[S.diff].skill;
  const n = S.players;
  const humanChars = S.chars.slice(0, n);
  const humans = humanChars.map((ci, p) => {
    const c = CHARACTERS[ci];
    return { id: p, name: c.name, char: c, stats: c.stats, isPlayer: true, skill: 1, pnum: p };
  });
  const others = CHARACTERS.filter((_, i) => !humanChars.includes(i));
  const ais = others.map((c, i) => ({ id: n + i, name: c.name, char: c, stats: c.stats, isPlayer: false,
    skill: lo + (hi - lo) * (i / Math.max(1, others.length - 1)) }));
  // los humanos salen al final de la parrilla en la primera carrera
  const grid = [...ais.sort(() => Math.random() - 0.5), ...humans];
  if (S.cup) S.cup.racers = grid;
  return grid;
}

function makeOnlineRacers() {
  const L = S.online.lobby;
  const [lo, hi] = DIFFS[L.diff].skill;
  const humans = L.players.map((pl, i) => {
    const c = CHARACTERS[pl.char];
    return { id: i, name: pl.name, char: c, stats: c.stats, isPlayer: true, skill: 1,
      pid: pl.pid, remote: pl.pid !== 'host', label: pl.pid !== 'host' ? pl.name : undefined };
  });
  const used = L.players.map((p) => p.char);
  const others = CHARACTERS.map((c, i) => [c, i]).filter(([, i]) => !used.includes(i));
  const ais = others.map(([c], i) => ({ id: humans.length + i, name: c.name, char: c, stats: c.stats, isPlayer: false,
    skill: lo + (hi - lo) * (i / Math.max(1, others.length - 1)) }));
  const grid = [...ais.sort(() => Math.random() - 0.5), ...humans];
  if (S.cup) S.cup.racers = grid;
  return grid;
}

function renderStats(el, c) {
  const b = statBars(c.stats);
  el.innerHTML = '';
  for (const [k, label] of [['velocidad', 'Velocidad'], ['aceleracion', 'Aceleración'], ['manejo', 'Manejo']]) {
    const row = document.createElement('div'); row.className = 'stat';
    const sp = document.createElement('span'); sp.textContent = label; row.appendChild(sp);
    const bar = document.createElement('div'); bar.className = 'bar';
    for (let i = 1; i <= 5; i++) { const e = document.createElement('i'); if (i <= b[k]) e.className = 'on'; bar.appendChild(e); }
    row.appendChild(bar); el.appendChild(row);
  }
}

function buildHUD(n) {
  const wrap = $('phuds'); wrap.innerHTML = '';
  S.hud = [];
  for (let p = 0; p < n; p++) {
    const d = document.createElement('div');
    d.className = 'phud' + (n > 1 ? ` half p${p}` : '');
    d.innerHTML = '<div class="lap"></div><div class="tag"></div><div class="time"></div><div class="itembox"></div><div class="itemname"></div>' +
      '<canvas class="minimap" width="400" height="400"></canvas><div class="coins"></div><div class="speed"></div><div class="pos"></div><div class="msg"></div><div class="rank"></div>';
    wrap.appendChild(d);
    const q = (c) => d.querySelector('.' + c);
    const h = { el: d, lap: q('lap'), tag: q('tag'), time: q('time'), item: q('itembox'), itemname: q('itemname'), mm: q('minimap'),
      speed: q('speed'), pos: q('pos'), msg: q('msg'), rank: q('rank'), rankKey: '', coins: q('coins'), lastCoins: -1, msgT: 0, lastIcon: '' };
    if (n > 1) { h.tag.textContent = `JUGADOR ${p + 1}`; h.tag.style.background = PCOLORS[p]; h.tag.style.color = '#14102a'; }
    else h.tag.style.display = 'none';
    S.hud.push(h);
  }
  $('help').textContent = n > 1
    ? 'J1: WASD · Espacio derrape · E objeto   |   J2: flechas · Shift dcho. derrape · Enter objeto   |   Esc pausa · M silencio'
    : 'Flechas/WASD conducir · Espacio derrapar · X usar objeto · Esc pausa · M silencio';
}

function startRace(trackId) {
  const track = getTrack(trackId);
  S.track = track;
  let racers = makeRacers();
  if (S.cup && S.cup.idx > 0) {
    // parrilla inversa a la clasificación de la copa
    racers = [...racers].sort((a, b) => (S.cup.points.get(a.id) || 0) - (S.cup.points.get(b.id) || 0));
  }
  racersDef = racers;
  S.humanIds = S.online ? [0] : racers.filter((r) => r.isPlayer).map((r) => r.id).sort((a, b) => a - b);
  S.race = createRace(track, racers);
  if (S.online) {
    S.online.poses = new Map(); S.online.uses = new Set(); S.online.evBuf = []; S.online.lastSnap = 0;
    S.online.seen = new Map(racers.filter((r) => r.remote).map((r) => [r.pid, performance.now() + 4000]));
    S.online.net.broadcast({ t: 'start', trackId, racers: racers.map((r) => ({ id: r.id, name: r.name, ci: CHARACTERS.indexOf(r.char),
      isPlayer: r.isPlayer, pid: r.pid, skill: r.skill })) });
  }
  gfx.setViews(S.humanIds);
  gfx.buildWorld(track, CHARACTERS);
  gfx.resetCamera(S.race);
  S.resultsShown = false; S.paused = false;
  buildHUD(S.humanIds.length);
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
function stepGame(dt) {
  const race = S.race;
  const humans = race.karts.filter((k) => k.isPlayer);
  const leader = humans.reduce((a, b) => (b.progress > a.progress ? b : a), humans[0]);
  const scheme = S.humanIds.length > 1 ? ['p1', 'p2'] : ['solo']; // en online cada uno juega en su PC: todas las teclas
  const O = S.online;
  for (const k of race.karts) {
    const hi = humanIdx(k.id);
    if (k.remote) {
      const pose = O.poses.get(k.id);
      if (pose) applyPose(k, pose, race.track);
      controls.set(k.id, { steer: 0, throttle: 0, brake: 0, drift: false, item: O.uses.delete(k.id) });
      continue;
    }
    if (hi >= 0 && !k.finished) {
      controls.set(k.id, race.phase === 'countdown' ? IDLE : input.read(scheme[hi], hi));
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

function handleEvents(race) {
  const near = (id, d) => {
    const k = race.karts.find((x) => x.id === id);
    return !k || race.karts.some((h) => h.isPlayer && Math.hypot(h.x - k.x, h.z - k.z) < d);
  };
  for (const e of race.events) {
    const hi = humanIdx(e.kart);
    const mine = hi >= 0;
    if (mine && e.net && S.online?.me) {
      const me = S.online.me;
      if (e.type === 'hit') { me.spin = 1.15; me.speed *= 0.3; me.boost = 0; me.drift.dir = 0; me.drift.charge = 0; }
      if (e.type === 'use' && e.item === 'turbo') me.boost = Math.max(me.boost, 1.5);
      if (e.type === 'shrunk') me.speed *= 0.6;
    }
    switch (e.type) {
      case 'beep': audio.sfx('beep'); setLights(4 - e.n); break;
      case 'go': audio.sfx('go'); setLights(4); flashMsg('¡YA!', 1); setTimeout(() => setLights(-1), 900); break;
      case 'lap': if (mine) { if (e.lap === race.laps) { audio.sfx('finalLap'); flashMsg('¡VUELTA FINAL!', 1.8, hi); } else { audio.sfx('lap'); flashMsg(`VUELTA ${e.lap}`, 1.2, hi); } } break;
      case 'finish': if (mine) { audio.sfx('finish'); flashMsg(`¡META! ${ord(e.place)}`, 3, hi); } break;
      case 'boom': audio.sfx('boom');
        for (const id of S.humanIds) { const h = race.karts.find((k) => k.id === id), k = race.karts.find((x) => x.id === e.kart); if (!k || Math.hypot(h.x - k.x, h.z - k.z) < 40) gfx.addShake(id, 0.6); }
        break;
      case 'shrunk': if (mine) { flashMsg('¡ENCOGIDO!', 1.2, hi); audio.sfx('shrunk'); } break;
      case 'use':
        if (mine) audio.sfx(e.item === 'turbo' ? 'turbo' : 'use');
        if (e.item === 'rayo') { $('flash').style.opacity = 0.8; setTimeout(() => { $('flash').style.opacity = 0; }, 120); audio.sfx('shrunk'); }
        break;
      case 'hit': if (mine) { audio.sfx('hit'); gfx.addShake(e.kart, 0.4); if (e.lost) flashMsg(`−${e.lost} 🪙`, 0.9, hi); } else if (near(e.kart, 30)) audio.sfx('hit'); break;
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

function updateHUD(dt) {
  const race = S.race;
  S.hud.forEach((h, i) => {
    const p = race.karts.find((k) => k.id === S.humanIds[i]);
    h.pos.innerHTML = `${p.place + 1}<small>º/${race.karts.length}</small>`;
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
    else if (p.item) { icon = ITEM_INFO[p.item].icon; name = ITEM_INFO[p.item].name; }
    if (icon !== h.lastIcon) { h.item.textContent = icon; if (p.roulette > 0) audio.sfx('roulette'); h.lastIcon = icon; }
    h.itemname.textContent = name;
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
      g.fillStyle = hex(k.char.body); g.fill();
      g.lineWidth = me ? 6 : hum >= 0 ? 5 : 3;
      g.strokeStyle = hum >= 0 ? (S.humanIds.length > 1 ? PCOLORS[hum] : '#fff36b') : '#fff'; g.stroke();
    }
  });
}

/** Clasificación compacta arriba a la izquierda (solo se redibuja cuando cambia). */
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
    const dot = document.createElement('i'); dot.style.background = hex(k.char.body);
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
  return order.map((k, i) => ({ id: k.id, name: k.name, human: !!(k.isPlayer || k.pid), color: k.char.body,
    time: k.finished ? fmtTime(k.finishTime) : '—', plus: cup ? CUP_POINTS[i] : null, total: cup ? cup.points.get(k.id) : null }));
}

function rowName(r) {
  const hi = humanIdx(r.id);
  if (S.online) return r.name + (hi >= 0 ? ' (tú)' : '');
  if (hi < 0) return r.name;
  return `${r.name} (${S.humanIds.length > 1 ? 'J' + (hi + 1) : 'tú'})`;
}

function renderResults(rows, isCup) {
  const t = $('resTable');
  t.innerHTML = '';
  const head = t.insertRow(); ['#', 'Piloto', 'Tiempo', ...(isCup ? ['+Pts', 'Total'] : [])].forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
  rows.forEach((k, i) => {
    const r = t.insertRow(); if (humanIdx(k.id) >= 0) r.className = 'me';
    r.insertCell().textContent = ord(i + 1);
    const c = r.insertCell(); const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = hex(k.color);
    c.appendChild(dot); c.appendChild(document.createTextNode(rowName(k)));
    if (S.online && k.human && humanIdx(k.id) < 0) { const tg = document.createElement('span'); tg.className = 'ptag'; tg.textContent = 'jugador'; c.appendChild(tg); }
    r.insertCell().textContent = k.time;
    if (isCup) { r.insertCell().textContent = '+' + k.plus; r.insertCell().textContent = k.total; }
  });
  const places = S.humanIds.map((id) => rows.findIndex((k) => k.id === id) + 1);
  if (places.length === 1) $('resTitle').textContent = places[0] === 1 ? '¡HAS GANADO!' : `HAS QUEDADO ${ord(places[0])}`;
  else {
    const w = places.indexOf(Math.min(...places));
    $('resTitle').textContent = `¡GANA EL JUGADOR ${w + 1}!  (J1 ${ord(places[0])} · J2 ${ord(places[1])})`;
  }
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
  const order = standings(race);
  const cup = S.cup;
  if (cup) order.forEach((k, i) => cup.points.set(k.id, (cup.points.get(k.id) || 0) + CUP_POINTS[i]));
  const rows = resultRows(order, cup);
  renderResults(rows, !!cup);
  const list = [];
  if (cup) {
    cup.idx++;
    if (cup.idx < TRACK_ORDER.length) list.push([`Siguiente: ${TRACKS[TRACK_ORDER[cup.idx]].name}`, '', () => startRace(TRACK_ORDER[cup.idx])]);
    else list.push(['Ver podio', '', showPodium]);
  } else list.push(['Repetir', '', () => startRace(S.track.def.id)]);
  if (S.online) {
    S.online.net.broadcast({ t: 'res', rows, cup: !!cup });
    list.push(['Volver a la sala', 'alt', backToLobby]);
    list.push(['Cerrar sala', 'ghost', leaveOnline]);
  } else list.push(['Menú', 'ghost', quitToMenu]);
  resButtons(list);
  show('results');
}

function podiumRows() {
  const cup = S.cup;
  return [...racersDef].sort((a, b) => (cup.points.get(b.id) || 0) - (cup.points.get(a.id) || 0) || a.id - b.id)
    .map((r) => ({ id: r.id, name: r.name, human: !!(r.isPlayer || r.pid), color: r.char.body, pts: cup.points.get(r.id) || 0 }));
}

function renderPodium(ranked) {
  const pod = $('podium'); pod.innerHTML = '';
  for (const [idx, cls] of [[1, 'p2'], [0, 'p1'], [2, 'p3']]) {
    const r = ranked[idx]; const d = document.createElement('div'); d.className = cls;
    d.textContent = ord(idx + 1);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = rowName(r); d.appendChild(nm);
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = hex(r.color); dot.style.marginTop = '8px'; d.appendChild(dot);
    pod.appendChild(d);
  }
  const places = S.humanIds.map((id) => ranked.findIndex((r) => r.id === id) + 1);
  if (places.length === 1) $('podTitle').textContent = places[0] === 1 ? '¡CAMPEÓN DE LA COPA!' : `COPA TERMINADA · ${ord(places[0])}`;
  else $('podTitle').textContent = `COPA TERMINADA · J1 ${ord(places[0])} · J2 ${ord(places[1])}`;
  const t = $('podTable'); t.innerHTML = '';
  ranked.forEach((r, i) => {
    const row = t.insertRow(); if (humanIdx(r.id) >= 0) row.className = 'me';
    row.insertCell().textContent = ord(i + 1);
    const c = row.insertCell(); const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = hex(r.color);
    c.appendChild(dot); c.appendChild(document.createTextNode(rowName(r)));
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
      lobby: { players: [{ pid: 'host', name, char: S.chars[0] }], mode: S.mode, trackId: S.trackId, diff: S.diff } };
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
    net.toHost({ t: 'hello', name, char: S.chars[0] });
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
  S.online.lobby.players.forEach((p) => { p.ready = false; });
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

function freeChar(want, exceptPid) {
  const used = S.online.lobby.players.filter((p) => p.pid !== exceptPid).map((p) => p.char);
  if (!used.includes(want)) return want;
  return CHARACTERS.findIndex((_, i) => !used.includes(i));
}

function hostOnMsg(pid, m) {
  const O = S.online; if (!O || !m) return;
  const L = O.lobby;
  if (m.t === 'hello') {
    if (S.race || S.screen === 'results' || S.screen === 'podiumScr') { O.net.send(pid, { t: 'deny', reason: 'La partida ya ha empezado. Entra cuando volváis a la sala.' }); O.net.kick(pid); return; }
    if (L.players.length >= MAX_ONLINE) { O.net.send(pid, { t: 'deny', reason: `La sala está llena (máximo ${MAX_ONLINE}).` }); O.net.kick(pid); return; }
    L.players = L.players.filter((p) => p.pid !== pid);
    L.players.push({ pid, name: cleanName(String(m.name || '')), char: freeChar(Number(m.char) || 0, pid), ready: false });
    audio.sfx('gotItem');
    broadcastLobby();
  } else if (m.t === 'char') {
    const pl = L.players.find((p) => p.pid === pid);
    const c = Number(m.char);
    if (pl && !pl.ready && c >= 0 && c < CHARACTERS.length && freeChar(c, pid) === c) { pl.char = c; broadcastLobby(); }
  } else if (m.t === 'ready') {
    const pl = L.players.find((p) => p.pid === pid);
    if (pl && !S.race) { pl.ready = !!m.v; audio.sfx(pl.ready ? 'gotItem' : 'click'); broadcastLobby(); }
  } else if (m.t === 'p') {
    const k = S.race?.karts.find((x) => x.pid === pid && x.remote);
    if (k && Array.isArray(m.k) && m.k.length >= 14 && m.k.every(Number.isFinite)) { O.poses.set(k.id, m.k); O.seen.set(pid, performance.now()); }
  } else if (m.t === 'use') {
    const k = S.race?.karts.find((x) => x.pid === pid && x.remote);
    if (k) O.uses.add(k.id);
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
    const c = CHARACTERS[r.ci] || CHARACTERS[0];
    return { id: r.id, name: r.name, char: c, stats: c.stats, isPlayer: r.isPlayer, pid: r.pid, skill: r.skill,
      label: r.pid && r.pid !== O.myPid ? r.name : undefined };
  });
  const mine = racers.find((r) => r.pid === O.myPid);
  if (!mine) return;
  racersDef = racers;
  S.track = track; S.cup = null;
  O.myId = mine.id;
  S.humanIds = [mine.id];
  S.race = createRace(track, racers);
  O.me = S.race.karts.find((k) => k.id === mine.id);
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
  flashMsg(track.def.name, 2.2);
}

function clientOnSnap(snap) {
  const O = S.online, race = S.race;
  if (!race || !O.buf) return;
  O.buf.push(snap, performance.now() / 1000);
  race.phase = snap.ph; race.countdown = snap.cd; race.raceTime = snap.rt;
  [...snap.b].forEach((c, i) => { if (race.boxes[i]) race.boxes[i].active = c === '1'; });
  if (snap.c) [...snap.c].forEach((c, i) => { if (race.coins[i]) race.coins[i].active = c === '1'; });
  race.hazards = snap.h.map(([id, x, z]) => ({ id, x, z }));
  race.effects = snap.e.map(([id, type, x, z, t, life, r]) => ({ id, type, x, z, t, life, r }));
  O.projRecv = performance.now() / 1000;
  race.projectiles = snap.p.map(([id, ty, x, y, z, heading, t, fuse]) => ({ id, type: ty === 0 ? 'misil' : 'bomba', x, y, z, heading, t, fuse, x0: x, z0: z }));
  const mineArr = snap.byId.get(O.myId);
  if (mineArr) applyHostFields(O.me, mineArr, O.useLock > 0);
  // eventos: sonidos, mensajes y efectos sobre mi kart
  race.events = snap.ev.map((e) => ({ ...e, net: true }));
  handleEvents(race);
}

function clientStep(dt) {
  const O = S.online, race = S.race, me = O.me;
  race.time += dt;
  if (O.useLock > 0) O.useLock -= dt;
  if (race.phase === 'racing' || race.phase === 'ending' || race.phase === 'finished') {
    let ctrl = me.finished ? aiControl(me, race, dt) : input.read('solo', 0);
    me.topMul = me.finished ? 0.95 : 1;
    me._steer = ctrl.steer;
    const wantItem = ctrl.item;
    stepKart(me, ctrl, race.track, dt);
    // usar objeto: lo decide el anfitrión
    if (wantItem && !O.prevItem && me.item && O.useLock <= 0 && me.spin <= 0) { O.net.toHost({ t: 'use' }); O.useLock = 0.6; me.item = null; }
    O.prevItem = wantItem;
    // choques con los demás karts (sus posiciones mandan)
    for (const o of race.karts) {
      if (o === me || Math.abs(o.y - me.y) > 1.2) continue;
      const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz);
      if (d > 0 && d < 1.8) {
        me.x += dx / d * (1.8 - d); me.z += dz / d * (1.8 - d); me.speed *= 0.97;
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
  while (acc >= STEP && n < 6) { clientStep(STEP); acc -= STEP; n++; }
  if (n >= 6) acc = 0;
  // pose propia al anfitrión (30 por segundo)
  if (now - O.lastPose > 1000 / 30) { O.lastPose = now; O.net.toHost({ t: 'p', k: encodePose(O.me) }); }
  // karts ajenos interpolados
  const smp = O.buf.sample(now / 1000);
  if (smp) {
    const [a, b, f] = smp;
    for (const k of race.karts) {
      if (k === O.me) continue;
      const A = a.byId.get(k.id), B = b.byId.get(k.id);
      if (A && B) applyInterpolated(k, A, B, f);
    }
  }
  // proyectiles: avance estimado desde el último paquete
  const age = Math.min(0.12, now / 1000 - (O.projRecv || 0));
  for (const p of race.projectiles) if (p.type === 'misil') { p.x = p.x0 + Math.sin(p.heading) * 44 * age; p.z = p.z0 + Math.cos(p.heading) * 44 * age; }
  audio.engine(O.me.speed, O.me.boost > 0, S.screen === 'none');
  gfx.update(race, dt);
  updateHUD(dt);
  gfx.render();
}

function clientShowResults(m) {
  if (!S.online) return;
  renderResults(m.rows, m.cup);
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
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = hex(CHARACTERS[p.char].body);
    row.appendChild(dot);
    const nm = document.createElement('b'); nm.textContent = p.name; row.appendChild(nm);
    row.appendChild(document.createTextNode(' · ' + CHARACTERS[p.char].name));
    if (p.pid === 'host') { const t = document.createElement('span'); t.className = 'ptag'; t.textContent = 'anfitrión'; row.appendChild(t); }
    else {
      const t = document.createElement('span'); t.className = 'ptag ' + (p.ready ? 'ok' : 'wait'); t.textContent = p.ready ? '✓ listo' : 'eligiendo…'; row.appendChild(t);
      if (p.ready) row.classList.add('rdy');
    }
    if (p.pid === O.myPid) { const t = document.createElement('span'); t.className = 'ptag me'; t.textContent = 'tú'; row.appendChild(t); }
    pl.appendChild(row);
  });
  const me = L.players.find((p) => p.pid === O.myPid);
  const lc = $('lchars'); lc.innerHTML = '';
  CHARACTERS.forEach((c, i) => {
    const d = document.createElement('div');
    const taken = L.players.some((p) => p.char === i && p.pid !== O.myPid);
    const locked = me && me.ready;
    d.className = 'char' + (me && me.char === i ? ' sel' : '') + (taken || (locked && me.char !== i) ? ' taken' : '');
    const sw = document.createElement('div'); sw.className = 'sw'; sw.style.background = `linear-gradient(135deg, ${hex(c.head)}, ${hex(c.body)})`;
    d.appendChild(sw); d.appendChild(document.createTextNode(c.name));
    d.onclick = () => {
      if (taken || locked) return;
      click(); S.chars[0] = i;
      if (O.role === 'host') { const h = L.players.find((p) => p.pid === 'host'); h.char = i; broadcastLobby(); showLobby(); }
      else O.net.toHost({ t: 'char', char: i });
    };
    lc.appendChild(d);
  });
  // detalles del personaje elegido
  const mc = CHARACTERS[me ? me.char : S.chars[0]];
  if (lpreview.cur !== mc) { lpreview.set(mc); lpreview.cur = mc; }
  $('lcname').textContent = mc.name; $('lcdesc').textContent = mc.desc;
  renderStats($('lstats'), mc);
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
    $('btnGo').textContent = all ? '¡EMPEZAR!' : `LISTOS ${nReady}/${guests.length}`;
  } else {
    $('btnReady').textContent = me && me.ready ? 'CANCELAR LISTO' : '¡LISTO!';
    $('btnReady').className = 'btn' + (me && me.ready ? ' ghost' : '');
  }
  $('lsummary').textContent = `${MODES.find((m) => m.id === L.mode).name} · ${L.mode === 'carrera' ? TRACKS[L.trackId].name + ' · ' : ''}${DIFFS[L.diff].name}`;
  if (isHost) {
    const md = $('lmodes'); md.innerHTML = '';
    MODES.forEach((m) => opt(md, m.name, L.mode === m.id, () => { L.mode = m.id; broadcastLobby(); }));
    const df = $('ldiffs'); df.innerHTML = '';
    DIFFS.forEach((d, i) => opt(df, d.name, L.diff === i, () => { L.diff = i; broadcastLobby(); }));
    $('ltrackSec').style.display = L.mode === 'carrera' ? '' : 'none';
    const tr = $('ltracks'); tr.innerHTML = '';
    TRACK_ORDER.forEach((id) => {
      const t = getTrack(id);
      const d = document.createElement('div'); d.className = 'trk' + (L.trackId === id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 200; cv.height = 110; drawTrackThumb(cv, t);
      d.appendChild(cv); d.appendChild(document.createTextNode(t.def.name));
      d.onclick = () => { click(); L.trackId = id; broadcastLobby(); }; tr.appendChild(d);
    });
  }
}

function hostStart() {
  const O = S.online; if (!O || O.role !== 'host') return;
  const L = O.lobby;
  if (L.players.some((p) => p.pid !== 'host' && !p.ready)) return;
  S.diff = L.diff;
  if (L.mode === 'copa') { S.cup = { points: new Map(), idx: 0 }; startRace(TRACK_ORDER[0]); }
  else { S.cup = null; startRace(L.trackId); }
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
    if (S.screen !== 'podiumScr' && S.screen !== 'results') clientFrame(now, dt);
  } else if (S.race) {
    if ((keys.has('Escape') || keys.has('KeyP') || keys.has('Pad9')) && S.screen !== 'results' && S.screen !== 'podiumScr') setPaused(!S.paused);
    if ((!S.paused || S.online) && S.screen !== 'podiumScr') {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) { stepGame(STEP); acc -= STEP; n++; }
      if (n >= 6) acc = 0;
      const hs = S.race.karts.filter((k) => k.isPlayer);
      const fast = hs.reduce((a, b) => (Math.abs(b.speed) > Math.abs(a.speed) ? b : a), hs[0]);
      audio.engine(fast.speed, fast.boost > 0, S.screen === 'none');
      gfx.update(S.race, dt);
      updateHUD(dt);
      hostSendSnapshot(now);
      if (S.race.phase === 'finished' && !S.resultsShown) {
        S.resultsShown = true;
        setTimeout(() => { if (S.race && S.race.phase === 'finished') showResults(); }, 600);
      }
    }
    gfx.render();
  } else if (S.screen === 'setup') {
    preview.draw(dt);
  } else if (S.screen === 'lobby') {
    lpreview.draw(dt);
  }
}
requestAnimationFrame(frame);

// ganchos de depuración para pruebas automáticas
window.__kart = { S, startRace, show, getTrack, buildSetup, openOnline };

// enlace de invitación: ?sala=CODIGO
const salaParam = new URLSearchParams(location.search).get('sala');
if (salaParam) openOnline(salaParam.toUpperCase());
