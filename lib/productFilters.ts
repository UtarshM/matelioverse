import type { Product } from '@/types';
import { APP_LIST } from '@/lib/appCatalogue';

/** What a shopper can narrow a list by, next to category, brand and delivery. Several values of one kind mean "any of these". */
export const FACETS = ['size', 'colour', 'finish', 'material'] as const;
export type Facet = (typeof FACETS)[number];
export type Sort = 'relevance' | 'price_asc' | 'price_desc' | 'discount';

type Rules = [label: string, pattern: RegExp][];

// The makers name hundreds of shades ("Jet Black RAL 9005"): shoppers look for the plain colour
const COLOURS: Rules = [
  ['White', /white|bianco|bright w/],
  ['Black', /black|onyx/],
  ['Grey', /gr[ae]y|anthracite|gun ?metal|charcoal/],
  ['Beige & Cream', /beige|cream|crema|ivory|oatmeal|silk\b/],
  ['Brown', /brown|coffee|mocha|terracotta|walnut|teak|wenge|oak\b|beech/],
  ['Blue', /blue|aqua/],
  ['Green', /green|olive|mint/],
  ['Red', /\bred\b(?! gold)|burgundy/],
  ['Yellow', /yellow/],
  ['Chrome', /chrome(?! black)/],
  ['Rose Gold', /rose ?gold|red gold/],
  ['Gold', /(?<!rose ?|red )gold/],
  ['Brass & Copper', /brass|copper|bronze/],
  ['Silver & Steel', /silver|steel|nickel|zinc(?! white)/],
  ['Multicolour', /multicolou?r/],
];
const FINISHES: Rules = [
  ['Glossy', /gloss/],
  ['Matt', /\bmatte?\b|- mt$/],
  ['Satin', /satin|sheen/],
  ['Polished', /polished/],
  ['Brushed', /brushed|hairline/],
  ['Rustic', /rustic/],
  ['Carving', /carving/],
  ['Anti-skid', /anti.?skid/],
  ['Anti-scratch', /anti.?scratch/],
];
/** The first that fits: "Plastic with steel nail" is plastic. */
const MATERIALS: Rules = [
  ['Stainless Steel', /stainless|\bss\b/],
  ['CPVC', /cpvc/],
  ['UPVC', /upvc/],
  ['PVC', /pvc/],
  ['Plastic', /plastic|\babs\b|ptmt|nylon|\bpp\b|hdpe|polycarbonate/],
  ['Fragranite', /fragranite/],
  ['Tectonite', /tectonite/],
  ['Quartz & Granite', /quartz|granite/],
  ['Brass', /brass/],
  ['Aluminium', /alumin/],
  ['Steel & Iron', /steel|iron/],
  ['Wood', /wood/],
];
const matches = (rules: Rules, text: string) => rules.filter(([, rx]) => rx.test(text)).map(([label]) => label);

/** "8x4 Feet" and "8 x 4 feet" are the same size. */
const sizeKey = (s: string) => s.toLowerCase().replace(/×/g, 'x').replace(/\bltrs?\b/g, 'l').replace(/\b(gm|gms|grams?)\b/g, 'g').replace(/\s+/g, '');
const sizeOf = (p: Product) => p.specs.Size || (/^\d/.test(p.unit) ? p.unit : '');

const SIZE_LABELS = new Map<string, string>(); // as first written in the catalogue
const VALUES = new Map<string, Record<Facet, string[]>>();
for (const p of APP_LIST) {
  const size = sizeOf(p).trim();
  const key = sizeKey(size);
  if (size && !SIZE_LABELS.has(key)) SIZE_LABELS.set(key, size);
  const look = `${p.specs.Colour || ''} | ${p.specs.Finish || ''}`.toLowerCase();
  VALUES.set(p.id, {
    size: size ? [SIZE_LABELS.get(key)!] : [],
    colour: matches(COLOURS, look),
    finish: matches(FINISHES, look),
    material: matches(MATERIALS, (p.specs.Material || '').toLowerCase()).slice(0, 1),
  });
}

export interface Narrowing {
  min: number;
  max: number;
  /** At least this much off, in percent */
  off: number;
  inStock: boolean;
  chosen: Record<Facet, string[]>;
  sort: Sort;
}

const amount = (v: string | null) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : 0;
};

export function readNarrowing(params: URLSearchParams): Narrowing {
  let min = amount(params.get('min'));
  let max = amount(params.get('max')) || Infinity;
  if (min > max) [min, max] = [max, min]; // typed the wrong way round
  const sort = params.get('sort');
  const chosen = Object.fromEntries(FACETS.map((f) => [f, params.getAll(f).filter(Boolean).slice(0, 40)])) as Record<Facet, string[]>;
  return {
    min,
    max,
    off: amount(params.get('off')),
    inStock: params.get('stock') === 'true',
    chosen,
    sort: sort === 'price_asc' || sort === 'price_desc' || sort === 'discount' ? sort : 'relevance',
  };
}

const fits = (p: Product, n: Narrowing, except?: Facet) =>
  p.sellingPrice >= n.min &&
  p.sellingPrice <= n.max &&
  p.discountPercent >= n.off &&
  (!n.inStock || p.inStock) &&
  FACETS.every((f) => f === except || !n.chosen[f].length || VALUES.get(p.id)![f].some((v) => n.chosen[f].includes(v)));

/** The products that fit, in the order asked for. Sizes of one product are still separate here. */
export function narrow(list: Product[], n: Narrowing) {
  const found = list.filter((p) => fits(p, n));
  if (n.sort === 'relevance') return found;
  const by: Record<Exclude<Sort, 'relevance'>, (a: Product, b: Product) => number> = {
    price_asc: (a, b) => a.sellingPrice - b.sellingPrice,
    price_desc: (a, b) => b.sellingPrice - a.sellingPrice,
    discount: (a, b) => b.discountPercent - a.discountPercent,
  };
  const compare = by[n.sort];
  return found.sort((a, b) => Number(b.inStock) - Number(a.inStock) || compare(a, b));
}

export interface Option {
  value: string;
  count: number;
}

/** What can be chosen in this list, with the number of product cards. A kind's own choice does not limit its options. */
export function facetsOf(list: Product[], n: Narrowing) {
  const count = (products: Product[], valuesOf: (p: Product) => string[], most: number, keep: string[] = []): Option[] => {
    const cards = new Map<string, Set<string>>();
    for (const p of products) {
      for (const v of valuesOf(p)) {
        if (!cards.has(v)) cards.set(v, new Set());
        cards.get(v)!.add(p.variantGroup || p.id);
      }
    }
    const all = Array.from(cards, ([value, ids]) => ({ value, count: ids.size })).sort((a, b) => b.count - a.count);
    return all.filter((o, i) => i < most || keep.includes(o.value));
  };
  const facets = Object.fromEntries(
    FACETS.map((f) => [f, count(list.filter((p) => fits(p, n, f)), (p) => VALUES.get(p.id)![f], 24, n.chosen[f])])
  ) as Record<Facet, Option[]>;
  return { ...facets, brand: count(list.filter((p) => fits(p, n)), (p) => (p.brand === 'Generic' ? [] : [p.brand]), 24) };
}
