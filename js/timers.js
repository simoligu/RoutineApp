// Timer Pomodoro (salvato, sopravvive alla chiusura dell'app) e timer di recupero tra le serie.
// I tempi sono calcolati da un orario di fine, quindi restano giusti anche se l'iPhone
// sospende l'app in background.
import { get, update } from './store.js';
import { uid, iso, m2t } from './util.js';
import { toast } from './ui.js';

// ---------- Suono ----------
let audio;
/** Va chiamata dentro un tocco dell'utente: su iPhone l'audio parte solo così. */
export function unlockAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* audio non disponibile */ }
}

export function beep(times = 3) {
  navigator.vibrate?.([200, 100, 200, 100, 200]);
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  for (let i = 0; i < times; i++) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    const t = t0 + i * 0.32;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.25);
  }
}

// ---------- Aggiornamento ogni mezzo secondo ----------
const tickers = new Set();
/** fn viene chiamata a ogni tick finché l'elemento `el` è nella pagina. */
export function onTick(el, fn) {
  const wrapped = () => { if (!el.isConnected) { tickers.delete(wrapped); return; } fn(); };
  tickers.add(wrapped);
  fn();
}

export const fmtMs = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

// ---------- Recupero tra le serie (non salvato) ----------
export const rest = { running: false, endsAt: 0, total: 0, finishedAt: 0 };

export function startRest(sec) {
  unlockAudio();
  rest.total = sec * 1000;
  rest.endsAt = Date.now() + rest.total;
  rest.running = true;
  rest.finishedAt = 0;
  tick();
}
export function addRest(sec) {
  if (!rest.running) return;
  rest.endsAt = Math.max(Date.now() + 1000, rest.endsAt + sec * 1000);
  rest.total = Math.max(rest.total + sec * 1000, rest.endsAt - Date.now());
  tick();
}
export function stopRest() { rest.running = false; tick(); }
export const restLeft = () => (rest.running ? rest.endsAt - Date.now() : 0);

// ---------- Pomodoro ----------
const PHASES = { focus: 'Concentrazione', short: 'Pausa breve', long: 'Pausa lunga' };
export const phaseName = (p) => PHASES[p] || p;
const phaseMs = (p, cfg) => (cfg[p] || 1) * 60000;

export function pomoLeft() {
  const t = get().study.timer;
  return t.running ? t.endsAt - Date.now() : t.remaining;
}

export function pomoStart() {
  unlockAudio();
  update((s) => {
    const t = s.study.timer;
    if (t.running) return;
    if (!(t.remaining > 0)) { t.duration = phaseMs(t.phase, s.study.pomodoro); t.remaining = t.duration; }
    t.endsAt = Date.now() + t.remaining;
    t.running = true;
  });
}

export function pomoPause() {
  update((s) => {
    const t = s.study.timer;
    if (!t.running) return;
    t.remaining = Math.max(0, t.endsAt - Date.now());
    t.running = false;
  });
}

function logFocus(s, minutes, endMs) {
  if (minutes < 1) return;
  const start = new Date(endMs - minutes * 60000);
  s.study.sessions.push({ id: uid(), date: iso(start), start: m2t(start.getHours() * 60 + start.getMinutes()), minutes: Math.round(minutes), course: s.study.timer.course || '' });
}

function goTo(s, phase, autostart, fromMs = Date.now()) {
  const t = s.study.timer;
  t.phase = phase;
  t.duration = phaseMs(phase, s.study.pomodoro);
  t.remaining = t.duration;
  t.running = !!autostart;
  t.endsAt = autostart ? fromMs + t.duration : 0;
}

/** Interrompe: se stavi studiando da almeno 5 minuti, salva il tempo fatto. */
export function pomoStop() {
  let saved = 0;
  update((s) => {
    const t = s.study.timer;
    if (t.phase === 'focus') {
      const left = t.running ? t.endsAt - Date.now() : t.remaining;
      const done = (t.duration - left) / 60000;
      if (done >= 5) { logFocus(s, done, Date.now()); saved = Math.round(done); }
    }
    goTo(s, 'focus', false);
  });
  if (saved) toast(`Salvati ${saved} minuti di studio`);
}

export function pomoSkip() {
  update((s) => {
    const t = s.study.timer;
    if (t.phase === 'focus') goTo(s, 'short', false);
    else goTo(s, 'focus', false);
  });
}

export function pomoSetCourse(course) { update((s) => { s.study.timer.course = course; }); }

/** Fase finita: salva lo studio e passa alla fase successiva. */
function completePhase() {
  const st = get();
  const t = st.study.timer;
  const endedAt = t.endsAt;
  let msg;
  update((s) => {
    const cfg = s.study.pomodoro;
    const tm = s.study.timer;
    if (tm.phase === 'focus') {
      logFocus(s, tm.duration / 60000, endedAt);
      tm.cycle = (tm.cycle || 0) + 1;
      const next = tm.cycle % (cfg.every || 4) === 0 ? 'long' : 'short';
      goTo(s, next, cfg.autoBreak, endedAt);
      msg = next === 'long' ? 'Ottimo lavoro! Pausa lunga' : 'Pausa! Alzati e muoviti un po\'';
    } else {
      goTo(s, 'focus', false);
      msg = 'Pausa finita: si torna a studiare';
    }
  });
  if (st.study.pomodoro.sound) beep(3);
  toast(msg);
}

function tick() {
  const now = Date.now();
  if (rest.running && now >= rest.endsAt) {
    rest.running = false;
    rest.finishedAt = now;
    beep(4);
    toast('Recupero finito: prossima serie!');
  }
  const t = get().study.timer;
  if (t.running && now >= t.endsAt) completePhase();
  tickers.forEach((f) => f());
}

setInterval(tick, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
