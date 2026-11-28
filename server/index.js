import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import { calcCommission } from './commission.js';

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
// PAYMENT_MODE=manual (default): buyers pay by UPI QR, admin verifies. Set PAYMENT_MODE=razorpay to switch back.
const MANUAL = (process.env.PAYMENT_MODE || 'manual') !== 'razorpay';
const upi = { id: process.env.UPI_ID, name: process.env.UPI_NAME, phone: process.env.UPI_PHONE };
const rzp = !MANUAL && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }) : null;
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

app.post('/api/webhook/razorpay', express.raw({ type: '*/*' }), async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sig = req.headers['x-razorpay-signature'] || '';
  if (!secret || !safeEq(hmac(secret, req.body), String(sig))) return res.status(400).end();
  const ev = JSON.parse(req.body.toString());
  if (ev.event === 'payment.captured') {
    const p = ev.payload.payment.entity;
    const { error } = await sb.rpc('finalize_order', { p_rzp_order: p.order_id, p_payment: p.id });
    if (error) console.error(error.message);
  } else if (ev.event === 'payment.failed') {
    await sb.from('orders').update({ status: 'failed' }).eq('rzp_order_id', ev.payload.payment.entity.order_id).eq('status', 'pending');
  }
  res.json({ ok: true });
});

app.use(express.json({ limit: '100kb' }));
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error' }));

// Auth: validates the Supabase JWT, loads role from DB (never from the client).
const auth = (roles, allowNoProfile) => async (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return res.status(401).json({ error: 'Please log in' });

  const found = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (found.error) console.error('PROFILE LOOKUP FAILED:', found.error.message);
  let p = found.data;

  if (!p && allowNoProfile) {
    const m = user.user_metadata || {};
    const role = m.role === 'seller' ? 'seller' : 'buyer'; // admin can never be self-assigned
    if (role === 'seller' && !m.company) return res.status(400).json({ error: 'Company name is required for sellers' });
    const r = await sb.from('profiles').insert({ id: user.id, email: user.email, role,
      full_name: m.full_name, phone: m.phone, company: m.company, address: m.address, gstin: m.gstin }).select().single();
    if (r.error) console.error('PROFILE INSERT FAILED:', r.error.message);
    p = r.data;
  }

  if (!p || (roles && !roles.includes(p.role))) return res.status(403).json({ error: 'Not allowed' });
  req.user = user; req.profile = p; next();
};

const settings = async () => (await sb.from('platform_settings').select('*').eq('id', 1).single()).data;
async function priceOrder(productId, qty) {
  const { data: p } = await sb.from('products').select('*').eq('id', productId).eq('status', 'published').maybeSingle();
  if (!p) throw new HttpError(404, 'Product not available');
  qty = Number(qty);
  if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Enter a valid quantity');
  if (qty < p.min_order_qty) throw new HttpError(400, `Minimum order is ${p.min_order_qty} ${p.unit}`);
  if (qty > p.quantity) throw new HttpError(400, `Only ${p.quantity} ${p.unit} available`);
  const s = await settings();
  const calc = calcCommission({ qty, unitPrice: Number(p.price), threshold: p.bulk_threshold ?? s.bulk_threshold,
    regularPct: s.regular_pct, bulkPct: s.bulk_pct, gstPct: s.gst_pct, delivery: s.delivery_charge });
  return { p, qty, calc };
}

app.get('/api/me', auth(null, true), wrap(async (req, res) => res.json(req.profile)));

app.get('/api/products', wrap(async (req, res) => {
  const { category, q, sort, city } = req.query;
  let query = sb.from('products').select('id,name,category,company,price,unit,quantity,city,state,condition,images,bulk_threshold,created_at').eq('status', 'published');
  if (category) query = query.eq('category', category);
  if (city) query = query.ilike('city', `%${city}%`);
  if (q) { const t = String(q).replace(/[%,()]/g, ' '); query = query.or(`name.ilike.%${t}%,category.ilike.%${t}%,company.ilike.%${t}%,description.ilike.%${t}%`); }
  const order = { low: ['price', true], high: ['price', false], qty: ['quantity', false] }[sort] || ['created_at', false];
  const { data } = await query.order(order[0], { ascending: order[1] }).limit(60);
  const s = await settings();
  res.json(data.map(p => ({ ...p, bulk_threshold: p.bulk_threshold ?? s.bulk_threshold })));
}));

app.get('/api/products/:id', wrap(async (req, res) => {
  const { data } = await sb.from('products').select('*').eq('id', req.params.id).eq('status', 'published').maybeSingle();
  if (!data) throw new HttpError(404, 'Product not found');
  delete data.phone; delete data.email; // seller contact kept private
  res.json(data);
}));

