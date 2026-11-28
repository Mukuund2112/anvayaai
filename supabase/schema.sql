create table profiles(
  id uuid primary key references auth.users on delete cascade,
  email text, full_name text, phone text, company text, address text, gstin text,
  role text not null default 'buyer' check (role in ('buyer','seller','admin')),
  created_at timestamptz default now());
create table products(
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references profiles(id),
  name text not null, category text not null check (category in ('Clothing','Footwear','Perfumes','Accessories')),
  description text, condition text default 'Surplus', images text[] default '{}',
  quantity int not null check (quantity>=0), price numeric(12,2) not null check (price>0), unit text not null default 'unit',
  min_order_qty int not null default 1, bulk_threshold int,
  company text, contact_name text, phone text, email text, address text, city text, state text, pincode text, gstin text,
  mfg_date date, expiry_date date, liquidation_reason text, notes text,
  status text not null default 'draft' check (status in ('draft','pending_approval','published','rejected')),
  created_at timestamptz default now());
create index on products(category,status); create index on products(seller_id);
create table platform_settings(
  id int primary key default 1 check (id=1),
  regular_pct numeric default 5, bulk_pct numeric default 2, bulk_threshold int default 50,
  gst_pct numeric default 0, delivery_charge numeric default 0);
insert into platform_settings values (1);
create table orders(
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id), seller_id uuid not null references profiles(id),
  product_id uuid not null references products(id), qty int not null, unit_price numeric(12,2) not null,
  subtotal numeric(12,2), commission_pct numeric, commission_amt numeric(12,2), tax numeric(12,2), delivery numeric(12,2), total numeric(12,2),
  rzp_order_id text unique, rzp_payment_id text unique, utr text unique,
  status text not null default 'pending' check (status in ('pending','verifying','paid','failed','cancelled','refunded')),
  fulfilment text not null default 'new' check (fulfilment in ('new','accepted','packed','shipped','delivered','rejected')),
  created_at timestamptz default now());
create index on orders(buyer_id); create index on orders(seller_id);

create or replace function finalize_order(p_rzp_order text, p_payment text) returns void
language plpgsql security definer as $$
declare o orders;
begin
  select * into o from orders where rzp_order_id=p_rzp_order for update;
  if not found then raise exception 'order not found'; end if;
  if o.status='paid' then return; end if;
  update products set quantity=quantity-o.qty where id=o.product_id and quantity>=o.qty;
  if not found then update orders set status='failed' where id=o.id; raise exception 'insufficient stock'; end if;
  update orders set status='paid', rzp_payment_id=p_payment where id=o.id;
end $$;

alter table profiles enable row level security; alter table products enable row level security;
alter table orders enable row level security; alter table platform_settings enable row level security;
create policy "own profile" on profiles for select using (auth.uid()=id);
create policy "public published" on products for select using (status='published');
create policy "own orders" on orders for select using (auth.uid() in (buyer_id,seller_id));
insert into storage.buckets(id,name,public) values('product-images','product-images',true) on conflict do nothing;
create policy "read images" on storage.objects for select using (bucket_id='product-images');
create policy "upload images" on storage.objects for insert to authenticated with check (bucket_id='product-images');

-- Manual UPI payments
create or replace function finalize_order_id(p_id uuid) returns void
language plpgsql security definer as $$
declare o orders;
begin
  select * into o from orders where id=p_id for update;
  if not found then raise exception 'order not found'; end if;
  if o.status='paid' then return; end if;
  if o.status<>'verifying' then raise exception 'order is not awaiting verification'; end if;
  update products set quantity=quantity-o.qty where id=o.product_id and quantity>=o.qty;
  if not found then raise exception 'insufficient stock'; end if;
  update orders set status='paid' where id=p_id;
end $$;
-- Only the server (service role) may call these. Without this, anyone with the public key could mark orders paid.
revoke execute on function finalize_order(text,text) from public, anon, authenticated;
revoke execute on function finalize_order_id(uuid) from public, anon, authenticated;
