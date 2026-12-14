// Stato dell'app, salvato nel localStorage del dispositivo.

const KEY = 'routine.v1';
const listeners = new Set();

export function defaults() {
  return {
    version: 1,
    settings: {
      semesterStart: '',   // le lezioni compaiono solo dentro questo intervallo (se impostato)
      semesterEnd: '',
      breaks: [],          // [{id, from, to, label}] periodi senza lezioni (vacanze)
      dayStart: '07:00',   // vista settimanale
      dayEnd: '23:00',
    },
    lessons: [],           // [{id, course, weekday 1-7, start, end, room}]
    exams: [],             // [{id, course, date, time, duration, location, notes, cfu, grade}]
    events: [],            // [{id, title, date, start, end, allDay, repeat:'none'|'weekly', until, notes}]
    gym: {
      days: [1, 3, 5],     // giorni preferiti (1 = lunedì)
      perWeek: 3,
      duration: 90,        // minuti, incluso spostamento
      windowStart: '07:00',
      windowEnd: '22:00',
      buffer: 30,          // minuti liberi prima/dopo altri impegni
      preferred: 'evening', // morning | lunch | afternoon | evening
      skipExamDays: true,
      split: ['Push', 'Pull', 'Gambe'],
      sessions: [],        // [{id, date, start, end, workout, done}]
    },
    diet: {
      profile: { sex: 'M', age: 23, height: 175, weight: 70, activity: 1.55, goal: 'maintain' },
      targets: { kcal: 2400, protein: 130, carbs: 300, fat: 75 },
      customFoods: [],     // [{id, name, brand, kcal, p, c, f, portions}]
      recent: [],          // snapshot alimenti usati di recente
      log: {},             // { 'YYYY-MM-DD': [{id, meal, grams, food:{...}}] }
    },
  };
}

function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
function merge(def, obj) {
  if (!isObj(obj)) return def;
  const out = { ...def };
  for (const k of Object.keys(obj)) out[k] = isObj(def[k]) && isObj(obj[k]) && k !== 'log' ? merge(def[k], obj[k]) : obj[k];
  return out;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? merge(defaults(), JSON.parse(raw)) : defaults();
  } catch (e) {
    console.warn('Dati non leggibili, uso i default', e);
    return defaults();
  }
}

let state = load();

export const get = () => state;

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((f) => f(state));
}

/** Modifica lo stato e salva: update(s => s.exams.push(...)) */
export function update(fn) { fn(state); save(); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function exportJSON() { return JSON.stringify(state, null, 2); }

export function importJSON(text) {
  const data = JSON.parse(text);
  if (!isObj(data) || !('lessons' in data || 'diet' in data)) throw new Error('File non valido');
  state = merge(defaults(), data);
  save();
}

export function resetAll() { state = defaults(); save(); }

// Chiede al browser di non cancellare i dati in caso di poco spazio.
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
