// Pantalla de controles: todo sale de esta tabla, así hay un único sitio que actualizar.
import { ICONS } from './icons.js';

const K = (...ks) => ks; // grupo de teclas que se pulsan juntas / alternativas
// Cada fila: [icono, acción, explicación, [alternativas]] ; cada alternativa es una lista de teclas
export const CONTROL_TABS = [
  {
    id: 'kb', name: 'Teclado', ico: 'keyboard',
    rows: [
      ['gauge', 'Acelerar', '', [K('↑'), K('W')]],
      ['stop', 'Frenar / marcha atrás', '', [K('↓'), K('S')]],
      ['steer', 'Girar', '', [K('←', '→'), K('A', 'D')]],
      ['drift', 'Derrapar', 'Mantén en la curva y suelta para el mini-turbo', [K('Espacio'), K('Shift'), K('K')]],
      ['box', 'Objeto hacia delante', '', [K('E'), K('J')]],
      ['box', 'Objeto hacia atrás', 'Plátanos, charcos y misiles hacia los de detrás', [K('X'), K('Q'), K('L')]],
      ['pause', 'Pausa', '', [K('Esc'), K('P')]],
      ['sound', 'Silenciar', '', [K('M')]],
      ['eye', 'Cambiar de piloto', 'Mientras miras una carrera online', [K('←', '→')]],
    ],
  },
  {
    id: 'pad', name: 'Mando', ico: 'pad',
    note: 'Xbox / genéricos. En PlayStation: A = ✕ · B = ○ · X = □ · Y = △',
    rows: [
      ['gauge', 'Acelerar', '', [K('A'), K('RT')]],
      ['stop', 'Frenar / marcha atrás', '', [K('B'), K('LT')]],
      ['steer', 'Girar', '', [K('Stick izq.'), K('Cruceta')]],
      ['drift', 'Derrapar', 'Mantén en la curva y suelta para el mini-turbo', [K('RB')]],
      ['box', 'Objeto hacia delante', '', [K('X')]],
      ['box', 'Objeto hacia atrás', '', [K('Y'), K('LB')]],
      ['pause', 'Pausa', '', [K('Start')]],
    ],
  },
  {
    id: 'duo', name: '2 jugadores', ico: 'people',
    note: 'Pantalla dividida en el mismo PC. Con mandos: el 1.º es del jugador 1 y el 2.º del jugador 2.',
    duo: [
      ['gauge', 'Acelerar', [K('W')], [K('↑')]],
      ['stop', 'Frenar', [K('S')], [K('↓')]],
      ['steer', 'Girar', [K('A', 'D')], [K('←', '→')]],
      ['drift', 'Derrapar', [K('Espacio'), K('Shift izq.')], [K('Shift dcho.'), K('Ctrl dcho.')]],
      ['box', 'Objeto adelante', [K('E')], [K('Enter')]],
      ['box', 'Objeto atrás', [K('Q')], [K('-')]],
    ],
  },
  {
    id: 'tips', name: 'Trucos', ico: 'star',
    tips: [
      ['flag', 'Turbo de salida', 'Acelera justo cuando se enciende la 2.ª luz del semáforo. Si aceleras antes, se ahoga el motor.'],
      ['drift', 'Mini-turbo', 'Las chispas pasan de azul a naranja y, si aguantas mucho, a morado (ultra turbo). Girando hacia el derrape cargan rápido; recto, más lento; con contravolante, casi nada.'],
      ['kart', 'Rebufo', 'Ve pegado detrás de otro kart unos segundos y saldrás disparado.'],
      ['mountain', 'Atajos ocultos', 'Cada circuito esconde un hueco en el muro con un camino de tierra más corto.'],
      ['box', 'Objetos', 'Si vas por detrás, te tocan objetos más potentes.'],
      ['coin', 'Monedas', 'Cada moneda de la pista te da un poco más de velocidad punta (hasta 10).'],
    ],
  },
];

const kbd = (k) => `<kbd>${k}</kbd>`;
const keysHtml = (alts) => alts.map((g) => `<span class="kgrp">${g.map(kbd).join('')}</span>`).join('<i>o</i>');
const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/** Pinta la pestaña `tab` dentro de `body`. */
export function renderControls(body, tab) {
  const t = CONTROL_TABS.find((x) => x.id === tab) || CONTROL_TABS[0];
  let h = t.note ? `<div class="ctlnote">${esc(t.note)}</div>` : '';
  if (t.rows) {
    h += '<div class="ctlgrid">' + t.rows.map(([ic, name, desc, alts], i) =>
      `<div class="ctl" style="--i:${i}">${ICONS[ic] || ''}<div class="cn"><b>${esc(name)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</div><div class="ck">${keysHtml(alts)}</div></div>`).join('') + '</div>';
  }
  if (t.duo) {
    h += `<div class="ctlduo"><div></div><div class="pj p1">Jugador 1</div><div class="pj p2">Jugador 2</div>` +
      t.duo.map(([ic, name, a, b], i) => `<div class="ctl dn" style="--i:${i}">${ICONS[ic] || ''}<b>${esc(name)}</b></div><div class="ck p1">${keysHtml(a)}</div><div class="ck p2">${keysHtml(b)}</div>`).join('') + '</div>';
  }
  if (t.tips) {
    h += '<div class="tipgrid">' + t.tips.map(([ic, name, desc], i) =>
      `<div class="tip" style="--i:${i}">${ICONS[ic] || ''}<div><b>${esc(name)}</b><small>${esc(desc)}</small></div></div>`).join('') + '</div>';
  }
  body.innerHTML = h;
}

/** Ayuda corta para la pantalla de selección. */
export function quickHelp(players) {
  const chip = (ic, keys, label) => `<span class="qh">${ICONS[ic]}${keys}<em>${label}</em></span>`;
  if (players === 2) {
    return `<div class="qrow"><b class="p1">J1</b>${chip('steer', kbd('W') + kbd('A') + kbd('S') + kbd('D'), 'conducir')}${chip('drift', kbd('Espacio'), 'derrape')}${chip('box', kbd('E') + '/' + kbd('Q'), 'objeto')}</div>` +
      `<div class="qrow"><b class="p2">J2</b>${chip('steer', kbd('↑') + kbd('←') + kbd('↓') + kbd('→'), 'conducir')}${chip('drift', kbd('Shift dcho.'), 'derrape')}${chip('box', kbd('Enter') + '/' + kbd('-'), 'objeto')}</div>`;
  }
  return `<div class="qrow">${chip('steer', kbd('↑') + kbd('←') + kbd('↓') + kbd('→'), 'o WASD')}${chip('drift', kbd('Espacio'), 'derrape')}${chip('box', kbd('E'), 'objeto')}${chip('box', kbd('X'), 'atrás')}</div>`;
}
