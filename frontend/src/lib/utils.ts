const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const fetcher = async (url: string) => { const r = await fetch(`${BASE}${url}`,{credentials:'include'}); if(!r.ok) throw new Error(); return r.json(); };
export const api = async (url: string, opts?: RequestInit) => { const r = await fetch(`${BASE}${url}`,{...opts,credentials:'include',headers:{'Content-Type':'application/json',...(opts?.headers||{})}}); if(!r.ok) throw new Error(await r.text()); return r.json(); };
export const formatNumber = (n: number) => new Intl.NumberFormat('de-DE').format(n);
export function cn(...classes: (string|undefined|false|null)[]) { return classes.filter(Boolean).join(' '); }
