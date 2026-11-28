import { useEffect, useState } from 'react'; import { useNavigate, useParams } from 'react-router-dom'; import { api, inr } from '../lib';
export default function Pay() {
  const { id } = useParams(); const nav = useNavigate(); const [o, setO] = useState<any>(null); const [cfg, setCfg] = useState<any>(null);
  const [utr, setUtr] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState('');
  useEffect(() => { api('/orders/' + id).then(setO).catch(e => setErr(e.message)); api('/payment/config').then(setCfg).catch(() => {}); }, [id]);
  if (!o || !cfg) return <p className="p-10">{err || 'Loading…'}</p>;
  if (o.status !== 'pending') return <div className="mx-auto max-w-xl p-10"><p className="card p-6">This order is {o.status === 'verifying' ? 'waiting for payment verification' : o.status}. Check My Orders for updates.</p></div>;
  const note = 'ANV-' + o.id.slice(0, 8).toUpperCase();
  const link = `upi://pay?pa=${cfg.upi.id}&pn=${encodeURIComponent(cfg.upi.name)}&am=${o.total}&cu=INR&tn=${note}`;
  const copy = (k: string, v: string) => { navigator.clipboard?.writeText(v); setCopied(k); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api(`/orders/${id}/utr`, { method: 'POST', body: { utr } }); nav('/orders'); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (<div className="mx-auto grid max-w-4xl gap-8 px-4 py-8 md:grid-cols-2">
    <div className="card p-5"><h1 className="text-2xl">Pay {inr(o.total)}</h1>
      <p className="mt-1 text-sm">{o.products?.name} × {o.qty} · product {inr(o.subtotal)} + commission {inr(o.commission_amt)}</p>
      <img src="/gpay-qr.png" alt="UPI QR code" className="mx-auto mt-4 w-56 rounded bg-white p-2" />
      <p className="mt-3 text-center text-sm">Scan with any UPI app, or pay to:</p>
      <div className="mt-2 space-y-2 text-sm">
        <button className="btn-ghost w-full" onClick={() => copy('upi', cfg.upi.id)}>UPI ID: {cfg.upi.id} {copied === 'upi' && '(copied)'}</button>
        <p className="text-center">GPay number: {cfg.upi.phone} · Name: {cfg.upi.name}</p>
        <a className="btn w-full" href={link}>Open my UPI app (amount filled in)</a></div>
      <p className="mt-3 text-xs">Pay exactly {inr(o.total)} and add the note <b className="text-cream">{note}</b> if your app allows it.</p></div>
    <form onSubmit={submit} className="card space-y-3 p-5"><h2 className="text-xl">After you pay</h2>
      <p className="text-sm">Enter the 12-digit UPI reference (UTR) shown in your payment app. We check it against our account and then confirm your order.</p>
      <label className="block text-sm">UTR / reference number<input className="input mt-1" inputMode="numeric" maxLength={12} required value={utr} onChange={e => setUtr(e.target.value.replace(/\D/g, ''))} placeholder="12 digits" /></label>
      {err && <p role="alert" className="rounded bg-espresso p-2 text-cream">{err}</p>}
      <button className="btn w-full" disabled={busy || utr.length !== 12}>I have paid — submit</button>
      <p className="text-xs">You can come back to this page from My Orders.</p></form></div>);
}
