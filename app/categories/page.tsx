'use client';

import React, { Suspense, useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Product } from '@/types';
import { PRODUCTS as OWN_BRANDS } from '@/data/products';
import ProductCard from '@/components/Commerce/ProductCard';
import CatalogueFilters, { KINDS, NO_NARROWING, type Facets, type Narrowing } from '@/components/Commerce/CatalogueFilters';
import { useDepartments } from '@/lib/useDepartments';

const PVT_BRANDS = [
  'TileTrendz',
  'Tuffar',
  'EzyWall',
  'Bondex',
  'Sanivo',
  'HydroLine',
  'Hydrolines',
  'CemXtra',
  'Xtra-Cam',
  'Strongfab',
  'ReflectoGlass',
];

/** Categories of the older website, so that saved links still open something useful. */
const OLD_CATEGORIES: Record<string, string> = {
  cement: 'dept-cement', 'cement-ggbs': 'dept-cement', 'building-materials': 'dept-cement', 'false-ceiling-and-drywall': 'dept-cement',
  tiles: 'dept-tiling', 'tiles-surfaces': 'dept-tiling', 'adhesives-chemicals': 'dept-adhesives', 'adhesive-waterproofing': 'dept-waterproofing',
  paints: 'dept-paints', 'paints-putty-and-coatings': 'dept-paints', 'plywood-and-boards': 'dept-plywood', laminates: 'dept-plywood',
  electrical: 'dept-electrical', lighting: 'dept-electrical', fans: 'dept-electrical',
  bathroom: 'dept-bath', sanitaryware: 'dept-bath', 'bath-fittings-sanitary': 'dept-bath', kitchen: 'dept-furniture',
  'hardware-and-fittings': 'dept-tools', 'tools-equipment-and-safety': 'dept-tools', 'safety-equipment': 'dept-safety',
  plumbing: 'dept-plumbing', 'plumbing-pipes': 'dept-plumbing',
  'tmt-bars': 'dept-own-brands', 'tmt-steel': 'dept-own-brands', 'structural-steel': 'dept-own-brands', 'aac-panels': 'dept-own-brands', 'aac-wall-panel': 'dept-own-brands',
};

