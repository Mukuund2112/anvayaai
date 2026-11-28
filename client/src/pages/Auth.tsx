import { useState } from 'react'; import { useSearchParams } from 'react-router-dom'; import { supabase } from '../lib';
export default function Auth() {
  const [sp] = useSearchParams(); const [role, setRole] = useState(sp.get('role') === 'seller' ? 'seller' : 'buyer');
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login'); const [f, setF] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      if (mode === 'forgot') { const { error } = await supabase.auth.resetPasswordForEmail(f.email); if (error) throw error; setMsg('Check your email for the reset link.'); }
      else if (mode === 'login') { const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password }); if (error) throw error; }
      else {
        if (role === 'seller' && !f.company) throw new Error('Company name is required for sellers');
        const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.password,
          options: { data: { role, full_name: f.full_name, phone: f.phone, company: f.company, address: f.address, gstin: f.gstin } } });
        if (error) throw error; if (!data.session) setMsg('Account created. Verify your email, then log in.');
      }
    } catch (err) { setMsg((err as Error).message); } finally { setBusy(false); }
  }
  const field = (k: string, label: string, type = 'text', req = true) =>
    <label className="block text-sm">{label}<input className="input mt-1" type={type} required={req} value={f[k] || ''} onChange={set(k)} /></label>;
  return (<div className="mx-auto max-w-md px-4 py-12"><h1 className="mb-1 text-3xl">ANVAYA</h1>
    <p className="mb-6 text-soft">{mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create your account' : 'Reset password'}</p>
    <form onSubmit={submit} className="card space-y-3 p-5">
      {mode === 'signup' && <div className="flex gap-2">{['buyer', 'seller'].map(r =>
        <button type="button" key={r} onClick={() => setRole(r)} className={(role === r ? 'btn' : 'btn-ghost') + ' flex-1'}>{r === 'buyer' ? 'Buyer' : 'Seller'}</button>)}</div>}
      {mode === 'signup' && <>{field('full_name', 'Full name')}{field('phone', 'Phone number', 'tel')}
        {field('company', role === 'seller' ? 'Company name' : 'Company name (optional)', 'text', role === 'seller')}
        {field('address', 'Business address')}{field('gstin', 'GSTIN (optional)', 'text', false)}</>}
      {field('email', 'Email', 'email')}{mode !== 'forgot' && field('password', 'Password', 'password')}
      {msg && <p role="alert" className="rounded bg-espresso p-2 text-sm text-cream">{msg}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'signup' ? 'Sign up' : 'Send reset link'}</button>
      <button type="button" className="btn-ghost w-full" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google' })}>Continue with Google</button>
    </form>
    <div className="mt-4 flex justify-between text-sm">
      <button className="underline" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'New here? Sign up' : 'Back to log in'}</button>
      {mode === 'login' && <button className="underline" onClick={() => setMode('forgot')}>Forgot password?</button>}</div></div>);
}
