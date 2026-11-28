import { useState } from 'react'; import { useNavigate } from 'react-router-dom'; import { api, CATS, inr, supabase, useMe } from '../lib';
const UNITS = ['unit', 'pair', 'kilogram', 'litre', 'dozen', 'box'];
export default function AddProduct() {
  const me = useMe(); const nav = useNavigate(); const [f, setF] = useState<Record<string, string>>({ category: 'Clothing', condition: 'Surplus', unit: 'unit', min_order_qty: '1', company: me?.company || '', address: me?.address || '', phone: me?.phone || '', gstin: me?.gstin || '' });
  const [images, setImages] = useState<string[]>([]); const [bulk, setBulk] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<any>) => setF({ ...f, [k]: e.target.value });
  const inp = (k: string, l: string, type = 'text', req = false) => <label className="block text-sm">{l}<input className="input mt-1" type={type} required={req} value={f[k] || ''} onChange={set(k)} /></label>;
  async function upload(files: FileList | null) {
    if (!files) return; setBusy(true); const out = [...images];
    for (const file of Array.from(files).slice(0, 5 - images.length)) {
      if (!file.type.startsWith('image/') || file.size > 5e6) { setErr('Images only, up to 5 MB each'); continue; }
      const path = `${me!.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.]/g, '_')}`;
      const { error } = await supabase.storage.from('product-images').upload(path, file); if (error) { setErr(error.message); continue; }
      out.push(supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl);
    } setImages(out); setBusy(false);
  }
  async function save(publish: boolean) {
    setBusy(true); setErr('');
    try { await api('/products', { method: 'POST', body: { ...f, images, publish, bulk_threshold: bulk ? f.bulk_threshold : null } }); nav('/orders'); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (<form className="mx-auto max-w-3xl space-y-6 px-4 py-8" onSubmit={e => { e.preventDefault(); save(true); }}>
    <h1 className="text-3xl">Add product</h1>
    <fieldset className="card grid gap-3 p-5 sm:grid-cols-2"><legend className="px-2 text-cream">Product</legend>
      {inp('name', 'Product name', 'text', true)}
      <label className="text-sm">Category<select className="input mt-1" value={f.category} onChange={set('category')}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="text-sm">Condition<select className="input mt-1" value={f.condition} onChange={set('condition')}>{['New', 'Unused', 'Surplus', 'Slightly Damaged', 'Other'].map(c => <option key={c}>{c}</option>)}</select></label>
      {inp('quantity', 'Quantity available', 'number', true)}
      <label className="text-sm sm:col-span-2">Description<textarea className="input mt-1" rows={4} value={f.description || ''} onChange={set('description')} required /></label>
      <div className="sm:col-span-2"><p className="text-sm">Images (1–5)</p><input type="file" accept="image/*" multiple onChange={e => upload(e.target.files)} />
        <div className="mt-2 flex gap-2">{images.map(u => <img key={u} src={u} alt="" className="h-16 w-16 rounded object-cover" />)}</div></div></fieldset>
    <fieldset className="card grid gap-3 p-5 sm:grid-cols-2"><legend className="px-2 text-cream">Pricing and orders</legend>
      {inp('price', 'Price (₹)', 'number', true)}
      <label className="text-sm">Sold per<input list="units" className="input mt-1" value={f.unit} onChange={set('unit')} /><datalist id="units">{UNITS.map(u => <option key={u} value={u} />)}</datalist></label>
      {inp('min_order_qty', 'Minimum order quantity', 'number', true)}
      <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={bulk} onChange={e => setBulk(e.target.checked)} />Set my own bulk threshold</label>
      {bulk && inp('bulk_threshold', 'Bulk threshold (units)', 'number')}
      <p className="text-cream sm:col-span-2">Buyers will see: {f.price ? inr(Number(f.price)) : '₹—'} per {f.unit}</p></fieldset>
    <fieldset className="card grid gap-3 p-5 sm:grid-cols-2"><legend className="px-2 text-cream">Business and location</legend>
      {inp('company', 'Company name', 'text', true)}{inp('contact_name', 'Contact person')}{inp('phone', 'Phone', 'tel')}{inp('email', 'Email', 'email')}
      {inp('address', 'Warehouse address')}{inp('city', 'City', 'text', true)}{inp('state', 'State')}{inp('pincode', 'PIN code')}{inp('gstin', 'GSTIN (optional)')}</fieldset>
    <fieldset className="card grid gap-3 p-5 sm:grid-cols-2"><legend className="px-2 text-cream">Additional</legend>
      {inp('mfg_date', 'Manufacturing date', 'date')}{inp('expiry_date', 'Expiry date', 'date')}
      <div className="sm:col-span-2">{inp('liquidation_reason', 'Reason for liquidation')}</div></fieldset>
    {err && <p role="alert" className="rounded bg-espresso p-2 text-cream">{err}</p>}
    <div className="flex gap-3"><button type="button" className="btn-ghost" disabled={busy} onClick={() => save(false)}>Save as Draft</button><button className="btn" disabled={busy}>Publish Product</button></div>
    <p className="text-sm text-soft">Published listings go to admin approval before buyers can see them.</p></form>);
}
