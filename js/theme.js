// Tema chiaro/scuro e colore principale scelti dall'utente.
import { get } from './store.js';

export const ACCENTS = {
  indigo: { name: 'Indaco', light: '#4f46e5', dark: '#8b8cff' },
  blue: { name: 'Blu', light: '#2563eb', dark: '#60a5fa' },
  teal: { name: 'Verde acqua', light: '#0d9488', dark: '#2dd4bf' },
  green: { name: 'Verde', light: '#16a34a', dark: '#4ade80' },
  orange: { name: 'Arancio', light: '#ea580c', dark: '#fb923c' },
  red: { name: 'Rosso', light: '#dc2626', dark: '#f87171' },
  pink: { name: 'Rosa', light: '#db2777', dark: '#f472b6' },
  purple: { name: 'Viola', light: '#9333ea', dark: '#c084fc' },
};

export const MODES = [['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']];

const media = matchMedia('(prefers-color-scheme: dark)');

export function isDark() {
  const mode = get().settings.theme?.mode || 'auto';
  return mode === 'dark' || (mode === 'auto' && media.matches);
}

export function applyTheme() {
  const t = get().settings.theme || {};
  const root = document.documentElement;
  if (t.mode === 'light' || t.mode === 'dark') root.dataset.theme = t.mode;
  else delete root.dataset.theme;
  const dark = isDark();
  const a = ACCENTS[t.accent] || ACCENTS.indigo;
  root.style.setProperty('--accent', dark ? a.dark : a.light);
  root.style.colorScheme = dark ? 'dark' : 'light';
  // colore della barra di stato / della finestra
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = dark ? '#0f1115' : '#f6f7fb';
  document.head.append(meta);
}

media.addEventListener?.('change', applyTheme);
