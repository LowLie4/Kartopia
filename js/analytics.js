// Estadísticas de juego anónimas con PostHog (cuánta gente juega, cuánto rato, qué circuitos y modos).
// No se graba la pantalla ni se capturan clics: solo los eventos que mandamos a mano con track().
// Se puede desactivar en Ajustes. En localhost no se envía nada (salvo con ?analytics=1).
const KEY = 'phc_uWypVjDTC6ReYWtULdpMgW9RCYiFo5LtFuRQzV589zWz'; // clave pública del proyecto (no es secreta)
const HOST = 'https://us.i.posthog.com';
const OPT_KEY = 'kartopia.analytics'; // 'off' = el jugador lo ha desactivado
const HEARTBEAT = 120; // s: un aviso cada 2 min mientras la pestaña está visible, para medir el tiempo de juego

let ph = null, loading = null, beat = null;

export function analyticsEnabled() {
  try { return localStorage.getItem(OPT_KEY) !== 'off'; } catch { return true; }
}

function allowedHere() {
  if (typeof location === 'undefined' || location.protocol === 'file:' || navigator.webdriver) return false;
  if (new URLSearchParams(location.search).get('analytics') === '1') return true;
  return !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
}

/** Carga PostHog (en segundo plano: si falla o lo bloquea un bloqueador, el juego sigue igual). */
export function initAnalytics() {
  if (ph || loading || !analyticsEnabled() || !allowedHere()) return;
  loading = import('../vendor/posthog.module.js').then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: HOST,
      persistence: 'localStorage', // sin cookies; sirve para contar a los que vuelven
      autocapture: false, capture_pageview: true, capture_pageleave: true,
      disable_session_recording: true, person_profiles: 'identified_only',
    });
    if (posthog.has_opted_out_capturing?.()) posthog.opt_in_capturing();
    ph = posthog;
    beat = setInterval(() => { if (document.visibilityState === 'visible') track('sigue_jugando'); }, HEARTBEAT * 1000);
  }).catch(() => { /* sin estadísticas */ }).finally(() => { loading = null; });
}

/** Activa o desactiva el envío (interruptor de Ajustes). */
export function setAnalyticsEnabled(on) {
  try { localStorage.setItem(OPT_KEY, on ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
  if (on) { if (ph) ph.opt_in_capturing(); else initAnalytics(); }
  else if (ph) { ph.opt_out_capturing(); clearInterval(beat); beat = null; ph = null; }
}

/** Manda un evento con sus datos. No hace nada si está desactivado o no ha cargado. */
export function track(event, props) {
  if (!ph) return;
  try { ph.capture(event, props); } catch { /* sin estadísticas */ }
}
