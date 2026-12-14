// Foto dei progressi: salvate solo sul dispositivo, in IndexedDB (il localStorage è troppo piccolo).
const DB = 'routine-media';
const STORE = 'photos';
let dbp;

function db() {
  dbp ||= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Spazio esaurito'));
  }));
}

/** Tutte le foto, dalla più recente. */
export const allPhotos = () => tx('readonly', (s) => s.getAll()).then((list) => (list || []).sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created)));
export const putPhoto = (p) => tx('readwrite', (s) => s.put(p));
export const deletePhoto = (id) => tx('readwrite', (s) => s.delete(id));
export const clearPhotos = () => tx('readwrite', (s) => s.clear());

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Immagine non leggibile')); };
    img.src = url;
  });
}

function toDataURL(img, max, quality) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

/** Riduce la foto (max 1400 px) e crea una miniatura. L'orientamento della fotocamera è già applicato dal browser. */
export async function prepare(file) {
  const img = await loadImage(file);
  return { data: toDataURL(img, 1400, 0.82), thumb: toDataURL(img, 360, 0.75) };
}
