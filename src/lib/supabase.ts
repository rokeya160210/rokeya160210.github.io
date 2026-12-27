import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
export const isConfigured = Boolean(SUPABASE_URL && KEY);

let visitor: SupabaseClient | undefined;
let admin: SupabaseClient | undefined;

function check() {
  if (!isConfigured) throw new Error('The website is not connected to its database yet.');
}

/** Used by the public pages. Never signed in, so it sees exactly what visitors see. */
export function visitorDb() {
  check();
  return (visitor ??= createClient(SUPABASE_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'portfolio-visitor' } }));
}

/** Used by the dashboard. Row Level Security decides what the signed-in account may do. */
export function adminDb() {
  check();
  // detectSessionInUrl is off because HashRouter owns the "#": see handleAuthLink.
  return (admin ??= createClient(SUPABASE_URL, KEY, { auth: { detectSessionInUrl: false, storageKey: 'portfolio-admin' } }));
}

/**
 * Password-reset emails return to ".../#access_token=…&type=recovery". HashRouter would
 * read that as a page name, so it is handled first and replaced by a real route.
 */
export async function handleAuthLink() {
  const hash = location.hash.replace(/^#\/?/, '');
  if (!/(^|&)(access_token|error_code|error_description)=/.test(hash)) return;
  const q = new URLSearchParams(hash);
  let route = '#/admin/login?link=expired';
  const access_token = q.get('access_token');
  const refresh_token = q.get('refresh_token');
  if (access_token && refresh_token && isConfigured) {
    const { error } = await adminDb().auth.setSession({ access_token, refresh_token });
    if (!error) route = '#/admin/reset-password';
  }
  history.replaceState(null, '', location.pathname + route);
}
