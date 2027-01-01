import { NextRequest, NextResponse } from 'next/server';
import { promisify } from 'util';
import { gzip } from 'zlib';
import { APP_LIST, collapseVariants, variantsOf } from '@/lib/appCatalogue';
import { departmentOf } from '@/lib/departments';
import { alsoCalled, appQuery, buildVocabulary, correctQuery, hasText, isTapKind, normaliseSizes } from '@/lib/search';
import { facetsOf, narrow, readNarrowing } from '@/lib/productFilters';
import { searchRank } from '@/lib/searchRank';
import type { Product } from '@/types';

const APP_VOCABULARY = buildVocabulary(APP_LIST);
const BRAND_WORDS = new Set(APP_LIST.flatMap((p) => normaliseSizes(p.brand).split(' ')).filter((w) => w.length > 2));
const APP_TEXT = new Map(
  APP_LIST.map((p) => [
    p.id,
    [p.name, p.brand, p.category, p.subCategory || '', p.description, p.specs['Model No.'] || '', alsoCalled(p.subCategory || '')]
      .map(normaliseSizes)
      .join('\n'),
  ])
);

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

/** Every size of every match: words in any order, sizes and local words understood, typos corrected. */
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
  if (!query) return { list: filtered, correctedQuery: null };

  const matching = (q: string) => filtered.filter((p) => hasText(APP_TEXT.get(p.id) || '', q));
  const matchingAllWords = (q: string) => {
    const ws = q.split(/\s+/);
    return filtered.filter((p) => ws.every((w) => hasText(APP_TEXT.get(p.id) || '', w)));
  };
  let correctedQuery: string | null = null;
  // "franke sink" means every sink of that brand, not only the "Franke Sink Tray"
  let found = query.split(' ').some((w) => BRAND_WORDS.has(w)) ? matchingAllWords(query) : matching(query);
  if (!found.length) found = matchingAllWords(query); // "cement ultratech"
  if (!found.length) found = matching(normaliseSizes(f.typed)); // "tap adaptor": a local word that is really in the name
  if (!found.length) {
    const short = query.replace(/\b(bags?|price|rate|buy|online|best)\b/g, ' ').replace(/\s+/g, ' ').trim(); // "cement bag"
    if (short && short !== query) {
      found = matchingAllWords(short);
      if (found.length) correctedQuery = short;
    }
  }
  if (!found.length) {
    const fixed = correctQuery(query, APP_VOCABULARY); // "cemnt"
    if (fixed) {
      found = matchingAllWords(fixed);
      if (found.length) correctedQuery = fixed;
    }
  }
  // What it is first: cement bags before "Cement Base Tile Adhesive". Sorting keeps the order of equal ones.
  const searched = correctedQuery || query;
  const words = searched.split(/\s+/).filter(Boolean);
  const isTap = /\b(nal|nalka|taps?)\b/.test(f.typed); // taps are called "Bib Cock", hand showers "Faucet"
  const tapRank = (name: string, kind: string) =>
    /\b(bib|pillar|sink) cock\b/i.test(name) ? 30 : /\bcock\b/i.test(name) ? 20 : isTapKind(kind) ? 15 : 0;
  const rank = (p: Product) => {
    const inName = normaliseSizes(p.name).split(/[^a-z0-9./]+/).flatMap((w) => [w, ...w.split('/')]);
    const hasAll = words.every((w) => inName.includes(w) || inName.includes(`${w}s`)); // sizes too
    // Our own brands are all in one category: their own sub-category says what they are ("Primary Steel")
    const kind = p.isPrivateLabel ? p.subCategory : departmentOf(p.id)?.sub || p.subCategory;
    // "franke sink" is a sink: the brand does not say what it is
    const brandWords = p.brand.toLowerCase().split(/\s+/);
    const what = words.filter((w) => !brandWords.includes(w)).join(' ');
    // "geyser" is a water heater before it is a "Geyser Connection Pipe"
    const nicknames = alsoCalled(p.subCategory || '').split(' ');
    const isCalled = !!what && what.split(' ').every((w) => nicknames.includes(w));
    return (
      searchRank(what || searched, p.name, kind) + (hasAll ? 1 : 0) + (isTap ? tapRank(p.name, kind) : isCalled ? 10 : 0)
    );
  };
  found = found
    .map((p) => ({ p, rank: rank(p) }))
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.p);
  return { list: found, correctedQuery };
}

/** The products of the website and of every app version. `catalog` (sent by the app) makes no difference. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '', 10) || 1);
  const limit = Math.max(1, parseInt(searchParams.get('limit') || '', 10) || 36);
  const group = searchParams.get('group');
  if (group) {
    const products = variantsOf(group);
    return NextResponse.json({ products, total: products.length, totalPages: 1, page: 1, limit: products.length });
  }

  // The cart asks for today's prices of what is in it
  const ids = searchParams.get('ids');
  if (ids) {
    const wanted = new Set(ids.split(',').slice(0, 60));
    return NextResponse.json({ products: APP_LIST.filter((p) => wanted.has(p.id)) });
  }

  const filters: Filters = {
    category: searchParams.get('category') || 'all',
    sub: searchParams.get('sub') || '',
    brand: searchParams.get('brand') || 'all',
    sla: searchParams.get('sla') || 'all',
    pvtOnly: searchParams.get('pvt') === 'true',
    typed: (searchParams.get('q') || '').trim().toLowerCase(),
  };

  const { list, correctedQuery } = findApp(filters);
  const narrowing = readNarrowing(searchParams);
  const filtered = collapseVariants(narrow(list, narrowing)); // one card per product

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * limit;
  const paginated = filtered.slice(start, start + limit);

  const body = JSON.stringify({
    products: paginated,
    total,
    totalPages,
    page: safePage,
    limit,
    correctedQuery,
    ...(searchParams.get('facets') === '1' && { facets: facetsOf(list, narrowing) }),
  });
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=60, s-maxage=3600',
    Vary: 'Accept-Encoding',
  };
  // The hosting does not compress this answer, and the full list is over 2 MB: too slow on a weak connection
  if (body.length > 1400 && /\bgzip\b/.test(request.headers.get('accept-encoding') || '')) {
    return new NextResponse(new Uint8Array(await promisify(gzip)(body)), { headers: { ...headers, 'Content-Encoding': 'gzip' } });
  }
  return new NextResponse(body, { headers });
}
