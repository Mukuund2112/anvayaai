import { createClient } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
const API = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:4000');
export async function api(path: string, opts: { method?: string; body?: unknown } = {}) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(API + '/api' + path, { method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(data.session ? { Authorization: 'Bearer ' + data.session.access_token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
export const inr = (n: number) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const CATS = ['Clothing', 'Footwear', 'Perfumes', 'Accessories'];
export const IMG: Record<string, string> = {
  Clothing: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=70',
  Footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=70',
  Perfumes: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&q=70',
  Accessories: 'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=70' };
export type Me = { id: string; role: 'buyer' | 'seller' | 'admin'; full_name: string; company?: string; address?: string; phone?: string; gstin?: string } | null;
export const MeCtx = createContext<Me>(null);
export const useMe = () => useContext(MeCtx);
