// Every price already includes GST: nothing is added in the cart, the order or the app.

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

/** The word a unit is sold by: "Bag" in "50kg Bag", "Bundle" in "Bundle (5 Pcs / 53kg)"; none when it is only a size ("90 meter, Red"). */
const soldBy = (unit: string) => unit.match(/^Meter\b|\b(Piece|Bag|Box|Bundle|Drum|Length|Roll|Set|Pair|Pack|Sq\. Ft)\b/i)?.[0];
/** "/Bag" after a price. */
export const perUnit = (unit: string) => (soldBy(unit) ? `/${soldBy(unit)}` : '');
/** "Bags" after a quantity. */
export const unitPlural = (unit: string) => {
  const word = soldBy(unit);
  if (!word) return 'pcs';
  return /ft$/i.test(word) ? word : /x$/i.test(word) ? `${word}es` : `${word}s`;
};

/** ₹419, ₹17.50, ₹1,00,000 */
export const rupees = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
