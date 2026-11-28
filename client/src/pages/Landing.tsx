import { Link } from 'react-router-dom'; import { IMG } from '../lib';
export default function Landing() {
  return (<div className="min-h-screen">
    <header className="bg-espresso"><div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
      <span className="font-display text-2xl font-bold text-cream">ANVAYA</span>
      <Link to="/auth" className="text-cream underline">Log in</Link></div></header>
    <section className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-2 md:items-center">
      <div>
        <h1 className="text-5xl font-bold leading-tight md:text-6xl">Give excess inventory a second life.</h1>
        <p className="mt-2 font-display text-xl italic text-rose">The intelligence behind every exchange</p>
        <p className="mt-5 max-w-md text-lg">Discover quality surplus stock directly from manufacturers, wholesalers and suppliers.</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link className="btn" to="/auth?role=buyer">Continue as Buyer</Link>
          <Link className="btn-ghost" to="/auth?role=seller">Continue as Seller</Link></div>
        <p className="mt-6 text-sm text-soft">Pay the product price plus a 5% platform fee, or 2% on orders of 50+ units.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(IMG).map(([k, v], i) => <figure key={k} className={'overflow-hidden rounded-lg border border-sand/40 ' + (i % 2 ? 'mt-8' : '')}>
          <img src={v} alt={k} className="h-56 w-full object-cover" loading="lazy" /><figcaption className="bg-espresso px-3 py-2 text-cream">{k}</figcaption></figure>)}
      </div></section>
    <section className="bg-espresso px-6 py-12"><div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-3">
      {[['Sellers list stock', 'Factories and wholesalers publish surplus with price, unit and minimum order.'],
        ['Buyers pay directly', 'Choose a quantity, see the full breakdown, pay online. No negotiation loop.'],
        ['Orders are fulfilled', 'Stock updates the moment payment is verified, and the seller ships from their dashboard.']]
        .map(([t, d]) => <div key={t}><h3 className="text-xl">{t}</h3><p className="mt-1">{d}</p></div>)}</div></section>
  </div>);
}
