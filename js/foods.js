// Database alimenti: una base locale di alimenti comuni (valori medi indicativi per 100 g,
// da tabelle nutrizionali pubbliche) + ricerca su Open Food Facts (gratuito, open data).

// [nome, kcal, proteine, carboidrati, grassi, porzioni opzionali "etichetta:grammi|..."]
const BASE = [
  // Cereali e derivati
  ['Pasta di semola (cruda)', 353, 12.5, 71, 1.5, 'porzione:80|porzione abbondante:100'],
  ['Pasta integrale (cruda)', 340, 13.5, 64, 2.5, 'porzione:80'],
  ['Pasta cotta', 158, 5.8, 31, 0.9],
  ['Riso bianco (crudo)', 355, 6.7, 80, 0.4, 'porzione:80'],
  ['Riso basmati (crudo)', 350, 8, 78, 0.6, 'porzione:80'],
  ['Riso cotto', 130, 2.7, 28, 0.3],
  ['Pane comune', 275, 8.6, 56, 1.2, 'fetta:30|panino:60'],
  ['Pane integrale', 240, 9, 45, 2.5, 'fetta:30'],
  ['Fette biscottate', 410, 11, 75, 6, 'fetta:9'],
  ['Fiocchi d\'avena', 372, 13, 60, 7, 'porzione:40'],
  ['Corn flakes', 360, 7, 84, 0.9, 'tazza:30'],
  ['Muesli', 370, 10, 66, 6, 'porzione:40'],
  ['Gallette di riso', 380, 8, 80, 3, 'galletta:8'],
  ['Cracker', 430, 10, 70, 11, 'pacchetto:25'],
  ['Biscotti frollini', 470, 7, 68, 19, 'biscotto:10'],
  ['Cornetto semplice', 410, 7, 48, 21, 'cornetto:50'],
  ['Piadina', 300, 8, 47, 9, 'piadina:110'],
  ['Pizza margherita', 255, 10.5, 32, 9, 'pizza intera:330'],
  ['Cous cous (crudo)', 360, 12.5, 72, 0.6, 'porzione:80'],
  ['Quinoa (cruda)', 368, 14, 64, 6, 'porzione:80'],
  ['Farina 00', 340, 11, 72, 1],
  ['Patate', 77, 2, 17, 0.1, 'patata media:170'],
  ['Patate dolci', 86, 1.6, 20, 0.1],
  // Carne, pesce, uova
  ['Petto di pollo (crudo)', 105, 23, 0, 1.2, 'porzione:150'],
  ['Fesa di tacchino (cruda)', 107, 24, 0, 1.2, 'porzione:150'],
  ['Manzo magro (crudo)', 130, 21, 0, 5, 'porzione:150'],
  ['Macinato di manzo magro', 150, 21, 0, 7, 'porzione:150'],
  ['Lonza di maiale (cruda)', 145, 21, 0, 6.5, 'porzione:150'],
  ['Prosciutto crudo', 250, 26, 0, 16, 'fetta:15'],
  ['Prosciutto cotto', 200, 19.8, 0.9, 13, 'fetta:20'],
  ['Bresaola', 151, 32, 0, 2.6, 'porzione:50'],
  ['Salmone fresco', 185, 20, 0, 12, 'filetto:150'],
  ['Salmone affumicato', 147, 25, 0, 4.5, 'confezione:100'],
  ['Tonno al naturale (sgocciolato)', 103, 25, 0, 0.3, 'scatoletta:56'],
  ['Tonno sott\'olio (sgocciolato)', 192, 25, 0, 10, 'scatoletta:52'],
  ['Merluzzo', 71, 17, 0, 0.3, 'filetto:150'],
  ['Gamberi', 71, 13.6, 2.9, 0.6],
  ['Uova intere', 128, 12.4, 0, 8.7, 'uovo:60'],
  ['Albume d\'uovo', 43, 10.7, 0.7, 0, 'albume:35'],
  // Latte e derivati
  ['Latte intero', 64, 3.3, 4.9, 3.6, 'tazza:250|bicchiere:200'],
  ['Latte parzialmente scremato', 46, 3.5, 5, 1.5, 'tazza:250|bicchiere:200'],
  ['Latte scremato', 34, 3.4, 5, 0.1, 'tazza:250'],
  ['Yogurt greco 0%', 57, 10, 4, 0, 'vasetto:150|vasetto grande:170'],
  ['Yogurt greco intero', 97, 9, 3.5, 5, 'vasetto:150'],
  ['Yogurt bianco intero', 66, 3.8, 4.3, 3.9, 'vasetto:125'],
  ['Mozzarella', 253, 18.7, 0.7, 19.5, 'mozzarella:125'],
  ['Mozzarella light', 165, 20, 1, 9, 'mozzarella:125'],
  ['Parmigiano Reggiano', 392, 33.5, 0, 28.1, 'cucchiaio:10'],
  ['Ricotta vaccina', 146, 8.8, 3.5, 10.9, 'porzione:100'],
  ['Fiocchi di latte', 98, 12, 3, 4.3, 'vasetto:150'],
  ['Formaggio spalmabile', 250, 6, 4, 23, 'porzione:30'],
  ['Burro', 758, 0.8, 1.1, 83.4, 'noce:10'],
  ['Proteine whey (polvere)', 380, 78, 7, 5, 'misurino:30'],
  // Legumi
  ['Ceci secchi', 334, 20.5, 47, 6, 'porzione:50'],
  ['Ceci cotti / in scatola', 120, 7, 16, 2.4, 'porzione:150'],
  ['Lenticchie secche', 330, 24, 51, 2, 'porzione:50'],
  ['Lenticchie cotte', 116, 9, 20, 0.4, 'porzione:150'],
  ['Fagioli cotti / in scatola', 100, 7, 15, 0.5, 'porzione:150'],
  ['Piselli', 75, 5.5, 12, 0.4, 'porzione:150'],
  ['Tofu', 120, 13, 2, 7, 'porzione:100'],
  // Verdure
  ['Zucchine', 15, 1.3, 1.4, 0.1, 'porzione:200'],
  ['Pomodori', 19, 1, 3, 0.2, 'pomodoro:120'],
  ['Insalata / lattuga', 15, 1.4, 2, 0.3, 'porzione:80'],
  ['Spinaci', 23, 2.9, 3.6, 0.4, 'porzione:200'],
  ['Broccoli', 34, 2.8, 5, 0.4, 'porzione:200'],
  ['Carote', 41, 0.9, 9.6, 0.2, 'carota:80'],
  ['Peperoni', 26, 1, 6, 0.3, 'peperone:160'],
  ['Melanzane', 24, 1, 5.9, 0.2, 'porzione:200'],
  ['Cipolla', 40, 1.1, 9, 0.1],
  ['Funghi champignon', 22, 3.1, 3.3, 0.3, 'porzione:150'],
  ['Fagiolini', 31, 1.8, 7, 0.2, 'porzione:200'],
  ['Cavolfiore', 25, 1.9, 5, 0.3, 'porzione:200'],
  ['Passata di pomodoro', 36, 1.3, 7, 0.2, 'porzione:100'],
  ['Mais in scatola', 86, 3, 17, 1.2, 'scatoletta:140'],
  // Frutta
  ['Mela', 52, 0.3, 14, 0.2, 'mela media:180'],
  ['Banana', 89, 1.1, 23, 0.3, 'banana media:120'],
  ['Arancia', 47, 0.9, 12, 0.1, 'arancia media:200'],
  ['Pera', 57, 0.4, 15, 0.1, 'pera media:170'],
  ['Fragole', 32, 0.7, 7.7, 0.3, 'porzione:150'],
  ['Kiwi', 61, 1.1, 15, 0.5, 'kiwi:75'],
  ['Uva', 69, 0.7, 18, 0.2, 'grappolo:150'],
  ['Ananas', 50, 0.5, 13, 0.1, 'fetta:100'],
  ['Mirtilli', 57, 0.7, 14, 0.3, 'porzione:100'],
  ['Pesca', 39, 0.9, 10, 0.3, 'pesca media:150'],
  ['Avocado', 160, 2, 8.5, 14.7, 'mezzo avocado:80'],
  // Frutta secca, condimenti, dolci
  ['Olio extravergine d\'oliva', 884, 0, 0, 100, 'cucchiaino:5|cucchiaio:10'],
  ['Mandorle', 579, 21, 22, 50, 'manciata:30'],
  ['Noci', 654, 15, 14, 65, 'manciata:30'],
  ['Nocciole', 628, 15, 17, 61, 'manciata:30'],
  ['Arachidi', 567, 26, 16, 49, 'manciata:30'],
  ['Burro di arachidi', 588, 25, 20, 50, 'cucchiaio:15'],
  ['Cioccolato fondente 70%', 598, 7.8, 46, 43, 'quadratino:10'],
  ['Crema spalmabile nocciole e cacao', 539, 6.3, 57.5, 30.9, 'cucchiaino:15'],
  ['Miele', 304, 0.3, 82, 0, 'cucchiaino:8'],
  ['Zucchero', 392, 0, 100, 0, 'cucchiaino:5'],
  ['Marmellata', 250, 0.4, 62, 0, 'cucchiaino:15'],
  ['Maionese', 680, 1, 1, 75, 'cucchiaio:15'],
  ['Ketchup', 100, 1.2, 24, 0.1, 'cucchiaio:15'],
  // Bevande
  ['Succo d\'arancia', 45, 0.7, 10.4, 0.2, 'bicchiere:200'],
  ['Cola', 42, 0, 10.6, 0, 'lattina:330'],
  ['Birra', 43, 0.5, 3.6, 0, 'bottiglia piccola:330|media:400'],
  ['Vino rosso', 85, 0.1, 2.6, 0, 'bicchiere:125'],
];

