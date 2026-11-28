-- Run this ONCE if you already ran the earlier schema.sql. (Fresh installs: schema.sql already includes it.)
alter table orders add column if not exists utr text;
create unique index if not exists orders_utr_key on orders(utr);
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check check (status in ('pending','verifying','paid','failed','cancelled','refunded'));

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
