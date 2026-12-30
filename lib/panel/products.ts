import type { Product } from '@/types';
import { APP_LIST } from '@/lib/appCatalogue';
import { DEPARTMENT_LIST, departmentOf } from '@/lib/departments';
import { appQuery, hasText, normaliseSizes } from '@/lib/search';

/** The panels list exactly what the app and website sell: every size is its own line, because each is stocked and priced by itself. */
export const PANEL_PRODUCTS: Product[] = APP_LIST;
export const PRODUCT_BY_ID = new Map(PANEL_PRODUCTS.map((p) => [p.id, p]));

/** Categories as customers see them, with the number of lines in each. */
export const PANEL_CATEGORIES = DEPARTMENT_LIST.map((d) => ({
  slug: d.slug,
  name: d.name,
  count: PANEL_PRODUCTS.filter((p) => departmentOf(p.id)?.dept === d.slug).length,
}));
const CATEGORY_NAME = new Map(PANEL_CATEGORIES.map((c) => [c.slug, c.name]));

export const categoryOf = (p: Product) => {
  const slug = departmentOf(p.id)?.dept || '';
  return { slug, name: CATEGORY_NAME.get(slug) || p.category };
};

const TEXT = new Map(PANEL_PRODUCTS.map((p) => [p.id, normaliseSizes(`${p.name} ${p.brand} ${p.unit} ${categoryOf(p).name} ${p.subCategory || ''} ${p.specs?.['Model No.'] || ''} ${p.id}`)]));

/** Every word must match, in any order. Words are used as typed first, then as the shop understands them ("nal" is a faucet). */
export function searchPanel(list: Product[], typed: string): Product[] {
  const find = (q: string) => {
    const words = q.split(' ').filter(Boolean);
    return list.filter((p) => words.every((w) => hasText(TEXT.get(p.id) || '', w)));
  };
  const found = find(normaliseSizes(typed));
  return found.length ? found : find(appQuery(typed));
}
