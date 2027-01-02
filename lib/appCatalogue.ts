import type { Product } from '@/types';
import { PRODUCTS } from '@/data/products';
import { withFreshPictures } from '@/lib/pictures';
import data from '@/data/appCatalogue.json';
import brandData from '@/data/brandCatalogue.json';

/** Everything we sell except our own brands (those are in data/products.ts). brandCatalogue.json has the kitchen and bathroom brands. */
export const APP_PRODUCTS: Product[] = ([...data, ...brandData] as unknown as Product[]).map(withFreshPictures);

/** Our private-label products stay in the app, in their own category. Price, id and page are the website's. */
export const OWN_BRANDS: Product[] = PRODUCTS.filter((p) => p.isPrivateLabel).map((p) => ({
  ...p,
  category: 'Matelio Own Brands',
  categorySlug: 'own-brands',
}));

/** Everything the app lists. */
export const APP_LIST: Product[] = [...APP_PRODUCTS, ...OWN_BRANDS];

const GROUPS = new Map<string, Product[]>();
for (const p of APP_PRODUCTS) if (p.variantGroup) GROUPS.set(p.variantGroup, [...(GROUPS.get(p.variantGroup) || []), p]);

export const variantsOf = (group: string) => GROUPS.get(group) || [];

/** One card per product: the first matching size in stock (or the first, if none is) stands for the others. */
export function collapseVariants(list: Product[]) {
  const cards = new Map<string, Product>();
  for (const p of list) {
    const key = p.variantGroup ? `group:${p.variantGroup}` : p.id;
    const shown = cards.get(key);
    if (!shown || (!shown.inStock && p.inStock)) cards.set(key, p); // replacing keeps the card's place in the list
  }
  return Array.from(cards.values()).map((p) => (p.variantGroup ? { ...p, variantCount: variantsOf(p.variantGroup).length } : p));
}
