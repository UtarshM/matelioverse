interface Slab { minQty: number; pricePerUnit: number }

/** Unit price for a quantity: the best bulk slab reached, never more than the normal price. */
export function unitPrice(p: { sellingPrice: number; bulkPricing?: Slab[] }, qty: number): number {
  return (p.bulkPricing || []).reduce(
    (best, s) => (qty >= s.minQty && s.pricePerUnit > 0 && s.pricePerUnit < best ? s.pricePerUnit : best),
    p.sellingPrice
  );
}

/** Delivery in the website cart. (The app has its own: see the order route.) */
export const WEB_FREE_DELIVERY_FROM = 2500;
export const webDeliveryFee = (subtotal: number) => (subtotal >= WEB_FREE_DELIVERY_FROM || subtotal === 0 ? 0 : 150);

/** GST to add in the website cart: 18% on site products. App products already include it. */
export const gstToAdd = (items: { product: { gstIncluded?: boolean }; unitPrice: number; quantity: number }[]) =>
  Math.round(items.reduce((sum, i) => (i.product.gstIncluded ? sum : sum + i.unitPrice * i.quantity), 0) * 0.18);
