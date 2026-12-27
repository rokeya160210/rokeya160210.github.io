// Shared by the tests. They create and delete data: run them against a LOCAL Supabase only.
import { createClient } from '@supabase/supabase-js';
export const URL_ = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';
export const KEY = process.env.TEST_PUBLISHABLE_KEY;
const SECRET = process.env.TEST_SECRET_KEY;
if (!KEY || !SECRET) { console.error('Set TEST_PUBLISHABLE_KEY and TEST_SECRET_KEY (see docs/TESTING.md).'); process.exit(1); }
if (!/127\.0\.0\.1|localhost/.test(URL_)) { console.error('Refusing to test against a live project.'); process.exit(1); }
const plain = { auth: { persistSession: false, autoRefreshToken: false } };
export const root = createClient(URL_, SECRET, plain);
export const client = () => createClient(URL_, KEY, plain);
export const ADMIN = { email: 'admin@example.test', password: 'local-test-password-1' };
export const OTHER = { email: 'other@example.test', password: 'local-test-password-2' };

export async function users() {
  const { data } = await root.auth.admin.listUsers();
  for (const u of data.users) if (u.email.endsWith('@example.test')) await root.auth.admin.deleteUser(u.id);
  const make = async (u, extra) => { const r = await root.auth.admin.createUser({ ...u, email_confirm: true, ...extra }); if (r.error) throw r.error; return r.data.user.id; };
  // The other account claims to be an admin in user_metadata, which must not help.
  return { adminId: await make(ADMIN), otherId: await make(OTHER, { user_metadata: { role: 'admin', is_admin: true } }) };
}
let failed = 0, passed = 0;
export function test(name, ok, detail = '') { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); }
export function finish() { console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0); }
