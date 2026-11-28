import { useEffect, useState } from 'react'; import { Link, useParams, useSearchParams } from 'react-router-dom'; import { api, CATS, IMG, inr } from '../lib';
type P = { id: string; name: string; category: string; company: string; price: number; unit: string; quantity: number; city: string; condition: string; images: string[]; bulk_threshold: number };
export function Card({ p }: { p: P }) {
  return (<div className="card overflow-hidden">
    <img src={p.images?.[0] || IMG[p.category]} alt={p.name} className="h-44 w-full object-cover" loading="lazy" />
    <div className="space-y-1 p-4"><h3 className="text-lg">{p.name}</h3>
      <p className="text-sm text-cream/80">{p.category} · {p.company} · {p.city}</p>
      <p className="text-xl font-bold text-cream">{inr(p.price)} <span className="text-sm font-normal">per {p.unit}</span></p>
      <p className="text-sm">{p.quantity.toLocaleString('en-IN')} {p.unit} available · {p.condition}</p>
      <p className="text-xs text-cream/80">Bulk rate from {p.bulk_threshold} {p.unit}</p>
      <Link className="btn mt-2 w-full" to={'/product/' + p.id}>View Details</Link></div></div>);
}
function Grid({ items, loading }: { items: P[]; loading: boolean }) {
  if (loading) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map(i => <div key={i} className="card h-80 animate-pulse" />)}</div>;
  if (!items.length) return <p className="card p-6">No inventory here yet. Check another category or clear your filters.</p>;
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{items.map(p => <Card key={p.id} p={p} />)}</div>;
}
export default function Home() {
  const [items, setItems] = useState<P[]>([]); const [l, setL] = useState(true);
  useEffect(() => { api('/products').then(setItems).finally(() => setL(false)); }, []);
  return (<div className="mx-auto max-w-7xl space-y-12 px-4 py-8">
    <section className="relative overflow-hidden rounded-lg border border-sand/40">
      <img src={IMG.Clothing} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="relative p-10 md:p-16"><h1 className="text-4xl md:text-5xl">The intelligence behind every exchange</h1>
        <p className="mt-2 text-lg">Directly sourced from manufacturers and wholesalers.</p></div></section>
    <section><h2 className="mb-4 text-2xl">Browse by category</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{CATS.map(c =>
        <Link key={c} to={'/category/' + c} className="relative block h-40 overflow-hidden rounded-lg border border-sand/40">
          <img src={IMG[c]} alt="" className="h-full w-full object-cover" /><span className="absolute inset-x-0 bottom-0 bg-espresso/85 px-4 py-2 font-display text-xl text-cream">{c}</span></Link>)}</div></section>
    <section><h2 className="mb-4 text-2xl">Recently added</h2><Grid items={items.slice(0, 8)} loading={l} /></section>
    <section><h2 className="mb-4 text-2xl">Bulk purchase opportunities</h2>
      <p className="mb-3">Order 50 or more units and the platform fee drops from 5% to 2%.</p><Grid items={items.slice(0, 4)} loading={l} /></section>
  </div>);
}
export function Listing() {
  const { cat } = useParams(); const [sp] = useSearchParams(); const q = sp.get('q') || '';
  const [sort, setSort] = useState(''); const [city, setCity] = useState(''); const [items, setItems] = useState<P[]>([]); const [l, setL] = useState(true);
  useEffect(() => { setL(true); const p = new URLSearchParams({ ...(cat ? { category: cat } : {}), ...(q ? { q } : {}), ...(sort ? { sort } : {}), ...(city ? { city } : {}) });
    api('/products?' + p).then(setItems).finally(() => setL(false)); }, [cat, q, sort, city]);
  return (<div className="mx-auto max-w-7xl px-4 py-8"><div className="mb-5 flex flex-wrap items-end gap-3">
    <h1 className="mr-auto text-3xl">{cat || `Results for “${q}”`}</h1>
    <input className="input w-40" placeholder="Location" value={city} onChange={e => setCity(e.target.value)} aria-label="Filter by location" />
    <select className="input w-48" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort"><option value="">Recently added</option><option value="low">Lowest price</option><option value="high">Highest price</option><option value="qty">Most available</option></select></div>
    <Grid items={items} loading={l} /></div>);
}
