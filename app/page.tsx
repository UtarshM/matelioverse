'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CATEGORIES } from '@/data/categories';
import { CURATED_PRODUCTS } from '@/data/curatedProducts';
import { HUBS } from '@/data/hubs';
import ProductCard from '@/components/Commerce/ProductCard';
import PromoBannerSlider from '@/components/Commerce/PromoBannerSlider';
import ShopCategories from '@/components/Commerce/ShopCategories';
import CreditLineBanner from '@/components/B2B/CreditLineBanner';
import { useLocation } from '@/context/LocationContext';

export default function HomePage() {
  const { currentHub, pincode, setPincode, openLocationModal } = useLocation();
  const [inputPincode, setInputPincode] = useState(pincode);
  const [pincodeMessage, setPincodeMessage] = useState<string | null>(null);
  const [selectedStage, setSelectedStage] = useState<'all' | 'urgent' | 'foundation' | 'masonry' | 'finishing'>('all');
  const [activeCityHub, setActiveCityHub] = useState<string>('ahmedabad');

  const handleCheckPincode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = inputPincode.trim();
    if (cleanPin.length === 6) {
      setPincode(cleanPin);
      setPincodeMessage(`⚡ 90-Minute Express Delivery is Active for Pincode ${cleanPin}!`);
    } else {
      setPincodeMessage('Please enter a valid 6-digit postal code.');
    }
  };

  // Filter products by SLA type & project stage
  const instantProducts = CURATED_PRODUCTS.filter((p) => p.slaType === 'instant');
  const heavyMaterials = CURATED_PRODUCTS.filter((p) => p.slaType === 'scheduled');

  const filteredInstantProducts = instantProducts.filter((p) => {
    if (selectedStage === 'all' || selectedStage === 'urgent') return true;
    if (selectedStage === 'foundation') return p.categorySlug.includes('cement') || p.categorySlug.includes('steel');
    if (selectedStage === 'masonry') return p.categorySlug.includes('aac') || p.categorySlug.includes('adhesive');
    if (selectedStage === 'finishing') return p.categorySlug.includes('tile') || p.categorySlug.includes('sanitary') || p.categorySlug.includes('plumbing');
    return true;
  });

  return (
    <div>
      {/* ==========================================================================
           QUICK-COMMERCE EXPRESS DELIVERY STRIP & PINCODE CHECKER
           ========================================================================== */}
      <section style={{ background: '#081D17', color: '#FFFFFF', padding: '14px 0', borderBottom: '1px solid #1C5A4A' }}>
        <div className="site-container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            {/* Left: Value Proposition */}
            <div className="hero-value-row" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ background: 'rgba(249, 121, 56, 0.2)', color: 'var(--primary-orange)', padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>⚡</span> 90-Minute Delivery
              </div>
              <div style={{ fontSize: 13.5, color: '#E2E8F0', fontWeight: 600 }}>
                Hardware store to your doorstep across Gujarat · No minimum order
              </div>
            </div>

            {/* Center: Live Pincode Quick Eligibility Checker */}
            <form
              onSubmit={handleCheckPincode}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: 12,
                padding: '4px 6px 4px 12px',
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                maxWidth: 360,
                width: '100%',
              }}
            >
              <span style={{ fontSize: 14 }}>📍</span>
              <input
                type="text"
                value={inputPincode}
                onChange={(e) => setInputPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter Site Pincode (e.g. 382421)"
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 700,
                  outline: 'none',
                  minWidth: 0,
                }}
              />
              <button
                type="submit"
                style={{
                  background: 'var(--primary-orange)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '7px 14px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Check Speed ⚡
              </button>
            </form>

            {/* Right: Quick Perks */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: '#94A3B8' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ color: 'var(--primary-orange)' }}>✓</span> Live GPS Tracking</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ color: 'var(--primary-orange)' }}>✓</span> Pay on Delivery / UPI</span>
            </div>
          </div>
          {pincodeMessage && (
            <div style={{ fontSize: 12, color: '#A7F3D0', fontWeight: 700, marginTop: 8, textAlign: 'center' }}>
              {pincodeMessage}
            </div>
          )}
        </div>
      </section>

      {/* ==========================================================================
           "WHERE WE DELIVER" SERVICEABLE HUBS & LIVE SLA STRIP
           ========================================================================== */}
      <section style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', padding: '20px 0' }}>
        <div className="site-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--primary-orange)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Active Service Coverage
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 900, color: '#0F172A', margin: '2px 0 0 0' }}>
                Where We Deliver in Gujarat
              </h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#475569' }}>
              <span>Current Hub: <strong>{currentHub.name} ({pincode})</strong></span>
              <button
                type="button"
                onClick={openLocationModal}
                style={{ color: 'var(--primary-green)', fontWeight: 800, background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Change Hub
              </button>
            </div>
          </div>

          {/* Hub SLA Badges */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            {HUBS.map((hub) => {
              const isCurrent = hub.id === currentHub.id;
              return (
                <div
                  key={hub.id}
                  style={{
                    background: isCurrent ? '#ECFDF5' : '#FFFFFF',
                    border: `1.5px solid ${isCurrent ? '#10B981' : '#E2E8F0'}`,
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: isCurrent ? '#064E3B' : '#0F172A' }}>
                      {hub.name}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                      {hub.supportedPincodes.length}+ Pincodes Covered
                    </div>
                  </div>
                  <span
                    style={{
                      background: isCurrent ? 'var(--primary-orange)' : '#F1F5F9',
                      color: isCurrent ? '#FFFFFF' : '#475569',
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: 10,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ⚡ {hub.instantSla}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==========================================================================
           PROMOTIONAL OFFER BANNER SLIDER
           ========================================================================== */}
      <PromoBannerSlider />

      <ShopCategories />

      {/* ==========================================================================
           11,800+ BUILDING MATERIALS DIRECTORY BY CATEGORY (MADOVERBUILDINGS SYNC)
           ========================================================================== */}
      <section style={{ padding: '36px 0 20px 0', background: '#FFFFFF', borderBottom: '1px solid #E2E8F0' }}>
        <div className="site-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--secondary-mint)', color: 'var(--secondary-green)', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                📦 Verified Materials Directory
              </div>
              <h2 className="section-title-h2" style={{ fontSize: 26, margin: '2px 0 4px 0' }}>
                Explore 11,800+ Construction Materials by Category
              </h2>
              <p style={{ fontSize: 13.5, color: '#64748B', margin: 0 }}>
                Direct factory sourcing, computerized test sheets, and wholesale contractor slab pricing across 16 core trades
              </p>
            </div>
            <Link
              href="/categories"
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: 'var(--primary-green)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span>View Full 11,822 Materials Catalog →</span>
            </Link>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
              gap: 14,
            }}
          >
            {[
              { slug: 'laminates', name: 'Laminates & Veneers', count: '4,171', image: 'https://cdn.madoverbuildings.com/category/Laminates.webp' },
              { slug: 'tools-equipment-and-safety', name: 'Tools, Power & Safety', count: '1,734', image: 'https://cdn.madoverbuildings.com/category/Tools_Equipment_and_Safety.webp' },
              { slug: 'plumbing', name: 'Plumbing & Drainage', count: '1,163', image: 'https://cdn.madoverbuildings.com/category/Plumbing.webp' },
              { slug: 'electrical', name: 'Electrical & Wiring', count: '1,030', image: 'https://cdn.madoverbuildings.com/category/Electrical.webp' },
              { slug: 'lighting', name: 'Architectural Lighting', count: '923', image: 'https://cdn.madoverbuildings.com/category/Lighting.webp' },
              { slug: 'hardware-and-fittings', name: 'Hardware & Fittings', count: '696', image: 'https://cdn.madoverbuildings.com/category/Hardware_and_Fittings.webp' },
              { slug: 'paints-putty-and-coatings', name: 'Paints, Putty & Primers', count: '563', image: 'https://cdn.madoverbuildings.com/category/Paints_Putty_and_Coatings.webp' },
              { slug: 'tiles', name: 'Tiles & Quartz Surfaces', count: '437', image: 'https://cdn.madoverbuildings.com/category/Tiles.webp' },
              { slug: 'kitchen', name: 'Kitchen Sinks & Modular', count: '362', image: 'https://cdn.madoverbuildings.com/category/Kitchen.webp' },
              { slug: 'fans', name: 'Fans & Air Handling', count: '248', image: 'https://cdn.madoverbuildings.com/category/Fans.webp' },
              { slug: 'bathroom', name: 'Bath & Sanitaryware', count: '161', image: 'https://cdn.madoverbuildings.com/category/Bathroom.webp' },
              { slug: 'building-materials', name: 'Core Building Materials', count: '135', image: 'https://cdn.madoverbuildings.com/category/Building_Materials.webp' },
              { slug: 'plywood-and-boards', name: 'Plywood & Blockboards', count: '112', image: 'https://cdn.madoverbuildings.com/category/Plywood_and_Boards.webp' },
              { slug: 'tmt-bars', name: 'TMT Reinforcement Steel', count: '45+', image: '/images/products/tuffar-tmt-12mm.webp' },
              { slug: 'cement', name: 'Cement & GGBS Binders', count: '25+', image: '/images/products/cemxtra-opc-53.webp' },
              { slug: 'false-ceiling-and-drywall', name: 'Drywall & False Ceiling', count: '14', image: 'https://cdn.madoverbuildings.com/category/False_Ceiling_and_Drywall.webp' },
            ].map((cat) => (
              <Link
                key={cat.slug}
                href={`/categories?category=${cat.slug}#${cat.slug}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 14,
                  overflow: 'hidden',
                  textDecoration: 'none',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                }}
                className="category-card-hover"
              >
                <div style={{ height: 110, background: '#F8FAFC', position: 'relative', overflow: 'hidden' }}>
                  <img
                    src={cat.image}
                    alt={cat.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    loading="lazy"
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      background: 'rgba(15, 23, 42, 0.82)',
                      color: '#FFFFFF',
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 10,
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    {cat.count} Items
                  </span>
                </div>
                <div style={{ padding: '10px 12px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', lineHeight: 1.3 }}>
                    {cat.name}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary-orange)', marginTop: 4 }}>
                    Explore Materials ›
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>


      {/* ==========================================================================
           BROWSE BY URGENT NEED / PROJECT STAGE
           ========================================================================== */}
      <section style={{ padding: '28px 0 12px 0', background: '#FFFFFF' }}>
        <div className="site-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 900, color: '#0F172A', marginBottom: 4 }}>
                Shop by Urgent Need &amp; Project Stage
              </h2>
              <p style={{ fontSize: 13.5, color: '#64748B', margin: 0 }}>
                Filter materials required for your active construction or repair phase
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
            {[
              { id: 'all', label: 'All Urgent Items', icon: '⚡' },
              { id: 'urgent', label: 'Site Essentials (90 Mins)', icon: '🚨' },
              { id: 'foundation', label: 'Foundation & Steel', icon: '🏗️' },
              { id: 'masonry', label: 'Masonry & AAC Walls', icon: '🧱' },
              { id: 'finishing', label: 'Surfaces, Bath & Tiles', icon: '✨' },
            ].map((tab) => {
              const active = selectedStage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedStage(tab.id as any)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 16px',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 800,
                    border: `1.5px solid ${active ? 'var(--primary-green)' : '#CBD5E1'}`,
                    background: active ? 'var(--primary-green)' : '#F8FAFC',
                    color: active ? '#FFFFFF' : '#334155',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==========================================================================
           QUICK-COMMERCE PRODUCT GRID 1: INSTANT DELIVERY (90 MINS)
           ========================================================================== */}
      <section style={{ padding: '24px 0 40px 0', background: '#F8FAFC' }}>
        <div className="site-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--secondary-mint)', color: 'var(--secondary-green)', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                ⚡ {currentHub.instantSla} · No Minimum Order
              </div>
              <h2 className="section-title-h2" style={{ fontSize: 24, margin: '2px 0 4px 0' }}>
                Instant Site Essentials ({currentHub.instantSla})
              </h2>
              <p style={{ fontSize: 13.5, color: '#64748B' }}>
                Tile adhesives, CPVC pipes, sealants, drill bits, fasteners, and safety gear delivered straight to your job site
              </p>
            </div>
            <Link href="/categories" style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary-green)', textDecoration: 'none' }}>
              View All Quick Items ›
            </Link>
          </div>

          <div className="pc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
            {filteredInstantProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </div>
      </section>

      {/* ==========================================================================
           QUICK-COMMERCE PRODUCT GRID 2: HEAVY MATERIALS (SAME-DAY / SCHEDULED)
           ========================================================================== */}
      <section style={{ padding: '40px 0', background: '#FFFFFF' }}>
        <div className="site-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--primary-orange-light)', color: 'var(--primary-orange-active)', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                🚛 Direct Factory Dispatch
              </div>
              <h2 className="section-title-h2" style={{ fontSize: 24, margin: '2px 0 4px 0' }}>
                Structural &amp; Foundation Materials (Same-Day Freight)
              </h2>
              <p style={{ fontSize: 13.5, color: '#64748B' }}>
                Primary billet Fe550D TMT, OPC 53 cement, AAC panels, and vitrified tiles with computerized test sheets
              </p>
            </div>
            <Link href="/rfq" style={{ fontSize: 13, fontWeight: 800, color: 'var(--primary-orange)', textDecoration: 'none' }}>
              Plan Bulk Consignment →
            </Link>
          </div>

          <div className="pc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
            {heavyMaterials.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </div>
      </section>

      {/* ==========================================================================
           B2B REVOLVING CREDIT LINE BANNER (UP TO ₹25L)
           ========================================================================== */}
      <section style={{ padding: '16px 0 32px 0' }}>
        <div className="site-container">
          <CreditLineBanner />
        </div>
      </section>

      {/* ==========================================================================
           MATELIOVERSE PROPRIETARY PRIVATE LABELS (HIGHLIGHT COLOR #FCEFD2)
           ========================================================================== */}
      <section style={{ padding: '16px 0 48px 0', background: '#F8FAFC' }}>
        <div className="site-container">
          <div
            style={{
              background: '#FCEFD2',
              border: '2px solid #F59E0B',
              borderRadius: 24,
              padding: '36px 32px',
              boxShadow: '0 8px 30px rgba(180, 83, 9, 0.09)',
            }}
            className="pvt-showcase-box"
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
              <div style={{ maxWidth: 680 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#F59E0B', color: '#FFFFFF', padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 10 }}>
                  <span>⭐</span> PROPRIETARY PRIVATE LABELS · 20%–35% DEALER MARGINS
                </div>
                <h2 style={{ fontSize: 28, fontWeight: 900, color: '#78350F', lineHeight: 1.25, marginBottom: 8 }}>
                  Our Own Brands. Engineered for High Margins &amp; Factory Precision.
                </h2>
                <p style={{ fontSize: 14, color: '#92400E', lineHeight: 1.55 }}>
                  Replacing generic low-margin supplies with high-recall, certified own-brands. Backed by computerized mill test certificates, 100% direct-from-plant logistics, and exclusive territory dealership rights.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link
                  href="/categories"
                  style={{
                    background: '#D97706',
                    color: '#FFFFFF',
                    padding: '10px 20px',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 800,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 4px 12px rgba(217, 119, 6, 0.3)',
                  }}
                >
                  <span>⭐</span> Explore Own Brands Catalog
                </Link>
                <Link
                  href="/partner"
                  style={{
                    background: '#FFFFFF',
                    border: '1.5px solid #D97706',
                    color: '#78350F',
                    padding: '10px 20px',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Franchise Territory Dealership →
                </Link>
              </div>
            </div>

            {/* 9 Private Label Brands Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 16,
              }}
              className="pvt-brands-grid"
            >
              {[
                {
                  name: 'TileTrendz',
                  category: 'Vitrified & GVT Tiles',
                  highlight: '28% Margin · Morbi Direct',
                  spec: 'GVT, PGVT, Full Body, High-gloss 600x1200mm slabs with zero curvature tolerance.',
                  slug: 'tiles-surfaces',
                  icon: '✨',
                },
                {
                  name: 'Tuffar®',
                  category: 'Fe550D TMT Steel Rebars',
                  highlight: '20% Margin · BIS 1786',
                  spec: 'Primary billet manufactured Fe550D earthquake-resistant TMT rebars with computerized mill test sheets.',
                  slug: 'tmt-steel',
                  icon: '🔩',
                },
                {
                  name: 'EzyWall',
                  category: 'AAC Wall Panels & Blocks',
                  highlight: '32% Margin · 3x Fast Speed',
                  spec: 'Lightweight reinforced autoclaved aerated concrete wall panels. 0% wall seepage with acoustic barrier.',
                  slug: 'aac-panels',
                  icon: '🧱',
                },
                {
                  name: 'Bondex',
                  category: 'Tile Adhesives & Waterproofing',
                  highlight: '35% Margin · EN 12004 C2TE',
                  spec: 'Polymer-modified high grab tile adhesives, epoxy grouts, and crack-bridging waterproofing coatings.',
                  slug: 'adhesives-chemicals',
                  icon: '🧪',
                },
                {
                  name: 'Sanivo',
                  category: 'Sanitaryware & Bathware',
                  highlight: '30% Margin · Nano Glaze',
                  spec: 'Rimless wall-hung commodes, vanity basins, and certified CP brass bath fittings with 10-year warranty.',
                  slug: 'sanitaryware',
                  icon: '🚿',
                },
                {
                  name: 'HydroLine',
                  category: 'CPVC & UPVC Piping Systems',
                  highlight: '28% Margin · ASTM D2846',
                  spec: 'Lead-free hot & cold water plumbing systems, pressure-rated UPVC conduit & fittings with leak-lock design.',
                  slug: 'plumbing-pipes',
                  icon: '🚰',
                },
                {
                  name: 'CemXtra',
                  category: 'OPC 53 & PPC Plant Cement',
                  highlight: '22% Margin · 53 MPa Tested',
                  spec: 'Direct clinker plant dispatch, high early compressive strength for structural casting and heavy slabs.',
                  slug: 'cement-ggbs',
                  icon: '🏗️',
                },
                {
                  name: 'Strongfab',
                  category: 'Structural Steel & Heavy Beams',
                  highlight: '24% Margin · IS 2062 Tested',
                  spec: 'Fabricated I-beams, MS channels, angles, and tubular hollow sections with computerized cut lengths.',
                  slug: 'structural-steel',
                  icon: '📐',
                },
                {
                  name: 'ReflectoGlass',
                  category: 'Architectural & Facade Glass',
                  highlight: '30% Margin · High U-Value',
                  spec: 'Toughened solar-control low-E safety glass, double glazed insulated acoustic panels for modern facades.',
                  slug: 'architectural-glass',
                  icon: '🏢',
                },
              ].map((b) => (
                <Link
                  key={b.name}
                  href={`/categories?category=${b.slug}&brand=${encodeURIComponent(b.name)}#${b.slug}`}
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #FCD34D',
                    borderRadius: 16,
                    padding: '18px 20px',
                    textDecoration: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 2px 8px rgba(180, 83, 9, 0.05)',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  }}
                  className="pvt-brand-card-item"
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 20 }}>{b.icon}</span>
                        <h3 style={{ fontSize: 17, fontWeight: 900, color: '#0F172A', margin: 0 }}>
                          {b.name}
                        </h3>
                      </div>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          background: '#FEF3C7',
                          color: '#B45309',
                          border: '1px solid #FDE68A',
                          padding: '2px 8px',
                          borderRadius: 6,
                        }}
                      >
                        {b.highlight}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary-orange)', textTransform: 'uppercase', marginBottom: 6 }}>
                      {b.category}
                    </div>
                    <p style={{ fontSize: 12.5, color: '#64748B', lineHeight: 1.45, margin: 0 }}>
                      {b.spec}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingTop: 10, borderTop: '1px dashed #F1F5F9', fontSize: 12, fontWeight: 700, color: '#B45309' }}>
                    <span>Browse Products</span>
                    <span>→</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
           PARTNER CTA BANNER
           ========================================================================== */}
      <section className="section-block" style={{ padding: '16px 0 40px 0' }}>
        <div className="site-container">
          <div style={{ background: 'linear-gradient(135deg, #0E3128 0%, #133028 100%)', borderRadius: 24, padding: '44px 48px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFFFFF' }} className="partner-cta-box">
            <div style={{ maxWidth: 600 }}>
              <span style={{ background: 'rgba(249, 121, 56, 0.2)', color: 'var(--primary-orange)', fontSize: 11.5, fontWeight: 800, padding: '4px 12px', borderRadius: 12, textTransform: 'uppercase' }}>
                Franchise &amp; Dealership Network
              </span>
              <h2 style={{ fontSize: 28, fontWeight: 800, marginTop: 10, marginBottom: 8, lineHeight: 1.25 }}>
                Be Part of the Matelioverse.
              </h2>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }}>
                Join the movement that’s modernizing India’s ₹100,000 Cr+ retail building material market. Whether you’re a dealer, distributor, or franchisee — Matelioverse gives you high margin recall brands.
              </p>
            </div>
            <div>
              <Link href="/partner" className="hero-white-pill-btn" style={{ background: 'var(--primary-orange)', color: '#FFFFFF', fontSize: 14, padding: '14px 36px', boxShadow: '0 4px 16px rgba(249, 121, 56, 0.35)' }}>
                Partner With Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
