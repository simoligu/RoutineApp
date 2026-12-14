// Timer di recupero tra le serie.
import { get, update } from '../store.js';
import { h } from '../util.js';
import { openSheet } from '../ui.js';
import { onTick, fmtMs, rest, restLeft, startRest, addRest, stopRest, unlockAudio } from '../timers.js';

const PRESETS = [45, 60, 90, 120, 150, 180];
const fmtSec = (s) => (s < 60 ? `${s}″` : `${Math.floor(s / 60)}′${s % 60 ? (s % 60) + '″' : ''}`);

export function openRestTimer() {
  unlockAudio();
  const size = 220; const stroke = 12;
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const ringEl = h('div', { class: 'ring pomo-ring', style: { width: size + 'px', height: size + 'px' } });
  ringEl.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/><circle class="prog" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ok)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  const time = h('strong', { class: 'big-time' }, '');
  const sub = h('span', {}, '');
  ringEl.append(h('div', { class: 'ring-label' }, time, sub));

  const controls = h('div', { class: 'btn-row' });
  const drawControls = () => {
    controls.replaceChildren(...(rest.running
      ? [h('button', { class: 'btn', type: 'button', onclick: () => addRest(-15) }, '−15″'),
        h('button', { class: 'btn', type: 'button', onclick: () => addRest(15) }, '+15″'),
        h('button', { class: 'btn danger ghost', type: 'button', onclick: () => { stopRest(); drawControls(); } }, 'Stop')]
      : [h('button', { class: 'btn primary', type: 'button', onclick: () => { startRest(get().gym.rest || 90); drawControls(); } }, `Avvia ${fmtSec(get().gym.rest || 90)}`)]));
  };
  drawControls();

  const chips = h('div', { class: 'chips center-chips' }, PRESETS.map((s) => h('button', {
    type: 'button', class: 'chip' + ((get().gym.rest || 90) === s ? ' on' : ''),
    onclick: (e) => {
      update((st) => { st.gym.rest = s; });
      chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === e.currentTarget));
      startRest(s);
      drawControls();
    },
  }, fmtSec(s))));

  let wasRunning = rest.running;
  onTick(ringEl, () => {
    const left = restLeft();
    ringEl.querySelector('.prog').setAttribute('stroke-dashoffset', String(rest.running ? c * (1 - left / rest.total) : c));
    if (rest.running) { time.textContent = fmtMs(left); sub.textContent = 'recupero'; }
    else if (rest.finishedAt && Date.now() - rest.finishedAt < 8000) { time.textContent = 'Via!'; sub.textContent = 'prossima serie'; }
    else { time.textContent = fmtSec(get().gym.rest || 90); sub.textContent = 'pronto'; }
    if (wasRunning !== rest.running) { wasRunning = rest.running; drawControls(); }
  });

  openSheet('Timer di recupero', h('div', { class: 'form rest-timer' },
    h('div', { class: 'pomo-center' }, ringEl),
    chips,
    controls,
    h('p', { class: 'muted small center' }, 'Tocca un tempo per partire subito. Puoi chiudere questo pannello: il timer continua e lo vedi in alto. Il suono arriva solo con l\'app aperta, e con la modalità silenziosa dell\'iPhone potresti non sentirlo.')));
}
