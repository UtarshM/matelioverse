/**
 * Shared by the Admin panel, the Hub panel and their API routes.
 * Safe to import from client components (no server-only code here).
 */

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'picking'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed'
  | 'returned'
  | 'rejected'
  | 'cancelled';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'New',
  accepted: 'Accepted',
  picking: 'Picking',
  packed: 'Packed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  failed: 'Delivery failed',
  returned: 'Returned to hub',
  rejected: 'Rejected by hub',
  cancelled: 'Cancelled',
};

/** The live flow, left to right, as shown on the hub board. */
export const BOARD_STATUSES: OrderStatus[] = ['new', 'accepted', 'picking', 'packed', 'out_for_delivery'];
export const OPEN_STATUSES: OrderStatus[] = ['new', 'accepted', 'picking', 'packed', 'out_for_delivery', 'failed', 'rejected'];
export const CLOSED_STATUSES: OrderStatus[] = ['delivered', 'returned', 'cancelled'];

/** Matelio hires vehicles per trip, so dispatch records the type of fleet used. */
export const FLEET_TYPES = [
  { id: 'two_wheeler', label: 'Two-wheeler rider', hint: 'Small items, up to ~20 kg' },
  { id: 'three_wheeler', label: 'Three-wheeler rickshaw / loader', hint: 'Up to ~500 kg' },
  { id: 'tata_ace', label: 'Tata Ace / mini truck', hint: 'Up to ~750 kg' },
  { id: 'pickup', label: 'Pickup (Bolero, Dost)', hint: 'Up to ~1.5 t' },
  { id: 'tempo', label: 'Tempo (407)', hint: 'Up to ~2.5 t' },
  { id: 'truck', label: 'Truck', hint: 'Full load, 5 t and more' },
  { id: 'customer_pickup', label: 'Customer collects', hint: 'No vehicle needed' },
] as const;

export const FLEET_SOURCES = ['Local transporter', 'Porter', 'Own staff', 'Supplier vehicle', 'Other'] as const;

export const fleetLabel = (id?: string) => FLEET_TYPES.find((f) => f.id === id)?.label || id || '—';

export const PAYMENT_LABEL: Record<string, string> = { cod: 'Cash on delivery', upi: 'UPI on delivery', credit: 'Matelio Credit asked for (to be approved)' };

export const QUOTE_STATUSES = ['new', 'called', 'quote_sent', 'won', 'lost'] as const;
export const QUOTE_STATUS_LABEL: Record<string, string> = {
  new: 'New',
  called: 'Called',
  quote_sent: 'Quote sent',
  won: 'Won',
  lost: 'Lost',
};

export const STOCK_REASONS = [
  { id: 'received', label: 'Received (inward)', sign: 1 },
  { id: 'sold', label: 'Sold (order packed)', sign: -1 },
  { id: 'returned', label: 'Returned to stock', sign: 1 },
  { id: 'damaged', label: 'Damaged', sign: -1 },
  { id: 'lost', label: 'Lost / missing', sign: -1 },
  { id: 'found', label: 'Found', sign: 1 },
  { id: 'count', label: 'Stock count correction', sign: 0 },
  { id: 'transfer_out', label: 'Transferred out', sign: -1 },
  { id: 'transfer_in', label: 'Transferred in', sign: 1 },
] as const;

export const stockReasonLabel = (id: string) => STOCK_REASONS.find((r) => r.id === id)?.label || id;

export type StaffRole = 'admin' | 'hub';

export interface Staff {
  email: string;
  name: string;
  role: StaffRole;
  hub_id: string | null;
  active: boolean;
  created_at?: string;
}

export interface OrderItem {
  id: string;
  name: string;
  brand?: string;
  unit: string;
  price: number;
  qty: number;
  picked?: number | null;
  rack?: string | null;
  image?: string;
  slaType?: string;
}

export interface Dispatch {
  fleet: string;
  source?: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_no?: string;
  trip_id?: string;
}

export interface Order {
  id: string;
  created_at: string;
  updated_at?: string;
  hub_id: string;
  status: OrderStatus;
  delivery_type: 'instant' | 'scheduled';
  promise_at: string;
  customer_name: string;
  phone: string;
  email?: string | null;
  business_name?: string | null;
  gstin?: string | null;
  address: string;
  notes?: string | null;
  payment_method: 'cod' | 'upi' | 'credit';
  payment_status: 'pending' | 'paid';
  paid_amount?: number | null;
  payment_ref?: string | null;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  handling_fee: number;
  total: number;
  dispatch?: Dispatch | null;
  reason?: string | null;
  source?: string | null;
  stock_deducted?: boolean;
  accepted_at?: string | null;
  packed_at?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
}

export interface OrderEvent {
  id: string;
  order_id: string;
  at: string;
  from_status: string | null;
  to_status: string;
  actor: string;
  note?: string | null;
}

/** Format in India time. */
export function fmtTime(iso?: string | null, withDate = true) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    ...(withDate ? { day: '2-digit', month: 'short' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** ₹419, ₹27.21: paise are shown when there are any, so it is the amount the customer saw. */
export const rupee = (n?: number | null) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

/** "2026-12-18" for a date in India time. */
export function istDay(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
}

/** Natural sort for rack codes like A-03-2, so A-2 comes before A-10. */
export function rackCompare(a?: string | null, b?: string | null) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
