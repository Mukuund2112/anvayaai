import { useEffect, useState } from 'react'; import { Link } from 'react-router-dom'; import { api, inr, useMe } from '../lib';
export default function Orders() {
  const me = useMe(); const [tab, setTab] = useState('buyer'); const [rows, setRows] = useState<any[]>([]); const [mine, setMine] = useState<any[]>([]);
  const load = () => api('/orders?as=' + tab).then(setRows);
  useEffect(() => { load(); }, [tab]); useEffect(() => { if (me?.role === 'seller') api('/my/products').then(setMine); }, []);
  const setF = (id: string, fulfilment: string) => api(`/orders/${id}/fulfilment`, { method: 'PUT', body: { fulfilment } }).then(load);
  const upd = (id: string, k: string, v: string) => api('/products/' + id, { method: 'PUT', body: { [k]: v } }).then(() => api('/my/products').then(setMine));
  return (<div className="mx-auto max-w-5xl space-y-6 px-4 py-8"><h1 className="text-3xl">My Orders</h1>
    {me?.role === 'seller' && <div className="flex gap-2"><button className={tab === 'buyer' ? 'btn' : 'btn-ghost'} onClick={() => setTab('buyer')}>Purchases</button><button className={tab === 'seller' ? 'btn' : 'btn-ghost'} onClick={() => setTab('seller')}>Incoming orders</button></div>}
    {!rows.length ? <p className="card p-6">No orders yet. Browse the marketplace to place your first one.</p> :
      <div className="space-y-3">{rows.map(o => <div key={o.id} className="card flex flex-wrap items-center gap-4 p-4">
        <div className="mr-auto"><p className="font-display text-lg text-cream">{o.products?.name}</p><p className="text-sm">{o.qty} {o.products?.unit} · {new Date(o.created_at).toLocaleDateString('en-IN')} · Payment: {o.status}</p>
          <p className="text-sm">Subtotal {inr(o.subtotal)} + commission {inr(o.commission_amt)} ({o.commission_pct}%)</p></div>
        <p className="text-lg font-bold text-cream">{inr(o.total)}</p>
        {tab === 'seller' && o.status === 'paid' ? <select className="input w-36" value={o.fulfilment} onChange={e => setF(o.id, e.target.value)}>{['new', 'accepted', 'packed', 'shipped', 'delivered', 'rejected'].map(s => <option key={s}>{s}</option>)}</select> : o.status === 'pending' ? <Link className="btn" to={'/pay/' + o.id}>Pay now</Link> : <span className="rounded bg-espresso px-2 py-1 text-sm">{o.status === 'verifying' ? 'Payment being checked' : o.fulfilment}</span>}</div>)}</div>}
    {me?.role === 'seller' && <><h2 className="text-2xl">My products</h2>
      {!mine.length ? <p className="card p-6">You haven’t listed anything yet. Use Add Product to list your first batch.</p> :
        <div className="space-y-3">{mine.map(p => <div key={p.id} className="card flex flex-wrap items-center gap-3 p-4"><span className="mr-auto">{p.name} <span className="rounded bg-espresso px-2 text-sm">{p.status.replace('_', ' ')}</span></span>
          <label className="text-sm">Price <input className="input w-24" defaultValue={p.price} onBlur={e => upd(p.id, 'price', e.target.value)} /></label>
          <label className="text-sm">Qty <input className="input w-24" defaultValue={p.quantity} onBlur={e => upd(p.id, 'quantity', e.target.value)} /></label></div>)}</div>}</>}
  </div>);
}
