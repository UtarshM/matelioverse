import { NextResponse } from 'next/server';
import { PRODUCTS } from '@/data/products';
import { DEPARTMENT_LIST } from '@/lib/departments';

/** Category list built from the live catalogue, with counts, a cover image and top sub-categories. */
function buildCategories() {
  const map = new Map<
    string,
    { slug: string; name: string; count: number; image: string; subs: Map<string, { name: string; count: number; image: string }> }
  >();
  for (const p of PRODUCTS) {
    const slug = p.categorySlug || 'other';
    let c = map.get(slug);
    if (!c) {
      c = { slug, name: p.category || slug, count: 0, image: p.image, subs: new Map() };
      map.set(slug, c);
    }
    c.count++;
    const subName = (p as any).subCategory as string | undefined;
    // "General" / "Other" aren't useful as tiles, so they're left out
    if (subName && !/^(general|other|others|misc)$/i.test(subName.trim())) {
      const s = c.subs.get(subName) || { name: subName, count: 0, image: p.image };
      s.count++;
      c.subs.set(subName, s);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      count: c.count,
      image: c.image,
      subcategories: Array.from(c.subs.values())
        .filter((s) => s.count >= 2)
        .sort((a, b) => b.count - a.count)
        .slice(0, 12),
    }));
}

const CATEGORIES = buildCategories();
const DEPARTMENTS_TOTAL = DEPARTMENT_LIST.reduce((sum, d) => sum + d.count, 0); // sizes of one product count once

/** ?view=departments → merged shopping categories with sub-categories (used by the app). */
export async function GET(request: Request) {
  const departments = new URL(request.url).searchParams.get('view') === 'departments';
  return NextResponse.json(
    { categories: departments ? DEPARTMENT_LIST : CATEGORIES, total: departments ? DEPARTMENTS_TOTAL : PRODUCTS.length },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
  );
}
