import { useEffect, useState } from 'react'; import { useNavigate, useParams } from 'react-router-dom'; import { api, IMG, inr } from '../lib';
const loadRzp = () => new Promise<void>((ok, no) => { if ((window as any).Razorpay) return ok(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => ok(); s.onerror = () => no(); document.body.appendChild(s); });
export default function Product() {
  const { id } = useParams(); const nav = useNavigate(); const [p, setP] = useState<any>(null); const [qty, setQty] = useState(''); const [qt, setQt] = useState<any>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [img, setImg] = useState(0);
  useEffect(() => { api('/products/' + id).then(d => { setP(d); setQty(String(d.min_order_qty)); }).catch(e => setErr(e.message)); }, [id]);
  useEffect(() => { if (!p || !qty) return; const t = setTimeout(() => api('/quote', { method: 'POST', body: { product_id: id, qty: Number(qty) } }).then(q => { setQt(q); setErr(''); }).catch(e => { setQt(null); setErr(e.message); }), 300); return () => clearTimeout(t); }, [qty, p]);
  async function pay() {
    setBusy(true); setErr('');
    try {
      const o = await api('/checkout', { method: 'POST', body: { product_id: id, qty: Number(qty) } });
      if (o.manual) { nav('/pay/' + o.order_id); return; }
      await loadRzp();
      new (window as any).Razorpay({ key: o.key, amount: o.amount, currency: 'INR', name: 'ANVAYA', order_id: o.rzp_order_id,
        handler: async (r: any) => { try { await api('/payment/verify', { method: 'POST', body: r }); nav('/orders'); } catch (e) { setErr((e as Error).message); } },
        modal: { ondismiss: () => setBusy(false) } }).open();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  if (!p) return <p className="p-10">{err || 'Loading…'}</p>;
  const row = (l: string, v: string, b = false) => <div className={'flex justify-between py-1 ' + (b ? 'border-t border-sand/50 pt-2 text-lg font-bold text-cream' : '')}><span>{l}</span><span>{v}</span></div>;
  const imgs: string[] = p.images?.length ? p.images : [IMG[p.category]];
  return (<div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-2">
    <div><img src={imgs[img]} alt={p.name} className="h-96 w-full rounded-lg border border-sand/40 object-cover" />
      <div className="mt-2 flex gap-2">{imgs.map((u, i) => <button key={u} onClick={() => setImg(i)} aria-label={'Image ' + (i + 1)}><img src={u} alt="" className="h-16 w-16 rounded object-cover" /></button>)}</div>
      <h2 className="mt-6 text-xl">About this stock</h2><p className="mt-1 whitespace-pre-line">{p.description}</p>
      {p.liquidation_reason && <p className="mt-2 text-sm">Reason for liquidation: {p.liquidation_reason}</p>}</div>
    <div className="space-y-4"><h1 className="text-3xl">{p.name}</h1>
      <p>{p.category} · {p.condition} · Sold by {p.company}, {p.city}, {p.state}</p>
      <p className="text-3xl font-bold text-cream">{inr(p.price)} <span className="text-base font-normal">per {p.unit}</span></p>
      <p>{p.quantity.toLocaleString('en-IN')} {p.unit} available · Minimum order {p.min_order_qty}{p.expiry_date && ` · Expires ${p.expiry_date}`}{p.mfg_date && ` · Made ${p.mfg_date}`}</p>
      <label className="block">Quantity ({p.unit})<input className="input mt-1 w-40" type="number" min={p.min_order_qty} max={p.quantity} value={qty} onChange={e => setQty(e.target.value)} /></label>
      {err && <p role="alert" className="rounded bg-espresso p-2 text-cream">{err}</p>}
      {qt && <div className="card p-5" id="quotation"><h3 className="mb-2 text-lg">Quotation {qt.quote_id}</h3>
        {row('Product subtotal', inr(qt.subtotal))}{row(`Platform commission (${qt.pct}%${qt.isBulk ? ', bulk' : ''})`, inr(qt.commission))}
        {row('Taxes', inr(qt.tax))}{row('Delivery', inr(qt.delivery))}{row('Total payable', inr(qt.total), true)}
        <p className="mt-2 text-xs">Valid until {new Date(qt.valid_until).toLocaleString('en-IN')}. The final amount is confirmed by the server at checkout.</p>
        <div className="no-print mt-4 flex gap-3"><button className="btn flex-1" disabled={busy} onClick={pay}>Generate Quotation &amp; Proceed to Payment</button>
          <button className="btn-ghost" onClick={() => window.print()}>Download PDF</button></div></div>}
    </div></div>);
}
