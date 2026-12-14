import { NextResponse } from 'next/server';
import { HUBS } from '@/data/hubs';

/** Delivery hubs, shared by the website and the Matelio app. */
export async function GET() {
  return NextResponse.json(
    { hubs: HUBS.filter((h) => h.active !== false) },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
  );
}
