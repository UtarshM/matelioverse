import { NextResponse } from 'next/server';
import { DEPARTMENT_LIST } from '@/lib/departments';

const TOTAL = DEPARTMENT_LIST.reduce((sum, d) => sum + d.count, 0); // sizes of one product count once

/** Shopping categories with sub-categories, for the website and the app. */
export async function GET() {
  return NextResponse.json(
    { categories: DEPARTMENT_LIST, total: TOTAL },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
  );
}
