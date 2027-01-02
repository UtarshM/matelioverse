'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import BulkPricingModal from './BulkPricingModal';
import { perUnit, rupees } from '@/lib/pricing';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { getItemQuantity, addToCart, updateQuantity } = useCart();
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  const quantity = getItemQuantity(product.id);

  const handleInitialAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
  };

  const handleMinus = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateQuantity(product.id, quantity - 1);
  };

  const handlePlus = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateQuantity(product.id, quantity + 1);
  };

  // Sizes have their own bulk prices, shown on the product page
  const lowestBulkPrice = product.inStock && (product.variantCount || 1) === 1 && product.bulkPricing && product.bulkPricing.length > 0
    ? product.bulkPricing[product.bulkPricing.length - 1].pricePerUnit
    : null;

  return (
    <>
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 16,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
          position: 'relative',
        }}
        className="product-card-hover"
      >
        {/* Image & Badges Container */}
        <div className="pc-img" style={{ position: 'relative', height: 180, background: '#FFFFFF', overflow: 'hidden' }}>
          <Link href={`/products/${product.slug}`} style={{ display: 'block', width: '100%', height: '100%' }}>
            <img
              src={product.image}
              alt={product.name}
              style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 12, transition: 'transform 0.3s ease' }}
              loading="lazy"
              onError={(e) => {
                const target = e.currentTarget;
                target.onerror = null;
                target.src = '/images/product-placeholder.svg';
              }}
            />
          </Link>

          {/* Discount Pill */}
          {product.discountPercent > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 10,
                left: 10,
                background: '#EF4444',
                color: '#FFFFFF',
                fontSize: 11,
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 6,
                boxShadow: '0 2px 6px rgba(239, 68, 68, 0.3)',
              }}
            >
              {product.discountPercent}% OFF
            </span>
          )}

          {/* SLA Badge */}
          <span
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
            }}
          >
            {product.slaType === 'instant' ? (
              <span className="sla-badge-instant">⚡ {product.deliverySla}</span>
            ) : product.deliverySla === 'Confirmed on call' ? null : (
              <span className="sla-badge-scheduled">🚚 {product.deliverySla}</span>
            )}
          </span>

          {/* Private Label Pill */}
          {product.isPrivateLabel && (
            <span
              style={{
                position: 'absolute',
                top: product.discountPercent > 0 ? 36 : 10, // the top right corner has the logo of the picture
                left: 10,
                background: '#FCEFD2',
                color: '#92400E',
                border: '1px solid #F59E0B',
                fontSize: 10,
                fontWeight: 800,
                padding: '3px 7px',
                borderRadius: 6,
                letterSpacing: '0.5px',
                boxShadow: '0 2px 6px rgba(180, 83, 9, 0.12)',
              }}
            >
              ⭐ PVT LABEL
            </span>
          )}
        </div>

        {/* Content Body */}
        <div className="pc-body" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
          <div>
            {/* Brand and Unit */}
            <div className="pc-brand-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--primary-orange)', textTransform: 'uppercase' }}>
                {product.brand}
              </span>
              <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>
                {product.unit}
              </span>
            </div>

            {/* Product Name */}
            <h3 className="pc-name" style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A', lineHeight: 1.35, minHeight: 38, marginBottom: 6 }}>
              <Link href={`/products/${product.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                {product.name}
              </Link>
            </h3>

            {/* Trust Badges Row */}
            <div className="pc-trust" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {product.qrBatchVerified && (
                <span className="trust-badge-pill" title="Lab Tested Batch Verification">
                  <span style={{ color: 'var(--primary-orange)' }}>✓</span> QR Verified
                </span>
              )}
              {product.bisCertified && (
                <span className="trust-badge-pill" title="Bureau of Indian Standards Certified">
                  <span>🛡️</span> BIS Grade
                </span>
              )}
            </div>

            {/* Bulk Pricing Link if available */}
            {lowestBulkPrice && (
              <button
                type="button"
                className="pc-bulk"
                onClick={() => setIsBulkModalOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#2563EB',
                  background: '#EFF6FF',
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  marginBottom: 10,
                  width: '100%',
                  justifyContent: 'center',
                }}
              >
                <span>📦 Buy bulk from {rupees(lowestBulkPrice)}{perUnit(product.unit)}</span>
                <span>▾</span>
              </button>
            )}
          </div>

          {/* Pricing & ADD Button Row */}
          <div className="pc-price-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                <span className="pc-price" style={{ fontSize: 17, fontWeight: 900, color: '#0F172A' }}>
                  {rupees(product.sellingPrice)}
                </span>
                {product.mrp > product.sellingPrice && (
                  <span style={{ fontSize: 12, color: '#94A3B8', textDecoration: 'line-through' }}>
                    {rupees(product.mrp)}
                  </span>
                )}
              </div>
              {product.mrp > product.sellingPrice && (
                <div style={{ fontSize: 10.5, color: '#059669', fontWeight: 700 }}>
                  Save {rupees(Math.round((product.mrp - product.sellingPrice) * 100) / 100)}
                </div>
              )}
            </div>

            {/* Add / Stepper Button */}
            <div className="pc-add">
              {(product.variantCount || 1) > 1 ? (
                <Link
                  href={`/products/${product.slug}`}
                  className="product-initial-add-btn"
                  style={{ textDecoration: 'none' }}
                  aria-label={`Choose a size of ${product.name}`}
                >
                  {product.variantCount} options
                </Link>
              ) : quantity === 0 ? (
                <button
                  type="button"
                  className="product-initial-add-btn"
                  onClick={handleInitialAdd}
                  disabled={!product.inStock}
                  aria-label={`Add ${product.name} to cart`}
                >
                  {product.inStock ? '+ ADD' : 'SOLD OUT'}
                </button>
              ) : (
                <div className="product-add-stepper-wrap">
                  <button
                    type="button"
                    className="product-add-stepper-btn"
                    onClick={handleMinus}
                    aria-label="Decrease quantity"
                  >
                    -
                  </button>
                  <span className="product-add-stepper-val">{quantity}</span>
                  <button
                    type="button"
                    className="product-add-stepper-btn"
                    onClick={handlePlus}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Slabs Modal */}
      <BulkPricingModal
        product={product}
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        onSelectTier={(prod, qty) => addToCart(prod, qty)}
      />
    </>
  );
}
