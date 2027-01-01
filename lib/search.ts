import type { Product } from '@/types';

const words = (s: string) => s.toLowerCase().match(/[a-z0-9.]+/g) || [];

/** True when a and b differ by at most `max` single-letter edits (a swap of two letters counts as one). */
export function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length] <= max;
}

/**
 * Replaces misspelled words with the closest word used in the catalogue.
 * Returns null when nothing needs correcting or no close word exists.
 */
export function correctQuery(query: string, vocabulary: Map<string, number>): string | null {
  let changed = false;
  const fixed = (query.toLowerCase().match(/[a-z0-9./]+/g) || []).map((w) => {
    // short words and sizes ("12mm") are too easy to "correct" into something else
    if (vocabulary.has(w) || w.length < 4 || /\d/.test(w)) return w;
    const max = w.length >= 8 ? 2 : 1;
    let best = '';
    let bestScore = -1;
    vocabulary.forEach((count, v) => {
      if (v.length < 4 || v[0] !== w[0] || !within(w, v, max)) return;
      const score = (within(w, v, 1) ? 1e6 : 0) + count;
      if (score > bestScore) { best = v; bestScore = score; }
    });
    if (!best) return w;
    changed = true;
    return best;
  });
  return changed ? fixed.join(' ') : null;
}

export function buildVocabulary(products: Product[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of products) {
    new Set(words(`${p.name} ${p.brand} ${p.category}`)).forEach((w) => {
      if (!/\d/.test(w)) m.set(w, (m.get(w) || 0) + 1);
    });
  }
  return m;
}

/** Local words people type for things the catalogue lists under an English name. */
const LOCAL_WORDS: Record<string, string> = {
  sariya: 'tmt rebar', saria: 'tmt rebar', sariyo: 'tmt rebar',
  nal: 'faucet', nalka: 'faucet', tap: 'faucet', taps: 'faucet',
  commode: 'toilet', commod: 'toilet', kamod: 'toilet', sandas: 'toilet', washbasin: 'wash basin', besin: 'basin',
  tala: 'lock', taala: 'lock', talu: 'lock',
  kabja: 'hinge', kabza: 'hinge',
  taar: 'wire', rang: 'paint',
  hathoda: 'hammer', hathodi: 'hammer', pana: 'spanner', pakkad: 'plier',
  phawda: 'pavda', fawda: 'pavda', pavdo: 'pavda',
  tasla: 'ghamela', tagaru: 'ghamela', balti: 'bucket',
  keel: 'nail', khili: 'nail', pech: 'screw', rassi: 'rope',
  // common typing slips that are too short to correct by themselves
  pant: 'paint', pants: 'paint', hinj: 'hinge', hinjes: 'hinge', tils: 'tiles', wshbasin: 'wash basin',
  // Hindi
  'नल': 'faucet', 'सीमेंट': 'cement', 'सीमेन्ट': 'cement', 'सरिया': 'tmt rebar', 'पेंट': 'paint', 'रंग': 'paint', 'टाइल': 'tile', 'टाइल्स': 'tile',
  'पाइप': 'pipe', 'तार': 'wire', 'ताला': 'lock', 'कब्जा': 'hinge', 'सिंक': 'sink', 'टॉयलेट': 'toilet', 'कमोड': 'toilet', 'पंखा': 'fan',
  'कील': 'nail', 'पेंच': 'screw', 'रस्सी': 'rope', 'बाल्टी': 'bucket', 'हथौड़ा': 'hammer', 'गीजर': 'geyser', 'गीज़र': 'geyser', 'प्लाईवुड': 'plywood', 'रेती': 'sand', 'रेत': 'sand',
  // Gujarati
  'નળ': 'faucet', 'સિમેન્ટ': 'cement', 'સળિયા': 'tmt rebar', 'સળિયો': 'tmt rebar', 'રંગ': 'paint', 'પેઇન્ટ': 'paint', 'કલર': 'paint', 'ટાઇલ': 'tile', 'ટાઇલ્સ': 'tile', 'ટાઈલ્સ': 'tile',
  'પાઇપ': 'pipe', 'પાઈપ': 'pipe', 'વાયર': 'wire', 'તાળું': 'lock', 'મિજાગરા': 'hinge', 'સિંક': 'sink', 'ટોઇલેટ': 'toilet', 'કમોડ': 'toilet', 'પંખો': 'fan',
  'ખીલી': 'nail', 'સ્ક્રૂ': 'screw', 'દોરડું': 'rope', 'ડોલ': 'bucket', 'હથોડી': 'hammer', 'ગીઝર': 'geyser', 'પ્લાયવુડ': 'plywood', 'રેતી': 'sand',
};

/** Two words that mean one product. */
const LOCAL_PHRASES: [RegExp, string][] = [[/\bflush(?:ing)? tanks?\b/g, 'cistern']];

/** Taps are called cocks, mixers and spouts: these kinds are found with "tap" and "faucet" too. */
const TAPS = new Set(['Basin Taps & Mixers', 'Bib & Angle Cocks', 'Wall Mixers & Bath Spouts', 'Kitchen Faucets']);
export const isTapKind = (sub: string) => TAPS.has(sub);

/** Everyday names for kinds of products whose names use another word. */
const ALSO_CALLED: Record<string, string> = {
  'Water Heaters': 'geyser gyser geezer gizer',
  Chimneys: 'chimni',
  'Gas Cooktops': 'gas stove chulha burner',
  'Built-in Hobs': 'gas stove cooktop',
  'Induction Cooktops': 'induction stove chulha',
  'Room Heaters': 'blower',
  Toilets: 'commode wc',
};
export const alsoCalled = (sub: string) => [isTapKind(sub) ? 'faucet' : '', ALSO_CALLED[sub] || ''].join(' ').trim();

const FRACTIONS: Record<string, string> = { '\u00bc': '1/4', '\u00bd': '1/2', '\u00be': '3/4' };

/** One way of writing sizes for search: 1", 1 inch and 1inch are the same, so are 18 mm and 18mm, 2 x 4 and 2x4. */
export function normaliseSizes(s: string): string {
  return s
    .toLowerCase()
    .replace(/(\d?)([\u00bc\u00bd\u00be])/g, (_, d, f) => (d ? `${d} ` : '') + FRACTIONS[f])
    .replace(/(\d)\s*(?:["\u201d]|inch(?:es)?\b)/g, '$1inch ')
    .replace(/(\d)\s*x\s*(?=\d)/g, '$1x')
    .replace(/(\d)\s+(mm|cm|kg|gm|g|ml|ltr|meter|sqmm|sq mm|amp|watt|w)\b/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What the app searches for, from what was typed. */
export const appQuery = (typed: string) =>
  LOCAL_PHRASES.reduce((q, [from, to]) => q.replace(from, to), normaliseSizes(typed)).split(' ').map((w) => (Object.hasOwn(LOCAL_WORDS, w) ? LOCAL_WORDS[w] : w)).join(' ');

/** Text search where a number must be the whole number: "1inch" is not in "11inch", "6mm" is not in "16mm". */
export function hasText(hay: string, q: string): boolean {
  for (let i = hay.indexOf(q); i >= 0; i = hay.indexOf(q, i + 1)) {
    if (!/^\d/.test(q) || !/[\d./]/.test(hay[i - 1] || '')) return true;
  }
  return false;
}