/** Tells the page when a link changed the address, also while the page is already open. */
function UrlWatcher({ onChange }: { onChange: (params: URLSearchParams) => void }) {
  const params = useSearchParams();
  useEffect(() => {
    onChange(new URLSearchParams(params));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  return null;
}

interface View extends Narrowing {
  category: string;
  sub: string; // only within a category
  brand: string;
  sla: string;
  pvt: boolean;
  q: string;
  page: number;
}
const EVERYTHING: View = { ...NO_NARROWING, category: 'all', sub: '', brand: 'all', sla: 'all', pvt: false, q: '', page: 1 };

/** The same words in the page's address and in the request for products. */
function toParams(v: View) {
  const params = new URLSearchParams();
  const set = (key: string, value: string) => value && value !== 'all' && params.set(key, value);
  set('category', v.category);
  set('sub', v.sub);
  set('brand', v.brand);
  set('sla', v.sla);
  set('pvt', v.pvt ? 'true' : '');
  set('q', v.q.trim());
  set('sort', v.sort);
  set('min', v.min);
  set('max', v.max);
  set('off', v.off);
  set('stock', v.stock ? 'true' : '');
  KINDS.forEach((kind) => v[kind].forEach((value) => params.append(kind, value)));
  set('page', v.page > 1 ? String(v.page) : '');
  return params;
}

export default function CategoriesPage() {
  const [view, setView] = useState<View>(EVERYTHING);
  const [isUrlRead, setIsUrlRead] = useState(false);
  const { category: selectedCategory, sub: selectedSub, brand: selectedBrand, sla: selectedSla, pvt: onlyPrivateLabels, q: searchQuery, page: currentPage } = view;
  /** Another choice starts at page 1 again. */
  const change = (patch: Partial<View>) => setView((v) => ({ ...v, page: 1, ...patch }));
  const setSelectedSub = (sub: string) => change({ sub });
  const setSelectedBrand = (brand: string) => change({ brand });
  const setSelectedSla = (sla: string) => change({ sla });
  const setOnlyPrivateLabels = (pvt: boolean) => change({ pvt });
  const setSearchQuery = (q: string) => change({ q });
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
  const departments = useDepartments();
  const allCount = departments.reduce((sum, d) => sum + d.count, 0);

  const handleSelectCategory = (slug: string) => {
    // Another category has other sizes, colours and materials
    change({ category: slug, sub: '', brand: 'all', size: [], colour: [], finish: [], material: [] });
  };

  /** Shows what the link asks for. Anything the link does not mention goes back to "all". */
  const showFromUrl = (params: URLSearchParams) => {
    const brand = params.get('brand') || 'all';
    // Older links name the category after the "#"
    const target = params.get('category') || window.location.hash.replace(/^#/, '').trim();
    const ownBrand = PVT_BRANDS.find((b) => b.toLowerCase() === target.toLowerCase());
    const isOldLink = !target.startsWith('dept-');
    // Old links put our own brands in other categories: there the brand alone finds them
    setView({
      category: (isOldLink ? brand === 'all' && !ownBrand && OLD_CATEGORIES[target] : target) || 'all',
      sub: isOldLink ? '' : params.get('sub') || '',
      brand: ownBrand || brand,
      q: params.get('q') || params.get('search') || '',
      sla: params.get('sla') || 'all',
      pvt: params.get('pvt') === 'true',
      sort: params.get('sort') || '',
      min: params.get('min') || '',
      max: params.get('max') || '',
      off: params.get('off') || '',
      stock: params.get('stock') === 'true',
      size: params.getAll('size'),
      colour: params.getAll('colour'),
      finish: params.getAll('finish'),
      material: params.getAll('material'),
      page: Math.max(1, parseInt(params.get('page') || '', 10) || 1),
    });
    setIsUrlRead(true);
  };

  // The address follows the choices, so that Back from a product and a shared link show the same list.
  // The browser's own function: through Next, each typed letter would come back as a new link
  useEffect(() => {
    if (!isUrlRead) return;
    const query = toParams(view).toString();
    History.prototype.replaceState.call(window.history, window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, [view, isUrlRead]);

  const [facets, setFacets] = useState<Facets>({});
  const [foundBrands, setFoundBrands] = useState<string[]>([]);
  const activeBrands = useMemo(() => {
    if (searchQuery.trim() && foundBrands.length) return foundBrands; // the brands of what was searched for
    if (selectedCategory !== 'all') return departments.find((d) => d.slug === selectedCategory)?.brands || [];
    // The biggest brands of every category
    return Array.from(new Set([0, 1].flatMap((i) => departments.flatMap((d) => d.brands[i] || [])))).slice(0, 20);
  }, [selectedCategory, departments, searchQuery, foundBrands]);

  const categoryName = departments.find((d) => d.slug === selectedCategory)?.name;
  const isBrowsingAll = selectedCategory === 'all' && selectedBrand === 'all' && !searchQuery.trim();
  const resultsRef = useRef<HTMLDivElement>(null);
  const goToPage = (page: number) => {
    setView((v) => ({ ...v, page }));
    resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const subcategories = departments.find((d) => d.slug === selectedCategory)?.subcategories || [];

  const PAGE_SIZE = 36;
  const [products, setProducts] = useState<Product[]>(OWN_BRANDS);
  const [totalProducts, setTotalProducts] = useState<number>(OWN_BRANDS.length);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!isUrlRead) return; // not the whole catalogue first
    let isCancelled = false;
    const fetchCatalog = async () => {
      setIsLoading(true);
      try {
        const params = toParams(view);
        params.set('limit', PAGE_SIZE.toString());
        params.set('facets', '1');

        const res = await fetch(`/api/products?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to fetch materials');
        const data = await res.json();
        if (!isCancelled) {
          setProducts(data.products || []);
          setTotalProducts(data.total || 0);
          setTotalPages(data.totalPages || 1);
          setCorrectedQuery(data.correctedQuery || null);
          setFacets(data.facets || {});
          if (view.brand === 'all') setFoundBrands((data.facets?.brand || []).map((o: { value: string }) => o.value));
        }
      } catch (err) {
        console.error('Catalog fetch error:', err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    fetchCatalog();
    return () => {
      isCancelled = true;
    };
  }, [view, isUrlRead]);

  return (
    <div style={{ background: '#F8FAFC', minHeight: '80vh', padding: '24px 0 60px 0' }}>
      <Suspense fallback={null}>
        <UrlWatcher onChange={showFromUrl} />
      </Suspense>
      <div className="site-container">
        {/* Breadcrumb Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#64748B', marginBottom: 12 }}>
          <Link href="/" style={{ textDecoration: 'none', color: '#64748B' }}>Home</Link>
          <span>›</span>
          <span style={{ color: '#0F172A', fontWeight: 700 }}>Catalog &amp; Categories</span>
        </div>

        <div style={{ marginBottom: isBrowsingAll ? 24 : 14 }}>
          <h1 style={{ fontSize: 'clamp(22px, 5vw, 30px)', lineHeight: 1.25, fontWeight: 900, color: '#0F172A', marginBottom: 6, overflowWrap: 'anywhere' }}>
            {searchQuery.trim() ? `Results for “${searchQuery.trim()}”` : categoryName || (selectedBrand !== 'all' ? selectedBrand : 'Building Materials Catalog')}
          </h1>
          {isBrowsingAll && <p style={{ fontSize: 14, color: '#64748B' }}>
            Verified proprietary brands &amp; essential construction supplies across {departments.length > 0 && `${departments.length} `}core categories with direct-from-plant wholesale pricing
          </p>}
        </div>

        {/* Matelio Private Label Brands Highlight Banner (#FCEFD2) */}
        {isBrowsingAll && <div
          style={{
            background: '#FCEFD2',
            border: '1.5px solid #F59E0B',
            borderRadius: 16,
            padding: '16px 20px',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            boxShadow: '0 2px 10px rgba(180, 83, 9, 0.08)',
          }}
        >
          <div style={{ maxWidth: 700 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 11, background: '#F59E0B', color: '#FFFFFF', padding: '2px 8px', borderRadius: 6, fontWeight: 800 }}>
                ⭐ PROPRIETARY PRIVATE LABELS
              </span>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#92400E' }}>
                Higher Margins (20–35%) · Direct Plant Supply
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: '#78350F', margin: 0, lineHeight: 1.4 }}>
              Boost retail profitability with Matelioverse certified own-brands: <strong>TileTrendz, Tuffar Steel, EzyWall Panels, Bondex, Sanivo, HydroLine, CemXtra, Strongfab, ReflectoGlass</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyPrivateLabels(!onlyPrivateLabels)}
            style={{
              padding: '8px 18px',
              borderRadius: 20,
              fontSize: 12.5,
              fontWeight: 800,
              border: '1.5px solid #D97706',
              background: onlyPrivateLabels ? '#D97706' : '#FFFFFF',
              color: onlyPrivateLabels ? '#FFFFFF' : '#92400E',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 2px 6px rgba(180, 83, 9, 0.15)',
            }}
          >
            <span>{onlyPrivateLabels ? '✓ Showing Own Brands' : '⭐ View Own Brands Only'}</span>
          </button>
        </div>}

        {/* Filter Controls Bar */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 16,
            padding: '16px 20px',
            marginBottom: 28,
            boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {/* Top Row: Search & Quick Toggles */}
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ flex: 1, minWidth: 'min(260px, 100%)' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products by brand (e.g. UltraTech, Fevicol, Hettich, Ozone)..."
                style={{
                  width: '100%',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: 10,
                  padding: '9px 14px',
                  fontSize: 13.5,
                  outline: 'none',
                }}
              />
            </div>

            {/* SLA Toggles */}
            <div className="cat-sla-row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setSelectedSla('all')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  border: `1.5px solid ${selectedSla === 'all' ? 'var(--primary-orange)' : '#CBD5E1'}`,
                  background: selectedSla === 'all' ? 'var(--primary-orange-light)' : '#FFFFFF',
                  color: selectedSla === 'all' ? 'var(--primary-orange-active)' : '#475569',
                  cursor: 'pointer',
                }}
              >
                All Delivery SLAs
              </button>

              <button
                type="button"
                onClick={() => setSelectedSla('instant')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  border: `1.5px solid ${selectedSla === 'instant' ? 'var(--primary-orange)' : '#CBD5E1'}`,
                  background: selectedSla === 'instant' ? 'var(--secondary-mint)' : '#FFFFFF',
                  color: selectedSla === 'instant' ? 'var(--secondary-green)' : '#475569',
                  cursor: 'pointer',
                }}
              >
                ⚡ Matelio Fast (90 Mins)
              </button>

              <button
                type="button"
                onClick={() => setSelectedSla('scheduled')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  border: `1.5px solid ${selectedSla === 'scheduled' ? 'var(--primary-orange)' : '#CBD5E1'}`,
                  background: selectedSla === 'scheduled' ? 'var(--primary-orange-tint)' : '#FFFFFF',
                  color: selectedSla === 'scheduled' ? 'var(--primary-orange-active)' : '#475569',
                  cursor: 'pointer',
                }}
              >
                🚚 Heavy Freight
              </button>
            </div>

            {/* Private Label Toggle */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlyPrivateLabels}
                onChange={(e) => setOnlyPrivateLabels(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--primary-orange)' }}
              />
              <span>Matelio Brands Only</span>
            </label>
          </div>

          {/* Category Pills Scroller */}
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            <button
              type="button"
              onClick={() => handleSelectCategory('all')}
              style={{
                padding: '6px 14px',
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                border: 'none',
                background: selectedCategory === 'all' ? 'var(--secondary-green)' : '#F1F5F9',
                color: selectedCategory === 'all' ? '#FFFFFF' : '#475569',
                cursor: 'pointer',
              }}
            >
              All Categories ({allCount.toLocaleString('en-IN')})
            </button>

            {departments.map((d) => {
              const isSelected = selectedCategory === d.slug;
              return (
                <button
                  key={d.slug}
                  id={d.slug}
                  type="button"
                  onClick={() => handleSelectCategory(d.slug)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 20,
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    border: 'none',
                    background: isSelected ? 'var(--primary-orange)' : 'var(--secondary-mint)',
                    color: isSelected ? '#FFFFFF' : 'var(--secondary-green)',
                    cursor: 'pointer',
                  }}
                >
                  {d.name} ({d.count})
                </button>
              );
            })}
          </div>

          {/* Sub-categories of the chosen category */}
          {subcategories.length > 1 && (
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
              {[{ name: '', count: 0 }, ...subcategories].map((s) => {
                const isSelected = selectedSub === s.name;
                return (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedSub(s.name)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 14,
                      fontSize: 12,
                      fontWeight: isSelected ? 700 : 500,
                      whiteSpace: 'nowrap',
                      border: `1px solid ${isSelected ? 'var(--primary-orange)' : '#CBD5E1'}`,
                      background: isSelected ? 'var(--primary-orange-light)' : '#FFFFFF',
                      color: isSelected ? 'var(--primary-orange-active)' : '#475569',
                      cursor: 'pointer',
                    }}
                  >
                    {s.name ? `${s.name} (${s.count})` : 'All types'}
                  </button>
                );
              })}
            </div>
          )}

          {/* Associated Brands Filter Chips */}
          {activeBrands.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', paddingTop: 10, borderTop: '1px dashed #E2E8F0' }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B', whiteSpace: 'nowrap' }}>
                🏷️ Brands:
              </span>
              <button
                type="button"
                onClick={() => setSelectedBrand('all')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 14,
                  fontSize: 11.5,
                  fontWeight: selectedBrand === 'all' ? 700 : 500,
                  whiteSpace: 'nowrap',
                  border: selectedBrand === 'all' ? '1.5px solid var(--primary-green)' : '1px solid #CBD5E1',
                  background: selectedBrand === 'all' ? 'var(--secondary-mint)' : '#FFFFFF',
                  color: selectedBrand === 'all' ? 'var(--secondary-green)' : '#475569',
                  cursor: 'pointer',
                }}
              >
                All Brands
              </button>
              {activeBrands.map((brand) => {
                const isBrandSelected = selectedBrand === brand;
                const isPvt = PVT_BRANDS.some(
                  (b) => b.toLowerCase() === brand.toLowerCase() || brand.toLowerCase().includes(b.toLowerCase())
                );
                return (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setSelectedBrand(isBrandSelected ? 'all' : brand)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 14,
                      fontSize: 11.5,
                      fontWeight: isBrandSelected || isPvt ? 700 : 500,
                      whiteSpace: 'nowrap',
                      border: isBrandSelected
                        ? '1.5px solid var(--primary-orange)'
                        : isPvt
                        ? '1px solid #F59E0B'
                        : '1px solid #CBD5E1',
                      background: isBrandSelected
                        ? 'var(--primary-orange-light)'
                        : isPvt
                        ? '#FCEFD2'
                        : '#FFFFFF',
                      color: isBrandSelected
                        ? 'var(--primary-orange-active)'
                        : isPvt
                        ? '#92400E'
                        : '#475569',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                  >
                    {isPvt && <span style={{ marginRight: 3 }}>⭐</span>}
                    {brand}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <CatalogueFilters value={view} facets={isBrowsingAll ? { ...facets, size: [] } : facets /* wires and tiles share no sizes */} total={totalProducts} isLoading={isLoading} onChange={change} />

        {/* Results Counter */}
        <div ref={resultsRef} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 8, scrollMarginTop: 190 }}>
          <div style={{ fontSize: 14, color: '#64748B' }}>
            Showing <strong>{totalProducts > 0 ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, totalProducts)}</strong> of <strong>{totalProducts.toLocaleString()}</strong> verified materials
            {selectedCategory !== 'all' && (
              <span> in <em>{selectedSub || departments.find((c) => c.slug === selectedCategory)?.name}</em></span>
            )}
            {selectedBrand !== 'all' && (
              <span> by <strong>{selectedBrand}</strong></span>
            )}
            {correctedQuery && (
              <span> for “{correctedQuery}”</span>
            )}
          </div>
          <Link
            href="/rfq"
            style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary-orange)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <span>Large order? Get a quote →</span>
          </Link>
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 16, padding: '48px 24px', textAlign: 'center' }}>
            <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #E2E8F0', borderTopColor: 'var(--primary-green)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <p style={{ marginTop: 12, fontSize: 14, fontWeight: 700, color: '#64748B' }}>Loading verified materials...</p>
          </div>
        ) : products.length === 0 ? (
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 16, padding: '48px 24px', textAlign: 'center' }}>
            <span style={{ fontSize: 40, display: 'block', marginBottom: 10 }}>🔍</span>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', marginBottom: 6 }}>No matching materials found</h3>
            <p style={{ fontSize: 13.5, color: '#64748B', maxWidth: 360, margin: '0 auto 16px auto' }}>
              Try fewer filters or a shorter word, or submit an RFQ to get custom factory sourcing.
            </p>
            <button
              type="button"
              onClick={() => {
                setView(EVERYTHING);
              }}
              style={{
                background: 'var(--primary-green)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                padding: '8px 20px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="categories-product-grid pc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
            {products.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 42, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  goToPage(Math.max(1, currentPage - 1));
                }}
                disabled={currentPage === 1}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  border: '1.5px solid #E2E8F0',
                  background: currentPage === 1 ? '#F1F5F9' : '#FFFFFF',
                  color: currentPage === 1 ? '#94A3B8' : '#0F172A',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                ← Prev
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = currentPage;
                if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                if (pageNum < 1 || pageNum > totalPages) return null;
                const isActive = pageNum === currentPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => {
                      goToPage(pageNum);
                    }}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      border: isActive ? '2px solid var(--primary-green)' : '1.5px solid #E2E8F0',
                      background: isActive ? 'var(--primary-green)' : '#FFFFFF',
                      color: isActive ? '#FFFFFF' : '#334155',
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  goToPage(Math.min(totalPages, currentPage + 1));
                }}
                disabled={currentPage === totalPages}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  border: '1.5px solid #E2E8F0',
                  background: currentPage === totalPages ? '#F1F5F9' : '#FFFFFF',
                  color: currentPage === totalPages ? '#94A3B8' : '#0F172A',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                Next →
              </button>
              <span style={{ fontSize: 13, color: '#64748B', marginLeft: 10 }}>
                Page {currentPage} of {totalPages}
              </span>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
}
