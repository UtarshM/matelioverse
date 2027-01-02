'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { useLocation } from '@/context/LocationContext';
import { perUnit, unitPlural, rupees } from '@/lib/pricing';

interface Size {
  slug: string;
  label: string;
  price: number;
  inStock: boolean;
}

export default function ProductDetailClient({ product, sizes = [] }: { product: Product; sizes?: Size[] }) {
  const { addToCart, setIsCartOpen } = useCart();
  const { currentHub, pincode, openLocationModal } = useLocation();
  // Brand catalogue items: nothing is promised before the sales team has checked
  const onCall = product.deliverySla === 'Confirmed on call';

  const [qty, setQty] = useState<number>(1);

  // Compute tier price for current qty
  let currentUnitPrice = product.sellingPrice;
  if (product.bulkPricing && product.bulkPricing.length > 0) {
    const sorted = [...product.bulkPricing].sort((a, b) => b.minQty - a.minQty);
    for (const tier of sorted) {
      if (qty >= tier.minQty) {
        currentUnitPrice = tier.pricePerUnit;
        break;
      }
    }
  }

  const handleAddToCart = () => {
    addToCart(product, qty);
    setIsCartOpen(true);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 36, background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 20, padding: 32, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }} className="pdp-layout-grid">
      {/* Left: Image & Trust Highlights */}
      <div>
        <div
          className="pdp-photo"
          style={{
            height: 380,
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            position: 'relative',
          }}
        >
          <img
            src={product.image}
            alt={product.name}
            style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
            onError={(e) => {
              const target = e.currentTarget;
              target.onerror = null;
              target.src = '/images/product-placeholder.svg';
            }}
          />
          {(product.imageIsIllustration || product.imageCredit) && (
            <span style={{ position: 'absolute', bottom: 6, left: 12, right: 12, fontSize: 11, color: '#475569', textAlign: 'center' }}>
              {[product.imageIsIllustration && 'Image for illustration. The actual product may look different.', product.imageCredit]
                .filter(Boolean)
                .join(' ')}
            </span>
          )}

          {product.discountPercent > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 14,
                left: 14,
                background: '#EF4444',
                color: '#FFFFFF',
                fontSize: 12,
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: 8,
              }}
            >
              {product.discountPercent}% OFF
            </span>
          )}

          {product.isPrivateLabel && (
            <span
              style={{
                position: 'absolute',
                bottom: 14, // the top right corner has the logo of the picture
                right: 14,
                background: '#FCEFD2',
                color: '#92400E',
                border: '1px solid #F59E0B',
                fontSize: 11,
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: 8,
                letterSpacing: '0.5px',
                boxShadow: '0 2px 8px rgba(180, 83, 9, 0.15)',
              }}
            >
              ⭐ PROPRIETARY OWN BRAND
            </span>
          )}
        </div>

        {product.samplePhoto && (
          <figure className="pdp-drawing" style={{ margin: '16px 0 0', border: '1px solid #E2E8F0', borderRadius: 16, padding: 16, background: '#FFFFFF' }}>
            <h2 style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', margin: '0 0 10px' }}>Photo of a similar product</h2>
            <img src={product.samplePhoto.image} alt={`Similar to ${product.name}`} loading="lazy" style={{ width: '100%', maxHeight: 280, objectFit: 'contain', display: 'block' }} />
            <figcaption style={{ marginTop: 10, fontSize: 13, lineHeight: 1.45, color: '#475569' }}>
              {product.samplePhoto.note} Please go by the product name and details when you order.
            </figcaption>
          </figure>
        )}

        {product.drawing && (
          <div className="pdp-drawing" style={{ marginTop: 16, border: '1px solid #E2E8F0', borderRadius: 16, padding: 16 }}>
            <h2 style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', margin: '0 0 10px' }}>Dimensions</h2>
            <a href={product.drawing} target="_blank" rel="noopener noreferrer" aria-label="Open the dimension drawing full size">
              <img src={product.drawing} alt={`Dimensions of ${product.name}`} loading="lazy" style={{ width: '100%', maxHeight: 420, objectFit: 'contain', display: 'block' }} />
              <span style={{ display: 'block', marginTop: 8, fontSize: 12.5, fontWeight: 700, color: 'var(--orange-text)' }}>Open full size</span>
            </a>
          </div>
        )}

        {/* Papers are sent by the team on request */}
        {product.isPrivateLabel && (
          <a
            href={`https://wa.me/919824939888?text=${encodeURIComponent(`Hello Matelioverse, please send me the data sheet and test certificate for ${product.name}.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'block', marginTop: 16, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', borderRadius: 10, padding: '10px 14px', fontSize: 12.5, fontWeight: 700, textAlign: 'center', textDecoration: 'none' }}
          >
            📑 Ask for the data sheet or test certificate on WhatsApp
          </a>
        )}
      </div>

      {/* Right: Pricing, Slabs, Unit, Steppers, Specs */}
      <div>
        {/* Brand & Category */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--orange-text)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {product.brand}
          </span>
          <span style={{ color: '#CBD5E1' }}>•</span>
          <span style={{ fontSize: 13, color: '#64748B' }}>{product.category}</span>
        </div>

        {/* Title */}
        <h1 className="pdp-title" style={{ fontSize: 24, fontWeight: 900, color: '#0F172A', lineHeight: 1.3, marginBottom: 12 }}>
          {product.name}
        </h1>

        {/* Rating and Reviews */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          {product.reviewCount > 0 && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FEF3C7', color: '#92400E', padding: '3px 8px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                <span>★</span> {product.rating}
              </div>
              <span style={{ fontSize: 13, color: '#64748B' }}>{product.reviewCount} Verified Site Inspections</span>
              <span style={{ color: '#CBD5E1' }}>•</span>
            </>
          )}
          {product.inStock && onCall ? (
            <span style={{ fontSize: 12.5, color: '#047857', fontWeight: 700 }}>✓ Available to order</span>
          ) : product.inStock ? (
            <span style={{ fontSize: 12.5, color: '#047857', fontWeight: 700 }}>✓ In Stock ({currentHub.name} Hub)</span>
          ) : (
            <span style={{ fontSize: 12.5, color: '#B91C1C', fontWeight: 700 }}>Out of stock</span>
          )}
        </div>

        {/* Price Box */}
        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 14, padding: '16px 20px', marginBottom: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 }}>
            <span style={{ fontSize: 32, fontWeight: 900, color: '#0F172A' }}>
              {rupees(currentUnitPrice)}
            </span>
            {product.mrp > currentUnitPrice && (
              <>
                <span style={{ fontSize: 16, color: '#64748B', textDecoration: 'line-through' }}>
                  {rupees(product.mrp)}
                </span>
                <span style={{ fontSize: 13, color: '#059669', fontWeight: 800 }}>
                  Save {rupees(Math.round((product.mrp - currentUnitPrice) * 100) / 100)}{perUnit(product.unit)}
                </span>
              </>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
            Unit of Sale: <strong>{product.unit}</strong> · Inclusive of GST
          </div>
        </div>

        {/* Delivery SLA Location Info */}
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 12, padding: '12px 16px', marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#065F46', textTransform: 'uppercase' }}>
              {onCall ? '🚚 Delivery' : '⚡ Delivery Promise'} to {pincode}
            </div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
              {onCall ? 'We call you to confirm stock and delivery time' : product.slaType === 'instant' ? `Matelio Fast: Delivery in ${product.deliverySla}` : `Freight Dispatch: ${product.deliverySla}`}
            </div>
          </div>
          <button
            type="button"
            onClick={openLocationModal}
            style={{ fontSize: 12, fontWeight: 700, color: 'var(--orange-text)', textDecoration: 'underline', border: 'none', background: 'none', cursor: 'pointer' }}
          >
            Change Pincode
          </button>
        </div>

        {sizes.length > 1 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>Choose an option ({sizes.length})</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {sizes.map((s) => {
                const on = s.slug === product.slug;
                return (
                  <Link
                    key={s.slug}
                    href={`/products/${s.slug}`}
                    replace
                    scroll={false}
                    aria-current={on ? 'true' : undefined}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: `1.5px solid ${on ? 'var(--primary-orange)' : '#CBD5E1'}`,
                      background: on ? 'var(--primary-orange-light)' : '#FFFFFF',
                      color: '#0F172A',
                      fontSize: 13,
                      fontWeight: 700,
                      textDecoration: 'none',
                      opacity: s.inStock ? 1 : 0.55,
                    }}
                  >
                    {s.label}
                    <span style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#475569' }}>
                      {s.inStock ? rupees(s.price) : 'Out of stock'}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Wholesale Slab Pricing Table */}
        {product.bulkPricing && product.bulkPricing.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>
              Wholesale Bulk Slabs (Auto-applied in cart)
            </div>
            <div style={{ border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                    <th style={{ padding: '8px 12px', color: '#475569' }}>Order Volume</th>
                    <th style={{ padding: '8px 12px', color: '#475569' }}>Rate per Unit</th>
                    <th style={{ padding: '8px 12px', color: '#475569' }}>Savings Note</th>
                  </tr>
                </thead>
                <tbody>
                  {product.bulkPricing.map((tier, i) => {
                    const isCurrent = qty >= tier.minQty && (!tier.maxQty || qty <= tier.maxQty);
                    return (
                      <tr
                        key={i}
                        style={{
                          borderBottom: '1px solid #F1F5F9',
                          background: isCurrent ? '#FEF3C7' : '#FFFFFF',
                          fontWeight: isCurrent ? 800 : 500,
                        }}
                      >
                        <td style={{ padding: '8px 12px' }}>
                          {tier.maxQty ? `${tier.minQty} - ${tier.maxQty}` : `${tier.minQty}+${product.qrBatchVerified ? ' (Mill Direct)' : ''}`} {unitPlural(product.unit)}
                        </td>
                        <td style={{ padding: '8px 12px', color: 'var(--orange-text)', fontWeight: 800 }}>
                          {rupees(tier.pricePerUnit)}
                        </td>
                        <td style={{ padding: '8px 12px', color: '#64748B' }}>
                          {tier.discountNote || 'Bulk volume tier'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Quantity Stepper & ADD CTA */}
        <div className="pdp-buy" style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #CBD5E1', borderRadius: 12, overflow: 'hidden', height: 48 }}>
            <button
              type="button"
              onClick={() => setQty(Math.max(1, qty - 1))}
              style={{ width: 44, height: '100%', background: '#F8FAFC', border: 'none', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}
            >
              -
            </button>
            <span style={{ minWidth: 48, textAlign: 'center', fontWeight: 800, fontSize: 16, color: '#0F172A' }}>
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty(qty + 1)}
              style={{ width: 44, height: '100%', background: '#F8FAFC', border: 'none', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!product.inStock}
            style={{
              flex: 1,
              height: 48,
              background: product.inStock ? 'var(--primary-orange)' : '#64748B',
              color: '#FFFFFF',
              borderRadius: 12,
              fontWeight: 800,
              fontSize: 15,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              border: 'none',
              cursor: product.inStock ? 'pointer' : 'not-allowed',
              boxShadow: product.inStock ? '0 4px 16px rgba(201, 79, 32, 0.25)' : 'none',
            }}
          >
            <span style={{ whiteSpace: 'nowrap' }}>{product.inStock ? 'ADD TO CART' : 'OUT OF STOCK'}</span>
            {product.inStock && <span style={{ whiteSpace: 'nowrap' }}>· {rupees(currentUnitPrice * qty)}</span>}
          </button>
        </div>

        {/* Description & Technical Specifications Table */}
        <div>
          {product.description && (
            <>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>
                Material Overview
              </h3>
              <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.6, marginBottom: 18 }}>
                {product.description}
              </p>
            </>
          )}

          <h4 style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>
            Technical Compliance &amp; Specs
          </h4>
          <div style={{ border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden' }}>
            {Object.entries(
              product.specs && Object.keys(product.specs).length > 0
                ? product.specs
                : {
                    Brand: product.brand,
                    Category: product.category,
                    'Unit of Sale': product.unit,
                    'Delivery SLA': product.deliverySla,
                    'Quality Standard': 'Verified Contractor Grade',
                    'Fulfillment Mode': product.slaType === 'instant' ? 'Matelio Fast Dispatch' : 'Direct Plant Freight',
                  }
            ).map(([key, val], idx, arr) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  padding: '10px 14px',
                  borderBottom: idx !== arr.length - 1 ? '1px solid #F1F5F9' : 'none',
                  background: idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF',
                  fontSize: 13,
                }}
              >
                <span style={{ width: '40%', fontWeight: 700, color: '#475569' }}>{key}</span>
                <span style={{ width: '60%', color: '#0F172A', fontWeight: 600 }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