const parsePortions = (s) => (s ? s.split('|').map((x) => { const [label, g] = x.split(':'); return { label, g: Number(g) }; }) : []);

export const BASE_FOODS = BASE.map(([name, kcal, p, c, f, por], i) => ({
  id: 'b' + i, source: 'base', name, kcal, p, c, f, portions: parsePortions(por),
}));

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function searchLocal(query, extra = []) {
  const q = norm(query.trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  return [...extra, ...BASE_FOODS]
    .map((f) => {
      const n = norm(f.name + ' ' + (f.brand || ''));
      if (!words.every((w) => n.includes(w))) return null;
      return { f, score: n.startsWith(words[0]) ? 0 : 1 };
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.f)
    .slice(0, 12);
}

// ---- Open Food Facts ----
const FIELDS = 'code,product_name,product_name_it,brands,nutriments,serving_quantity,quantity';
const cache = new Map();

function fromOFF(p) {
  const n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n['energy-kj_100g'] != null) kcal = n['energy-kj_100g'] / 4.184;
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  if (kcal == null) return null;
  const brand = (Array.isArray(p.brands) ? p.brands : String(p.brands || '').split(','))
    .map((b) => String(b).replace(/^[a-z]{2}:/, '').trim())
    .filter(Boolean)[0] || '';
  const name = (p.product_name_it || p.product_name || '').trim();
  if (!name) return null;
  const portions = [];
  const sq = Number(p.serving_quantity);
  if (sq > 0 && sq < 2000) portions.push({ label: 'porzione', g: Math.round(sq * 10) / 10 });
  return {
    id: 'off:' + p.code, source: 'off', code: p.code, name: name.charAt(0).toUpperCase() + name.slice(1), brand,
    kcal: Math.round(kcal), p: +(n.proteins_100g ?? 0), c: +(n.carbohydrates_100g ?? 0), f: +(n.fat_100g ?? 0), portions,
  };
}

/** Ricerca prodotti su Open Food Facts (richiede connessione). */
export async function searchOFF(query, signal) {
  const q = query.trim();
  if (q.length < 3) return [];
  if (cache.has(q)) return cache.get(q);
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=it,en&page_size=25&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Open Food Facts non disponibile (' + res.status + ')');
  const data = await res.json();
  const seen = new Set();
  const out = (data.hits || []).map(fromOFF).filter((x) => {
    if (!x) return false;
    const k = norm(x.name + '|' + x.brand + '|' + x.kcal);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  cache.set(q, out);
  return out;
}

/** Cerca un prodotto tramite codice a barre (EAN). */
export async function lookupBarcode(code) {
  const clean = String(code).replace(/\D/g, '');
  if (clean.length < 8) throw new Error('Codice a barre non valido');
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`);
  if (!res.ok) throw new Error('Prodotto non trovato');
  const data = await res.json();
  if (data.status !== 1 || !data.product) throw new Error('Prodotto non trovato');
  const f = fromOFF({ ...data.product, code: clean });
  if (!f) throw new Error('Il prodotto non ha valori nutrizionali');
  return f;
}

/** Valori per una certa quantità in grammi. */
export function nutrientsFor(food, grams) {
  const k = (Number(grams) || 0) / 100;
  return { kcal: food.kcal * k, p: food.p * k, c: food.c * k, f: food.f * k };
}

export const MEALS = [
  ['breakfast', 'Colazione'],
  ['lunch', 'Pranzo'],
  ['dinner', 'Cena'],
  ['snack', 'Spuntini'],
];
