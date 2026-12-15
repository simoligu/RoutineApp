// Foto dei progressi, con confronto prima/dopo. Le foto non lasciano mai il telefono.
import { h, uid, todayISO, fmtDate, daysBetween, round } from '../util.js';
import { icon, openSheet, field, row, input, select, textarea, toast, confirmSheet, emptyState } from '../ui.js';
import { allPhotos, putPhoto, deletePhoto, prepare } from '../photos.js';
import { get } from '../store.js';
import { recordWeight } from './weight.js';

const ui = { compare: false, picked: [] };
const POSES = [['front', 'Fronte'], ['side', 'Lato'], ['back', 'Retro'], ['other', 'Altro']];
const poseName = (p) => (POSES.find((x) => x[0] === p) || POSES[3])[1];

export function render(rerender) {
  const wrap = h('div', { class: 'progress-view' }, h('p', { class: 'muted small pad' }, 'Carico le foto…'));
  allPhotos().then((photos) => {
    if (!wrap.isConnected && !document.body.contains(wrap)) return;
    wrap.replaceChildren(...content(photos, rerender));
  }).catch(() => wrap.replaceChildren(h('p', { class: 'muted' }, 'Non riesco ad aprire l\'archivio delle foto su questo browser.')));
  return wrap;
}

function content(photos, rerender) {
  const head = h('div', { class: 'btn-row' },
    h('button', { class: 'btn primary', type: 'button', onclick: () => addPhoto(rerender) }, icon('plus', 'ic small'), 'Aggiungi foto'),
    photos.length >= 2 ? h('button', { class: 'btn' + (ui.compare ? ' on' : ''), type: 'button', onclick: () => { ui.compare = !ui.compare; ui.picked = []; rerender(); } }, ui.compare ? 'Annulla confronto' : 'Confronta') : null);
  if (!photos.length) {
    return [head, emptyState('Nessuna foto. Scatta una foto allo stesso specchio, con la stessa luce, ogni 2–4 settimane: è il modo migliore per vedere i progressi. Le foto restano solo su questo telefono.')];
  }
  const groups = {};
  photos.forEach((p) => { (groups[p.date] ||= []).push(p); });
  return [
    head,
    ui.compare ? h('p', { class: 'hint-box' }, `Scegli due foto da confrontare (${ui.picked.length}/2).`) : null,
    ...Object.keys(groups).sort().reverse().map((d) => h('section', { class: 'photo-day' },
      h('h4', {}, fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' }), groups[d][0].weight ? ` · ${groups[d][0].weight} kg` : ''),
      h('div', { class: 'photo-grid' }, groups[d].map((p) => h('button', {
        type: 'button', class: 'photo-thumb' + (ui.picked.includes(p.id) ? ' picked' : ''), 'aria-label': `Foto ${poseName(p.pose)} del ${fmtDate(p.date)}`,
        onclick: () => {
          if (!ui.compare) return viewPhoto(p, rerender);
          ui.picked = ui.picked.includes(p.id) ? ui.picked.filter((x) => x !== p.id) : [...ui.picked, p.id].slice(-2);
          if (ui.picked.length === 2) { const [a, b] = ui.picked.map((id) => photos.find((x) => x.id === id)); comparePhotos(a, b); ui.compare = false; ui.picked = []; }
          rerender();
        },
      }, h('img', { src: p.thumb, alt: '', loading: 'lazy' }), h('span', {}, poseName(p.pose))))))),
    h('p', { class: 'muted small center' }, 'Le foto sono salvate solo su questo dispositivo. Per conservarle anche altrove includile nel backup (Impostazioni).'),
  ];
}

function addPhoto(rerender) {
  const file = h('input', { type: 'file', accept: 'image/*', class: 'input' });
  const preview = h('div', { class: 'photo-preview' });
  const date = input({ type: 'date', value: todayISO() });
  const pose = select(POSES, 'front');
  const weight = input({ type: 'number', inputmode: 'decimal', step: 0.1, min: 30, max: 250, placeholder: 'facoltativo' });
  const note = textarea({ placeholder: 'Note (facoltativo)' });
  let prepared;
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    preview.replaceChildren(h('p', { class: 'muted small' }, 'Preparo la foto…'));
    try {
      prepared = await prepare(f);
      preview.replaceChildren(h('img', { src: prepared.thumb, alt: 'Anteprima' }));
    } catch (e) { prepared = null; preview.replaceChildren(h('p', { class: 'muted small' }, e.message)); }
  };
  openSheet('Nuova foto', h('div', { class: 'form' },
    field('Foto', file, 'Scegli dalla libreria o scatta con la fotocamera'),
    preview,
    row(field('Data', date), field('Posa', pose)),
    field('Peso (kg)', weight),
    field('Note', note)), {
    actions: (close) => [h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      if (!prepared) return toast('Scegli prima una foto');
      try {
        await putPhoto({ id: uid(), created: new Date().toISOString(), date: date.value || todayISO(), pose: pose.value, weight: weight.value ? Number(weight.value) : '', note: note.value.trim(), ...prepared });
        const d = date.value || todayISO();
        if (Number(weight.value) > 0 && !get().body.weights[d]) recordWeight(d, Number(weight.value), { ask: false });
        toast('Foto salvata');
        close();
        rerender();
      } catch { toast('Spazio esaurito sul dispositivo'); }
    } }, 'Salva')],
  });
}

function viewPhoto(p, rerender) {
  openSheet(`${poseName(p.pose)} · ${fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}`, h('div', { class: 'form' },
    h('img', { class: 'photo-full', src: p.data, alt: `Foto ${poseName(p.pose)}` }),
    p.weight ? h('p', {}, h('strong', {}, `${p.weight} kg`)) : null,
    p.note ? h('p', { class: 'muted' }, p.note) : null), {
    wide: true,
    actions: (close) => [h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
      if (await confirmSheet('Eliminare questa foto? Non si può annullare.')) { await deletePhoto(p.id); close(); rerender(); }
    } }, icon('trash', 'ic small'), 'Elimina')],
  });
}

function comparePhotos(a, b) {
  const [first, second] = a.date <= b.date ? [a, b] : [b, a];
  const days = daysBetween(first.date, second.date);
  const diff = first.weight && second.weight ? round(second.weight - first.weight, 1) : null;
  const col = (p) => h('figure', { class: 'cmp-col' }, h('img', { src: p.data, alt: '' }),
    h('figcaption', {}, fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' }), p.weight ? ` · ${p.weight} kg` : ''));
  openSheet('Confronto', h('div', { class: 'form' },
    h('div', { class: 'cmp' }, col(first), col(second)),
    h('p', { class: 'center' }, `${days} giorni di differenza`, diff != null ? ` · ${diff > 0 ? '+' : ''}${diff} kg` : '')), { wide: true });
}