app.get('/api/my/products', auth(['seller']), wrap(async (req, res) =>
  res.json((await sb.from('products').select('*').eq('seller_id', req.user.id).order('created_at', { ascending: false })).data)));

app.post('/api/products', auth(['seller']), wrap(async (req, res) => {
  const b = req.body, publish = b.publish === true;
  const row = {
    seller_id: req.user.id, name: String(b.name || '').slice(0, 200), category: b.category, description: b.description,
    condition: b.condition, images: (b.images || []).slice(0, 5), quantity: parseInt(b.quantity), price: Number(b.price),
    unit: String(b.unit || 'unit').slice(0, 30), min_order_qty: parseInt(b.min_order_qty) || 1,
    bulk_threshold: b.bulk_threshold ? parseInt(b.bulk_threshold) : null,
    company: b.company || req.profile.company, contact_name: b.contact_name, phone: b.phone, email: b.email,
    address: b.address, city: b.city, state: b.state, pincode: b.pincode, gstin: b.gstin,
    mfg_date: b.mfg_date || null, expiry_date: b.expiry_date || null, liquidation_reason: b.liquidation_reason, notes: b.notes,
    status: publish ? 'pending_approval' : 'draft' };
  if (!row.name || !(row.price > 0) || !(row.quantity >= 0)) throw new HttpError(400, 'Name, price and quantity are required');
  if (publish && row.images.length < 1) throw new HttpError(400, 'Add at least one image');
  const { data, error } = await sb.from('products').insert(row).select().single();
  if (error) throw new HttpError(400, error.message);
  res.json(data);
}));

app.put('/api/products/:id', auth(['seller']), wrap(async (req, res) => {
  const patch = {}; for (const k of ['price', 'quantity']) if (req.body[k] != null) patch[k] = Number(req.body[k]);
  const { data } = await sb.from('products').update(patch).eq('id', req.params.id).eq('seller_id', req.user.id).select().maybeSingle();
  if (!data) throw new HttpError(404, 'Not found');
  res.json(data);
}));

app.post('/api/quote', auth(), wrap(async (req, res) => {
  const { p, qty, calc } = await priceOrder(req.body.product_id, req.body.qty);
  res.json({ product: { id: p.id, name: p.name, unit: p.unit, company: p.company }, qty, unit_price: p.price, ...calc,
    quote_id: 'Q-' + Date.now().toString(36).toUpperCase(), valid_until: new Date(Date.now() + 24 * 3600e3).toISOString() });
}));

app.post('/api/checkout', auth(['buyer', 'seller']), wrap(async (req, res) => {
  if (!MANUAL && !rzp) throw new HttpError(503, 'Payments are not configured. Add Razorpay keys to server/.env');
  const { p, qty, calc } = await priceOrder(req.body.product_id, req.body.qty);
  if (p.seller_id === req.user.id) throw new HttpError(400, 'You cannot buy your own listing');
  if (MANUAL) {
    const { data: o, error } = await sb.from('orders').insert({ buyer_id: req.user.id, seller_id: p.seller_id, product_id: p.id, qty,
      unit_price: p.price, subtotal: calc.subtotal, commission_pct: calc.pct, commission_amt: calc.commission,
      tax: calc.tax, delivery: calc.delivery, total: calc.total }).select().single();
    if (error) throw new HttpError(500, 'Could not create order');
    return res.json({ manual: true, order_id: o.id });
  }
  const rz = await rzp.orders.create({ amount: Math.round(calc.total * 100), currency: 'INR', receipt: 'anv_' + Date.now() });
  const { data: o, error } = await sb.from('orders').insert({ buyer_id: req.user.id, seller_id: p.seller_id, product_id: p.id, qty,
    unit_price: p.price, subtotal: calc.subtotal, commission_pct: calc.pct, commission_amt: calc.commission,
    tax: calc.tax, delivery: calc.delivery, total: calc.total, rzp_order_id: rz.id }).select().single();
  if (error) throw new HttpError(500, 'Could not create order');
  res.json({ order_id: o.id, rzp_order_id: rz.id, amount: rz.amount, key: process.env.RAZORPAY_KEY_ID });
}));

app.post('/api/payment/verify', auth(), wrap(async (req, res) => {
  if (MANUAL) throw new HttpError(400, 'Online payments are switched off');
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
  if (!oid || !pid || !sig || !safeEq(hmac(process.env.RAZORPAY_KEY_SECRET || '', `${oid}|${pid}`), sig)) throw new HttpError(400, 'Payment verification failed');
  const { data: o } = await sb.from('orders').select('buyer_id').eq('rzp_order_id', oid).maybeSingle();
  if (!o || o.buyer_id !== req.user.id) throw new HttpError(403, 'Not your order');
  const { error } = await sb.rpc('finalize_order', { p_rzp_order: oid, p_payment: pid });
  if (error) throw new HttpError(409, error.message);
  res.json({ ok: true });
}));

