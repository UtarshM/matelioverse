'use client';

import React, { useEffect, useRef, useState } from 'react';

export const KINDS = ['size', 'colour', 'finish', 'material'] as const;
export type Kind = (typeof KINDS)[number];
export type Option = { value: string; count: number };
export type Facets = Partial<Record<Kind | 'brand', Option[]>>;

export interface Narrowing {
  sort: string;
  min: string;
  max: string;
  off: string;
  stock: boolean;
  sla: string;
  pvt: boolean;
  size: string[];
  colour: string[];
  finish: string[];
  material: string[];
}

export const NO_NARROWING: Narrowing = { sort: '', min: '', max: '', off: '', stock: false, sla: 'all', pvt: false, size: [], colour: [], finish: [], material: [] };

const TITLES: Record<Kind, string> = { size: 'Size or pack', colour: 'Colour', finish: 'Finish', material: 'Material' };
const SORTS = [
  ['', 'Most relevant'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['discount', 'Biggest discount'],
];
const PRICES = [
  ['', '500'],
  ['500', '2000'],
  ['2000', '10000'],
  ['10000', '25000'],
  ['25000', ''],
];
const DELIVERY = [
  ['instant', '⚡ Matelio Fast (90 Mins)'],
  ['scheduled', '🚚 Heavy Freight'],
];
const rupees = (v: string) => `₹${Number(v).toLocaleString('en-IN')}`;
const priceLabel = (min: string, max: string) => (!min ? `Under ${rupees(max)}` : !max ? `${rupees(min)} and above` : `${rupees(min)} – ${rupees(max)}`);

interface Props {
  value: Narrowing;
  facets: Facets;
  total: number;
  isLoading: boolean;
  onChange: (patch: Partial<Narrowing>) => void;
  /** The brand buttons, in the same row as Filters and Sort. */
  children?: React.ReactNode;
}

/** Filters button with its panel, sorting, and the chosen filters, each of which can be removed. */
export default function CatalogueFilters({ value, facets, total, isLoading, onChange, children }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [price, setPrice] = useState({ min: value.min, max: value.max }); // used once typing is finished
  useEffect(() => setPrice({ min: value.min, max: value.max }), [value.min, value.max]);

  const applyPrice = () => {
    const isSwapped = price.min && price.max && Number(price.min) > Number(price.max);
    const next = isSwapped ? { min: price.max, max: price.min } : price;
    setPrice(next);
    if (next.min !== value.min || next.max !== value.max) onChange(next);
  };
  const open = () => {
    panel.current?.showModal();
    document.body.style.overflow = 'hidden';
  };
  const unlock = () => {
    document.body.style.overflow = '';
  };
  useEffect(() => unlock, []);

  const toggle = (kind: Kind, v: string) =>
    onChange({ [kind]: value[kind].includes(v) ? value[kind].filter((x) => x !== v) : [...value[kind], v] });
  const clear = () => onChange({ ...NO_NARROWING, sort: value.sort });

  const chosen: { label: string; remove: () => void }[] = [
    ...(value.min || value.max ? [{ label: priceLabel(value.min, value.max), remove: () => onChange({ min: '', max: '' }) }] : []),
    ...(value.off ? [{ label: `${value.off}% off or more`, remove: () => onChange({ off: '' }) }] : []),
    ...(value.stock ? [{ label: 'In stock', remove: () => onChange({ stock: false }) }] : []),
    ...DELIVERY.filter(([v]) => v === value.sla).map(([, label]) => ({ label, remove: () => onChange({ sla: 'all' }) })),
    ...(value.pvt ? [{ label: 'Matelio brands', remove: () => onChange({ pvt: false }) }] : []),
    ...KINDS.flatMap((kind) => value[kind].map((v) => ({ label: v, remove: () => toggle(kind, v) }))),
  ];

  const chip = (label: string, isOn: boolean, onClick: () => void, count?: number) => (
    <button key={label} type="button" className="cf-chip" aria-pressed={isOn} onClick={onClick}>
      {label}
      {count !== undefined && <span className="cf-count">{count}</span>}
    </button>
  );
  const priceField = (end: 'min' | 'max', label: string) => (
    <label className="cf-price">
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={8}
        placeholder="₹"
        value={price[end]}
        onChange={(e) => setPrice({ ...price, [end]: e.target.value.replace(/\D/g, '') })}
        onBlur={applyPrice}
        onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
      />
    </label>
  );

  return (
    <div className="cf-bar">
      <div className="cf-row">
        <button type="button" className="cf-open" aria-haspopup="dialog" onClick={open}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
          Filters{chosen.length > 0 && ` (${chosen.length})`}
        </button>
        <label className="cf-sort">
          <span>Sort by</span>
          <select value={value.sort} onChange={(e) => onChange({ sort: e.target.value })}>
            {SORTS.map(([v, label]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </label>
        {children}
      </div>

      {chosen.length > 0 && (
        <div className="cf-chosen">
          {chosen.map((c) => (
            <button key={c.label} type="button" className="cf-chip" aria-pressed onClick={c.remove} aria-label={`Remove filter: ${c.label}`}>
              {c.label} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <button type="button" className="cf-clear" onClick={clear}>Clear all</button>
        </div>
      )}

      <dialog
        ref={panel}
        className="cf-panel"
        aria-label="Filters"
        onClose={unlock}
        onClick={(e) => e.target === panel.current && panel.current?.close()}
      >
        <div className="cf-inside">
          <div className="cf-head">
            <h2>Filters</h2>
            <button type="button" className="cf-close" aria-label="Close filters" onClick={() => panel.current?.close()}>✕</button>
          </div>
          <div className="cf-body">
            <fieldset>
              <legend>Price</legend>
              <div className="cf-chips">
                {PRICES.map(([min, max]) => {
                  const isOn = value.min === min && value.max === max;
                  return chip(priceLabel(min, max), isOn, () => onChange(isOn ? { min: '', max: '' } : { min, max }));
                })}
              </div>
              <div className="cf-prices">
                {priceField('min', 'From')}
                {priceField('max', 'To')}
              </div>
            </fieldset>

            <fieldset>
              <legend>Discount</legend>
              <div className="cf-chips">
                {['10', '20', '30', '50'].map((off) => chip(`${off}% or more`, value.off === off, () => onChange({ off: value.off === off ? '' : off })))}
              </div>
            </fieldset>

            <fieldset>
              <legend>Delivery</legend>
              <div className="cf-chips">
                {DELIVERY.map(([v, label]) => chip(label, value.sla === v, () => onChange({ sla: value.sla === v ? 'all' : v })))}
              </div>
            </fieldset>

            {KINDS.map((kind) => {
              const options = facets[kind] || [];
              // A filter with one choice does not narrow anything
              if (options.length < 2 && !value[kind].length) return null;
              const gone = value[kind].filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, count: 0 }));
              return (
                <fieldset key={kind}>
                  <legend>{TITLES[kind]}</legend>
                  <div className="cf-chips">
                    {[...options, ...gone].map((o) => chip(o.value, value[kind].includes(o.value), () => toggle(kind, o.value), o.count))}
                  </div>
                </fieldset>
              );
            })}

            <label className="cf-stock">
              <input type="checkbox" checked={value.stock} onChange={(e) => onChange({ stock: e.target.checked })} />
              In stock only
            </label>
            <label className="cf-stock">
              <input type="checkbox" checked={value.pvt} onChange={(e) => onChange({ pvt: e.target.checked })} />
              Matelio brands only
            </label>
          </div>
          <div className="cf-foot">
            <button type="button" className="cf-clear" onClick={clear} disabled={!chosen.length}>Clear all</button>
            <button type="button" className="cf-show" onClick={() => panel.current?.close()}>
              {isLoading ? 'Updating…' : total ? `Show ${total.toLocaleString('en-IN')} ${total === 1 ? 'product' : 'products'}` : 'No products match'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
