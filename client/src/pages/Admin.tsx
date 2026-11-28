import { useEffect, useState } from 'react'; import { api, inr } from '../lib';
export default function Admin() {
  const [pending, setPending] = useState<any[]>([]); const [pays, setPays] = useState<any[]>([]); const [s, setS] = useState<any>(null); const [sum, setSum] = useState<any>(null); const [ok, setOk] = useState('');
  const load = () => { api('/admin/products').then(setPending); api('/admin/payments').then(setPays); api('/admin/summary').then(d => { setSum(d); setS(d.settings); }); }; useEffect(load, []);
  const decide = (id: string, status: string) => api(`/admin/products/${id}/status`, { method: 'PUT', body: { status } }).then(load);
  const verify = (id: string, approve: boolean) => api(`/admin/orders/${id}/payment`, { method: 'PUT', body: { approve } }).then(load).catch(e => alert(e.message));
  return (<div className="mx-auto max-w-5xl space-y-8 px-4 py-8"><h1 className="text-3xl">Admin</h1>
    {sum && <p className="card p-4">Paid orders: <b className="text-cream">{sum.orders}</b> · Commission earned: <b className="text-cream">{inr(sum.commission)}</b></p>}
    <section><h2 className="mb-3 text-2xl">Payments to verify</h2>
      {!pays.length ? <p className="card p-6">No payments waiting. Orders appear here after a buyer submits their UTR.</p> : pays.map(o => <div key={o.id} className="card mb-3 flex flex-wrap items-center gap-3 p-4">
        <div className="mr-auto"><p className="text-cream">{o.products?.name} × {o.qty} — <b>{inr(o.total)}</b></p>
          <p className="text-sm">UTR {o.utr} · Buyer {o.buyer?.full_name} ({o.buyer?.phone || o.buyer?.email}) · Note ANV-{o.id.slice(0, 8).toUpperCase()}</p>
          <p className="text-xs">Match the UTR and exact amount in your GPay history before approving.</p></div>
        <button className="btn" onClick={() => verify(o.id, true)}>Payment received</button><button className="btn-ghost" onClick={() => verify(o.id, false)}>Not received</button></div>)}</section>
    <section><h2 className="mb-3 text-2xl">Listings awaiting approval</h2>
      {!pending.length ? <p className="card p-6">Nothing waiting for review.</p> : pending.map(p => <div key={p.id} className="card mb-3 flex flex-wrap items-center gap-3 p-4">
        <span className="mr-auto">{p.name} — {p.company} — {inr(p.price)}/{p.unit} — {p.quantity} in stock</span>
        <button className="btn" onClick={() => decide(p.id, 'published')}>Approve</button><button className="btn-ghost" onClick={() => decide(p.id, 'rejected')}>Reject</button></div>)}</section>
    {s && <section><h2 className="mb-3 text-2xl">Commission settings</h2><div className="card grid gap-3 p-5 sm:grid-cols-3">
      {[['regular_pct', 'Regular commission %'], ['bulk_pct', 'Bulk commission %'], ['bulk_threshold', 'Bulk threshold (units)'], ['gst_pct', 'GST % on commission'], ['delivery_charge', 'Delivery charge ₹']].map(([k, l]) =>
        <label key={k} className="text-sm">{l}<input className="input mt-1" type="number" value={s[k]} onChange={e => setS({ ...s, [k]: e.target.value })} /></label>)}
      <button className="btn self-end" onClick={() => api('/admin/settings', { method: 'PUT', body: s }).then(() => setOk('Settings saved'))}>Save settings</button>{ok && <p>{ok}</p>}</div></section>}
  </div>);
}
