-- Matelio Admin + Hub panels: database tables.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again: it only creates what is missing.
--
-- All access goes through the website's server with the service role key.
-- Row-level security is switched on with no policies, so the public "anon" key
-- (the one inside the mobile app) can read or change NOTHING in these tables.

create table if not exists orders (
  id text primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  hub_id text not null,
  status text not null default 'new',
  delivery_type text not null default 'instant',
  promise_at timestamptz,
  customer_name text not null,
  phone text not null,
  email text,
  business_name text,
  gstin text,
  address text not null,
  notes text,
  payment_method text not null default 'cod',
  payment_status text not null default 'pending',
  paid_amount numeric,
  payment_ref text,
  items jsonb not null default '[]',
  subtotal numeric not null default 0,
  delivery_fee numeric not null default 0,
  handling_fee numeric not null default 0,
  total numeric not null default 0,
  dispatch jsonb,
  reason text,
  source text,
  stock_deducted boolean not null default false,
  accepted_at timestamptz,
  packed_at timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz
);
create index if not exists orders_hub_created on orders (hub_id, created_at desc);
create index if not exists orders_status on orders (status);
create index if not exists orders_phone on orders (phone);

create table if not exists order_events (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  at timestamptz not null default now(),
  from_status text,
  to_status text not null,
  actor text not null,
  note text
);
create index if not exists order_events_order on order_events (order_id, at);
create index if not exists order_events_at on order_events (at desc);

create table if not exists quotes (
  id text primary key,
  created_at timestamptz not null default now(),
  status text not null default 'new',
  name text not null,
  phone text not null,
  email text,
  company text,
  city text,
  project text,
  items jsonb not null default '[]',
  notes text,
  quoted_total numeric,
  staff_note text,
  order_id text
);

create table if not exists stock (
  hub_id text not null,
  product_id text not null,
  product_name text,
  unit text,
  on_hand integer not null default 0,
  rack text,
  reorder_level integer not null default 10,
  updated_at timestamptz,
  primary key (hub_id, product_id)
);

create table if not exists stock_moves (
  id text primary key,
  at timestamptz not null default now(),
  hub_id text not null,
  product_id text not null,
  product_name text,
  qty integer not null,
  reason text not null,
  ref text,
  actor text not null,
  note text,
  balance integer
);
create index if not exists stock_moves_hub_at on stock_moves (hub_id, at desc);

create table if not exists inwards (
  id text primary key,
  at timestamptz not null default now(),
  hub_id text not null,
  supplier text not null,
  invoice_no text,
  vehicle text,
  items jsonb not null default '[]',
  actor text not null,
  note text
);

create table if not exists staff (
  email text primary key,
  name text not null,
  role text not null check (role in ('admin', 'hub')),
  hub_id text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists hub_settings (
  hub_id text primary key,
  open boolean not null default true,
  fast_paused boolean not null default false,
  min_order integer not null default 0,
  delivery_fee integer not null default 49,
  free_above integer not null default 499,
  handling_fee integer not null default 9,
  hours text,
  manager_name text,
  manager_phone text,
  updated_at timestamptz
);

create table if not exists product_overrides (
  product_id text primary key,
  price numeric,
  mrp numeric,
  active boolean not null default true,
  updated_at timestamptz,
  updated_by text
);

create table if not exists requests (
  id text primary key,
  at timestamptz not null default now(),
  type text not null,
  email text,
  phone text,
  reason text,
  source text,
  status text not null default 'open',
  handled_by text,
  handled_at timestamptz
);

alter table orders enable row level security;
alter table order_events enable row level security;
alter table quotes enable row level security;
alter table stock enable row level security;
alter table stock_moves enable row level security;
alter table inwards enable row level security;
alter table staff enable row level security;
alter table hub_settings enable row level security;
alter table product_overrides enable row level security;
alter table requests enable row level security;