app.get('/api/orders', auth(), wrap(async (req, res) => {
  const col = req.query.as === 'seller' ? 'seller_id' : 'buyer_id';
  let q = sb.from('orders').select('*, products(name,unit,company)').eq(col, req.user.id);
  if (col === 'seller_id') q = q.eq('status', 'paid'); else if (!MANUAL) q = q.neq('status', 'pending');
  const { data } = await q.order('created_at', { ascending: false });
  res.json(data);
}));

app.put('/api/orders/:id/fulfilment', auth(['seller']), wrap(async (req, res) => {
  if (!['accepted', 'packed', 'shipped', 'delivered', 'rejected'].includes(req.body.fulfilment)) throw new HttpError(400, 'Invalid status');
  const { data } = await sb.from('orders').update({ fulfilment: req.body.fulfilment }).eq('id', req.params.id).eq('seller_id', req.user.id).eq('status', 'paid').select().maybeSingle();
  if (!data) throw new HttpError(404, 'Not found');
  res.json(data);
}));

app.get('/api/payment/config', auth(), wrap(async (req, res) => res.json({ manual: MANUAL, upi })));
app.get('/api/orders/:id', auth(), wrap(async (req, res) => {
  const { data } = await sb.from('orders').select('*, products(name,unit,company)').eq('id', req.params.id).eq('buyer_id', req.user.id).maybeSingle();
  if (!data) throw new HttpError(404, 'Order not found');
  res.json(data);
}));
app.post('/api/orders/:id/utr', auth(), wrap(async (req, res) => {
  const utr = String(req.body.utr || '').trim();
  if (!/^\d{12}$/.test(utr)) throw new HttpError(400, 'Enter the 12-digit UPI reference (UTR) number from your payment');
  const { data, error } = await sb.from('orders').update({ utr, status: 'verifying' }).eq('id', req.params.id).eq('buyer_id', req.user.id).eq('status', 'pending').select().maybeSingle();
  if (error) throw new HttpError(409, 'This reference number has already been used');
  if (!data) throw new HttpError(404, 'Order not found or already submitted');
  res.json({ ok: true });
}));
app.get('/api/admin/payments', auth(['admin']), wrap(async (req, res) => {
  const { data } = await sb.from('orders').select('*, products(name,unit,company)').eq('status', 'verifying').order('created_at');
  const ids = [...new Set(data.map(o => o.buyer_id))];
  const { data: ps } = await sb.from('profiles').select('id,full_name,email,phone').in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  res.json(data.map(o => ({ ...o, buyer: ps.find(p => p.id === o.buyer_id) })));
}));
app.put('/api/admin/orders/:id/payment', auth(['admin']), wrap(async (req, res) => {
  if (req.body.approve) { const { error } = await sb.rpc('finalize_order_id', { p_id: req.params.id }); if (error) throw new HttpError(409, error.message); }
  else await sb.from('orders').update({ status: 'failed' }).eq('id', req.params.id).eq('status', 'verifying');
  res.json({ ok: true });
}));
app.get('/api/admin/products', auth(['admin']), wrap(async (req, res) =>
  res.json((await sb.from('products').select('*').eq('status', 'pending_approval')).data)));
app.put('/api/admin/products/:id/status', auth(['admin']), wrap(async (req, res) => {
  if (!['published', 'rejected'].includes(req.body.status)) throw new HttpError(400, 'Invalid status');
  await sb.from('products').update({ status: req.body.status }).eq('id', req.params.id); res.json({ ok: true });
}));
app.get('/api/admin/summary', auth(['admin']), wrap(async (req, res) => {
  const { data } = await sb.from('orders').select('total,commission_amt').eq('status', 'paid');
  res.json({ settings: await settings(), orders: data.length, commission: data.reduce((a, o) => a + Number(o.commission_amt), 0) });
}));
app.put('/api/admin/settings', auth(['admin']), wrap(async (req, res) => {
  const patch = {}; for (const k of ['regular_pct', 'bulk_pct', 'bulk_threshold', 'gst_pct', 'delivery_charge']) if (req.body[k] != null) patch[k] = Number(req.body[k]);
  await sb.from('platform_settings').update(patch).eq('id', 1); res.json(await settings());
}));

if (process.env.VERCEL !== '1') {
  app.listen(process.env.PORT || 4000, () => console.log('ANVAYA API running'));
}

export default app;