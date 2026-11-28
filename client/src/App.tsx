import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, CATS, Me, MeCtx, supabase } from './lib';
import Landing from './pages/Landing'; import Auth from './pages/Auth'; import Home, { Listing } from './pages/Market';
import Product from './pages/Product'; import Pay from './pages/Pay'; import AddProduct from './pages/AddProduct'; import Orders from './pages/Orders'; import Admin from './pages/Admin';

export default function App() {
  const [me, setMe] = useState<Me>(null); const [ready, setReady] = useState(false); const [q, setQ] = useState(''); const nav = useNavigate();
  useEffect(() => {
    const load = () => supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) { try { setMe(await api('/me')); } catch { setMe(null); } } else setMe(null); setReady(true); });
    load(); const { data: s } = supabase.auth.onAuthStateChange(() => load()); return () => s.subscription.unsubscribe();
  }, []);
  if (!ready) return <div className="p-10 text-soft">Loading…</div>;
  const guard = (el: JSX.Element, roles?: string[]) => !me ? <Navigate to="/auth" /> : roles && !roles.includes(me.role) ? <Navigate to="/market" /> : el;
  return (
    <MeCtx.Provider value={me}>
      {me && <nav className="sticky top-0 z-20 border-b border-sand/30 bg-espresso text-[#D4AF37]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <Link to="/market" className="font-display text-2xl font-bold tracking-wide text-[#D4AF37]">ANVAYA</Link>
          <Link to="/market">Home</Link>{CATS.map(c => <Link key={c} to={'/category/' + c}>{c}</Link>)}
          <form className="ml-auto flex" onSubmit={e => { e.preventDefault(); nav('/search?q=' + encodeURIComponent(q)); }}>
            <input className="input w-48" placeholder="Search inventory" value={q} onChange={e => setQ(e.target.value)} aria-label="Search inventory" /></form>
          <Link to="/orders">My Orders</Link>
          {me.role === 'seller' && <Link to="/add-product" className="font-medium text-gold">Add Product</Link>}
          {me.role === 'admin' && <Link to="/admin" className="text-gold">Admin</Link>}
          <button onClick={() => supabase.auth.signOut().then(() => nav('/'))} className="text-[#D4AF37] hover:text-cream">Log out ({me.full_name?.split(' ')[0]})</button>
        </div></nav>}
      <main>
        <Routes>
          <Route path="/" element={me ? <Navigate to="/market" /> : <Landing />} />
          <Route path="/auth" element={me ? <Navigate to="/market" /> : <Auth />} />
          <Route path="/market" element={guard(<Home />)} />
          <Route path="/category/:cat" element={guard(<Listing />)} />
          <Route path="/search" element={guard(<Listing />)} />
          <Route path="/product/:id" element={guard(<Product />)} />
          <Route path="/pay/:id" element={guard(<Pay />)} />
          <Route path="/add-product" element={guard(<AddProduct />, ['seller'])} />
          <Route path="/orders" element={guard(<Orders />)} />
          <Route path="/admin" element={guard(<Admin />, ['admin'])} />
        </Routes>
      </main>
      <footer className="mt-16 border-t border-sand/30 px-4 py-8 text-center text-sm text-soft">
        <p className="font-display text-lg text-cream">ANVAYA</p><p>The intelligence behind every exchange</p>
        <p className="mt-2">Terms · Privacy · support@anvaya.example</p></footer>
    </MeCtx.Provider>);
}
