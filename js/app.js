// Avvio dell'app: navigazione tra le schede e aggiornamento automatico della vista.
import { subscribe } from './store.js';
import { h } from './util.js';
import { icon } from './ui.js';
import * as today from './views/today.js';
import * as calendar from './views/calendar.js';
import * as study from './views/study.js';
import * as gym from './views/gym.js';
import * as diet from './views/diet.js';
import * as settings from './views/settings.js';

const ROUTES = {
  oggi: { view: today, label: 'Oggi', icon: 'home' },
  calendario: { view: calendar, label: 'Calendario', icon: 'calendar' },
  studio: { view: study, label: 'Studio', icon: 'book' },
  palestra: { view: gym, label: 'Palestra', icon: 'gym' },
  dieta: { view: diet, label: 'Dieta', icon: 'food' },
  impostazioni: { view: settings, hidden: true },
};

const main = document.getElementById('view');
const header = document.getElementById('topbar');
const nav = document.getElementById('tabbar');

const current = () => {
  const k = location.hash.replace(/^#\/?/, '').split('/')[0];
  return ROUTES[k] ? k : 'oggi';
};

function render() {
  const key = current();
  const { title, action, back, el } = ROUTES[key].view.render(render);
  document.title = `${title} · Routine`;

  header.replaceChildren(
    back ? h('a', { class: 'icon-btn', href: back, 'aria-label': 'Indietro' }, icon('left')) : h('span', { class: 'brand-dot' }),
    h('h1', {}, title),
    action ? (action.href
      ? h('a', { class: 'icon-btn', href: action.href, 'aria-label': action.label, title: action.label }, icon(action.icon))
      : h('button', { class: 'icon-btn accent', type: 'button', 'aria-label': action.label, title: action.label, onclick: action.onclick }, icon(action.icon)))
      : h('span'));

  main.replaceChildren(el);

  nav.replaceChildren(...Object.entries(ROUTES).filter(([, r]) => !r.hidden).map(([k, r]) =>
    h('a', { href: '#/' + k, class: 'tab' + (k === key ? ' on' : ''), 'aria-current': k === key ? 'page' : null }, icon(r.icon), h('span', {}, r.label))));
}

let lastKey = current();
window.addEventListener('hashchange', () => {
  const k = current();
  render();
  if (k !== lastKey) window.scrollTo(0, 0);
  lastKey = k;
});
subscribe(() => render());

// Aggiorna "Oggi" quando si torna sull'app (es. il giorno dopo) e ogni minuto.
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
setInterval(() => { if (current() === 'oggi' && !document.querySelector('.sheet-backdrop')) render(); }, 60000);

render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker non registrato', e));
}
