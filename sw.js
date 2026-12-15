// Service worker: rende l'app disponibile offline.
// Quando modifichi i file dell'app, aumenta VERSION così i telefoni scaricano la nuova versione.
const VERSION = 'routine-v6';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/store.js', './js/util.js', './js/ui.js', './js/agenda.js', './js/editors.js', './js/foods.js', './js/ics.js', './js/theme.js', './js/timers.js', './js/photos.js', './js/backup.js',
  './js/views/today.js', './js/views/calendar.js', './js/views/study.js', './js/views/gym.js', './js/views/diet.js', './js/views/settings.js',
  './js/views/libretto.js', './js/views/pomodoro.js', './js/views/rest.js', './js/views/progress.js', './js/views/sleep.js', './js/views/workout.js', './js/views/templates.js', './js/views/weight.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Open Food Facts: sempre dalla rete
  // Prima la rete (così vedi subito gli aggiornamenti), poi la cache se sei offline.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
