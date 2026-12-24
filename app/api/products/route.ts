import { NextRequest, NextResponse } from 'next/server';
import { PRODUCTS } from '@/data/products';
import { APP_LIST, collapseVariants, variantsOf } from '@/lib/appCatalogue';
import { departmentOf } from '@/lib/departments';
import { appQuery, buildVocabulary, correctQuery, hasText, normaliseSizes } from '@/lib/search';
import type { Product } from '@/types';

const APP_VOCABULARY = buildVocabulary(APP_LIST);
const APP_TEXT = new Map(
  APP_LIST.map((p) => [p.id, [p.name, p.brand, p.category, p.subCategory || '', p.description].map(normaliseSizes).join('\n')])
);
// Our own brands are already in the app catalogue
const SITE_WITHOUT_OWN_BRANDS = PRODUCTS.filter((p) => !p.isPrivateLabel);

interface Filters {
  category: string;
  sub: string;
  brand: string;
  sla: string;
  pvtOnly: boolean;
  typed: string;
}

function commonFilters(list: Product[], { sla, pvtOnly }: Filters) {
  return list.filter((p) => (sla === 'all' || p.slaType === sla) && (!pvtOnly || p.isPrivateLabel));
}

/** The website's older catalogue. */
function findSite(list: Product[], f: Filters): Product[] {
  const normBrand = f.brand.toLowerCase();
  return commonFilters(list, f).filter((p) => {
    if (f.category !== 'all' && p.categorySlug !== f.category) return false;
    const productBrand = p.brand.toLowerCase();
    if (f.brand !== 'all' && !productBrand.includes(normBrand) && !normBrand.includes(productBrand)) return false;
    return !f.typed || [p.name, p.brand, p.category, p.subCategory || '', p.description].some((s) => s.toLowerCase().includes(f.typed));
  });
}

/** The app catalogue: one card per product, words in any order, sizes and local words understood, typos corrected. */
function findApp(f: Filters): { list: Product[]; correctedQuery: string | null } {
  const { category, sub, brand } = f;
  const filtered = commonFilters(APP_LIST, f).filter((p) => {
    if (category !== 'all') {
      const inCategory = category.startsWith('dept-')
        ? departmentOf(p.id)?.dept === category && (!sub || departmentOf(p.id)?.sub === sub)
        : p.categorySlug === category;
      if (!inCategory) return false;
    }
    return brand === 'all' || p.brand.toLowerCase() === brand.toLowerCase(); // a brand from our own list: "Tuffar" is not "TUF"
  });

  const query = appQuery(f.typed);
  if (!query) return { list: collapseVariants(filtered), correctedQuery: null };

  const matching = (q: string) => filtered.filter((p) => hasText(APP_TEXT.get(p.id) || '', q));
  const matchingAllWords = (q: string) => {
    const ws = q.split(/\s+/);
    return filtered.filter((p) => ws.every((w) => hasText(APP_TEXT.get(p.id) || '', w)));
  };
  let correctedQuery: string | null = null;
  let found = matching(query);
  if (!found.length) found = matchingAllWords(query); // "cement ultratech"
  if (!found.length) {
    const fixed = correctQuery(query, APP_VOCABULARY); // "cemnt"
    if (fixed) {
      found = matchingAllWords(fixed);
      if (found.length) correctedQuery = fixed;
    }
  }
  // "lock": door locks before blockboard. Sorting keeps the order within each group.
  const words = (correctedQuery || query).split(/\s+/).filter(Boolean);
  const wholeWords = (p: Product) => {
    const inName = normaliseSizes(p.name).split(/[^a-z0-9./]+/).flatMap((w) => [w, ...w.split('/')]);
    return words.every((w) => inName.includes(w) || inName.includes(`${w}s`));
  };
  found = [...found.filter(wholeWords), ...found.filter((p) => !wholeWords(p))];
  return { list: collapseVariants(found), correctedQuery };
}

/**
 * ?catalog=app → the mobile app's products
 * ?catalog=all → the website's pages: the app's products first, then the older website catalogue
 * neither      → the older website catalogue only (app versions before 1.1.0 use this)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '36', 10);
  const catalog = searchParams.get('catalog');
  const isApp = catalog === 'app';
  const group = searchParams.get('group');
  if (isApp && group) {
    const products = variantsOf(group);
    return NextResponse.json({ products, total: products.length, totalPages: 1, page: 1, limit: products.length });
  }

  const filters: Filters = {
    category: searchParams.get('category') || 'all',
    sub: searchParams.get('sub') || '',
    brand: searchParams.get('brand') || 'all',
    sla: searchParams.get('sla') || 'all',
    pvtOnly: searchParams.get('pvt') === 'true',
    typed: (searchParams.get('q') || '').trim().toLowerCase(),
  };

  let filtered: Product[];
  let correctedQuery: string | null = null;
  if (isApp) {
    ({ list: filtered, correctedQuery } = findApp(filters));
  } else if (catalog === 'all') {
    // A category belongs to one of the two catalogues: "dept-cement" is the app's, "cement" the older one
    const isDepartment = filters.category.startsWith('dept-');
    const app = filters.category === 'all' || isDepartment ? findApp(filters) : { list: [], correctedQuery: null };
    const site = isDepartment ? [] : findSite(SITE_WITHOUT_OWN_BRANDS, filters);
    // A guess at a typo is only useful when nothing matches what was typed
    const useApp = !app.correctedQuery || !site.length;
    filtered = useApp ? [...app.list, ...site] : site;
    correctedQuery = useApp ? app.correctedQuery : null;
  } else {
    filtered = findSite(PRODUCTS, filters);
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * limit;
  const paginated = filtered.slice(start, start + limit);

  return NextResponse.json(
    {
      products: paginated,
      total,
      totalPages,
      page: safePage,
      limit,
      ...(catalog && { correctedQuery }),
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    }
  );
}
