// Iconos de los menús: SVG propios, gruesos y con contorno oscuro (estilo juego).
const O = 'stroke="#0d1b4f" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
const svg = (body) => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  trophy: svg(`<path ${O} fill="#ffc928" d="M9 5h14v6a7 7 0 0 1-14 0z"/><path ${O} fill="none" d="M9 8H5a4 4 0 0 0 5 6M23 8h4a4 4 0 0 1-5 6"/>
    <path ${O} fill="#e8a417" d="M14 18h4v5h-4z"/><path ${O} fill="#ffc928" d="M10 23h12v4H10z"/><path fill="#fff6" d="M12 7h3v6a4 4 0 0 1-3-2z"/>`),
  star: svg(`<path ${O} fill="#ffd23f" d="M16 3l3.8 7.9 8.6 1.2-6.2 6 1.5 8.6L16 22.6l-7.7 4.1 1.5-8.6-6.2-6 8.6-1.2z"/><path fill="#fff8" d="M16 7l2 4.4-3.5.6z"/>`),
  bolt: svg(`<path ${O} fill="#ffd23f" d="M18 2L6 18h8l-3 12 15-18h-9z"/><path fill="#fff9" d="M16 6l-6 9h3z"/>`),
  flag: svg(`<path ${O} fill="none" d="M7 29V4"/><path ${O} fill="#fff" d="M7 5h20v13H7z"/>
    <path fill="#0d1b4f" d="M7 5h5v4.3H7zM17 5h5v4.3h-5zM12 9.3h5v4.4h-5zM22 9.3h5v4.4h-5zM7 13.7h5V18H7zM17 13.7h5V18h-5z"/>`),
  stopwatch: svg(`<circle ${O} cx="16" cy="18" r="11" fill="#ffd23f"/><circle cx="16" cy="18" r="8" fill="#fff"/>
    <path ${O} fill="#ff5a5a" d="M13 3h6v4h-6z"/><path ${O} fill="none" d="M16 18l4-5"/><circle cx="16" cy="18" r="1.6" fill="#0d1b4f"/>`),
  person: svg(`<circle ${O} cx="16" cy="10" r="6" fill="#fff"/><path ${O} fill="#fff" d="M5 29a11 9 0 0 1 22 0z"/>`),
  people: svg(`<circle ${O} cx="21" cy="10" r="5" fill="#b9d4ff"/><path ${O} fill="#b9d4ff" d="M13 27a8 7 0 0 1 16 0z"/>
    <circle ${O} cx="12" cy="12" r="5.5" fill="#fff"/><path ${O} fill="#fff" d="M2 29a10 8 0 0 1 20 0z"/>`),
  gauge: svg(`<path ${O} fill="#fff" d="M3 22a13 13 0 0 1 26 0z"/><path d="M5.5 20A10.5 10.5 0 0 1 9 12.5l2 2A7.5 7.5 0 0 0 8.5 20z" fill="#3fd36b"/>
    <path d="M9.5 12A10.5 10.5 0 0 1 22.5 12l-2 2a7.5 7.5 0 0 0-9 0z" fill="#ffd23f"/><path d="M23 12.5A10.5 10.5 0 0 1 26.5 20h-3a7.5 7.5 0 0 0-2.5-5.5z" fill="#ff4d4d"/>
    <path ${O} fill="none" d="M16 21l6-7"/><circle cx="16" cy="21" r="2" fill="#0d1b4f"/>`),
  kart: svg(`<path ${O} fill="#ff4d6d" d="M4 19l3-6h9l3 3h7l2 3v3H4z"/><path ${O} fill="#7fd3ff" d="M9 13l2-4h4l1 4z"/>
    <circle ${O} cx="9" cy="23" r="4" fill="#2a2f45"/><circle ${O} cx="24" cy="23" r="4" fill="#2a2f45"/><circle cx="9" cy="23" r="1.5" fill="#ddd"/><circle cx="24" cy="23" r="1.5" fill="#ddd"/>`),
  wheel: svg(`<circle ${O} cx="16" cy="16" r="13" fill="#2a2f45"/><circle cx="16" cy="16" r="7" fill="#c9d3e6"/><circle cx="16" cy="16" r="2.4" fill="#0d1b4f"/>
    <path stroke="#0d1b4f" stroke-width="2" d="M16 9v4M16 19v4M9 16h4M19 16h4"/>`),
  palette: svg(`<path ${O} fill="#ffe9c7" d="M16 3C8 3 3 9 3 16c0 7 5 13 12 13 3 0 3-3 1-5-1.5-1.5 0-4 2.5-4H23c4 0 6-3 6-6C29 8 23 3 16 3z"/>
    <circle cx="10" cy="14" r="2.4" fill="#ff4d6d"/><circle cx="14" cy="9" r="2.4" fill="#ffd23f"/><circle cx="20.5" cy="9" r="2.4" fill="#3fd36b"/><circle cx="24" cy="14" r="2.4" fill="#3f8cff"/>`),
  dice: svg(`<rect ${O} x="4" y="4" width="24" height="24" rx="6" fill="#fff"/><circle cx="10" cy="10" r="2.3" fill="#0d1b4f"/><circle cx="22" cy="10" r="2.3" fill="#0d1b4f"/>
    <circle cx="16" cy="16" r="2.3" fill="#0d1b4f"/><circle cx="10" cy="22" r="2.3" fill="#0d1b4f"/><circle cx="22" cy="22" r="2.3" fill="#0d1b4f"/>`),
  back: svg(`<path ${O} fill="none" stroke-width="4" d="M8 13a10 10 0 1 1 1 9"/><path ${O} fill="#fff" d="M3 7l6 8 6-6z"/>`),
  coin: svg(`<circle ${O} cx="16" cy="16" r="12" fill="#ffc928"/><circle cx="16" cy="16" r="8" fill="none" stroke="#e8a417" stroke-width="2"/><path fill="#fff8" d="M10 11a8 8 0 0 1 6-4v3a5 5 0 0 0-4 3z"/>`),
  crystal: svg(`<path ${O} fill="#7fe3ff" d="M16 2l10 9-10 19L6 11z"/><path fill="#c7f4ff" d="M16 2l-4 9h8z"/><path fill="#3bb8e6" d="M16 30l4-19h6z"/>`),
  cart: svg(`<path ${O} fill="none" d="M3 5h4l3 15h14l3-10H8.5"/><path ${O} fill="#7dff9a" d="M9 10h17l-2.5 8H10.5z"/><circle ${O} cx="12" cy="26" r="2.5" fill="#fff"/><circle ${O} cx="22" cy="26" r="2.5" fill="#fff"/>`),
  globe: svg(`<circle ${O} cx="16" cy="16" r="13" fill="#3f8cff"/><path fill="#3fd36b" d="M9 8c3 1 4 4 2 6s-1 5 1 7c-4 0-8-5-8-8 1-2 3-4 5-5zM19 5c4 1 8 5 8 10-3 0-4-2-6-1s-2 4-5 3c0-3-3-4-2-7s4-2 5-5z"/>
    <circle cx="16" cy="16" r="13" fill="none" stroke="#0d1b4f" stroke-width="2.2"/>`),
  target: svg(`<circle ${O} cx="16" cy="16" r="13" fill="#ff4d6d"/><circle cx="16" cy="16" r="9" fill="#fff"/><circle cx="16" cy="16" r="5" fill="#ff4d6d"/><circle cx="16" cy="16" r="1.8" fill="#fff"/>`),
  steer: svg(`<circle ${O} cx="16" cy="16" r="12" fill="none" stroke-width="4"/><circle cx="16" cy="16" r="12" fill="none" stroke="#fff" stroke-width="2"/>
    <path ${O} fill="#fff" d="M5 15h22v3H5zM14.5 18h3v9h-3z"/><circle ${O} cx="16" cy="16.5" r="3" fill="#ffd23f"/>`),
  weight: svg(`<path ${O} fill="#c9d3e6" d="M11 10a5 5 0 1 1 10 0h-2.5a2.5 2.5 0 0 0-5 0z"/><path ${O} fill="#c9d3e6" d="M8 11h16l3 17H5z"/><path fill="#fff8" d="M9 13h3l-2 12H8z"/>`),
  mountain: svg(`<path ${O} fill="#8fd18a" d="M2 27l9-15 5 7 4-5 10 13z"/><path fill="#fff" d="M11 12l-3 5 3-1 2 2z"/>`),
  user: svg(`<circle ${O} cx="16" cy="11" r="7" fill="#ffd23f"/><path ${O} fill="#ff8c42" d="M4 29a12 10 0 0 1 24 0z"/><circle cx="13.5" cy="10" r="1.3" fill="#0d1b4f"/><circle cx="18.5" cy="10" r="1.3" fill="#0d1b4f"/>`),
  chevL: svg(`<path ${O} fill="#fff" d="M21 4L9 16l12 12 3-3-9-9 9-9z"/>`),
  chevR: svg(`<path ${O} fill="#fff" d="M11 4l12 12-12 12-3-3 9-9-9-9z"/>`),
  pad: svg(`<path ${O} fill="#c9d3e6" d="M9 9h14c4 0 6 3 7 8s0 9-3 9-4-4-6-5h-10c-2 1-3 5-6 5s-4-4-3-9 3-8 7-8z"/><path ${O} fill="none" d="M8 14v6M5 17h6"/><circle cx="22" cy="14.5" r="1.7" fill="#3fd36b"/><circle cx="25" cy="17.5" r="1.7" fill="#ff4d6d"/><circle cx="19" cy="17.5" r="1.7" fill="#3f8cff"/><circle cx="22" cy="20.5" r="1.7" fill="#ffd23f"/>`),
  keyboard: svg(`<rect ${O} x="2" y="8" width="28" height="17" rx="3" fill="#fff"/><path fill="#0d1b4f" d="M6 12h3v3H6zM11 12h3v3h-3zM16 12h3v3h-3zM21 12h3v3h-3zM9 17h14v3H9z"/>`),
  stop: svg(`<path ${O} fill="#ff4d6d" d="M11 3h10l8 8v10l-8 8H11l-8-8V11z"/><path fill="#fff" d="M9 14h14v4H9z"/>`),
  drift: svg(`<path ${O} fill="none" stroke-width="3.2" d="M6 24c3-12 17-14 20-6"/><path fill="none" stroke="#7fe3ff" stroke-width="2" stroke-linecap="round" d="M6 24c3-12 17-14 20-6"/><path ${O} fill="#ff8c42" d="M26 9l2 5 5 1-5 2-2 5-2-5-5-2 5-1z" transform="translate(-3 -4) scale(.95)"/>`),
  box: svg(`<path ${O} fill="#7fe3ff" d="M4 12l12-6 12 6v12l-12 6-12-6z"/><path ${O} fill="#c7f4ff" d="M4 12l12 6 12-6"/><path ${O} fill="none" d="M16 18v12"/><path fill="#fff" d="M14 21l-1 4 3-2z"/>`),
  pause: svg(`<circle ${O} cx="16" cy="16" r="13" fill="#fff"/><path fill="#0d1b4f" d="M11 9h4v14h-4zM17 9h4v14h-4z"/>`),
  sound: svg(`<path ${O} fill="#fff" d="M4 12h6l7-6v20l-7-6H4z"/><path ${O} fill="none" d="M21 11a6 6 0 0 1 0 10M24 7a11 11 0 0 1 0 18"/>`),
  eye: svg(`<path ${O} fill="#fff" d="M2 16c4-7 9-10 14-10s10 3 14 10c-4 7-9 10-14 10S6 23 2 16z"/><circle ${O} cx="16" cy="16" r="5" fill="#3f8cff"/><circle cx="16" cy="16" r="2" fill="#0d1b4f"/>`),
  lock: svg(`<path ${O} fill="none" stroke-width="3" d="M10 14V10a6 6 0 0 1 12 0v4"/><rect ${O} x="6" y="14" width="20" height="15" rx="3" fill="#ffd23f"/>`),
  skull: svg(`<path ${O} fill="#f3f0ff" d="M16 3C9 3 5 8 5 14c0 4 2 6 4 7v5h14v-5c2-1 4-3 4-7 0-6-4-11-11-11z"/><circle cx="11.5" cy="14.5" r="3" fill="#0d1b4f"/><circle cx="20.5" cy="14.5" r="3" fill="#0d1b4f"/><path ${O} fill="none" d="M13 26v-3M16 26v-3M19 26v-3"/>`),
  balloon: svg(`<path ${O} fill="none" d="M16 22c-1 3 2 4 0 8"/><ellipse ${O} cx="16" cy="12" rx="9" ry="10" fill="#ff4d6d"/><path fill="#fff9" d="M11 8a5 5 0 0 1 4-3v3z"/><path ${O} fill="#ff4d6d" d="M14 22h4l-2 2.5z"/>`),
  sliders: svg(`<path ${O} fill="none" stroke-width="3" d="M5 9h22M5 16h22M5 23h22"/><circle ${O} cx="11" cy="9" r="3.4" fill="#ffd23f"/><circle ${O} cx="21" cy="16" r="3.4" fill="#7fe3ff"/><circle ${O} cx="14" cy="23" r="3.4" fill="#ff4d6d"/>`),
  crown: svg(`<path ${O} fill="#ffc928" d="M4 11l6 5 6-9 6 9 6-5-3 15H7z"/><path ${O} fill="#e8a417" d="M7 23h18v3H7z"/><circle cx="16" cy="18" r="2" fill="#ff4d6d"/><path fill="#fff8" d="M8 15l2 2-1 5z"/>`),
  virus: svg(`<path ${O} fill="none" d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25"/><circle ${O} cx="16" cy="16" r="8" fill="#7ee05a"/><circle cx="13" cy="14" r="1.8" fill="#2f8a2a"/><circle cx="18.5" cy="18" r="2.2" fill="#2f8a2a"/><path fill="#fff8" d="M11 12a5 5 0 0 1 4-3v2z"/>`),
  bomb: svg(`<circle ${O} cx="14" cy="19" r="10" fill="#3a3f5c"/><path ${O} fill="#8a8fa8" d="M18 7h5v5h-5z"/><path ${O} fill="none" d="M23 8c2-3 4-3 6-1"/><path fill="#ffd23f" d="M28 4l1.5 2.5L32 7l-2.5 1.5L28 11l-1-2.5L24 7l3-1z"/><path fill="#fff6" d="M8 15a7 7 0 0 1 5-5v3a4 4 0 0 0-3 3z"/>`),
  medal: svg(`<path ${O} fill="#7fe3ff" d="M9 3h6l3 8h-6zM23 3h-6l-3 8h6z"/><circle ${O} cx="16" cy="20" r="9" fill="#ffc928"/><path fill="#fff6" stroke="#0d1b4f" stroke-width="1.6" stroke-linejoin="round" d="M16 15l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z"/>`),
  chat: svg(`<path ${O} fill="#fff" d="M4 6h24v15H14l-6 6v-6H4z"/><circle cx="11" cy="13.5" r="1.8" fill="#0d1b4f"/><circle cx="16" cy="13.5" r="1.8" fill="#0d1b4f"/><circle cx="21" cy="13.5" r="1.8" fill="#0d1b4f"/>`),
};

/** Rellena todos los elementos con data-ico="nombre" con su icono (una vez). */
export function fillIcons(root = document) {
  for (const el of root.querySelectorAll('[data-ico]')) {
    if (el.querySelector(':scope > svg.ico')) continue;
    const ic = ICONS[el.dataset.ico];
    if (ic) el.insertAdjacentHTML('afterbegin', ic);
  }
}
