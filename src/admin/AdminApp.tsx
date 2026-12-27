import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { FileDb } from '../lib/files';
import { adminDb, isConfigured } from '../lib/supabase';
import { Icon } from '../public/ui';
import { entities, singletons } from './entities';
import { FeedbackProvider, useFeedback, useTitle } from './feedback';
import { AccountPage, CvPage, EditPage, ListPage, MessagesPage, NewPassword, Overview, SingletonEditor } from './pages';
import { Preview } from './Preview';
import { StoreProvider, useAdmin } from './store';

function Card({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-mist px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-line bg-white p-6 sm:p-8"><h1 className="mb-5 text-2xl font-semibold">{title}</h1>{children}</div>
    </main>
  );
}

function Login() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get('link') === 'expired' ? 'That link has expired or was already used. Ask for a new one below.' : '');
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    const auth = adminDb().auth;
    const { error: failed } = mode === 'login'
      ? await auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) })
      : await auth.resetPasswordForEmail(String(f.get('email')).trim(), { redirectTo: location.origin + location.pathname });
    setBusy(false);
    if (failed?.status === 429) setError('Too many attempts. Please wait a few minutes.');
    else if (failed && (failed.status ?? 0) >= 400) setError(mode === 'login' ? 'The email or password is not correct.' : 'The email could not be sent. Please try again later.');
    else if (failed) setError('The server could not be reached. Check your connection. If this continues, the Supabase project may be paused.');
    else if (mode === 'reset') setSent(true);
  }
  return (
    <Card title={mode === 'login' ? 'Admin login' : 'Reset password'}>
      {sent ? <p role="status">If this address belongs to the administrator, an email with a link is on its way. Check the spam folder too.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block"><span className="field-label">Email</span><input className="input" type="email" name="email" autoComplete="username" required /></label>
          {mode === 'login' && <label className="block"><span className="field-label">Password</span><input className="input" type="password" name="password" autoComplete="current-password" required /></label>}
          {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Send reset link'}</button>
        </form>
      )}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button type="button" className="btn btn-quiet -ml-4" onClick={() => { setMode(mode === 'login' ? 'reset' : 'login'); setError(''); setSent(false); }}>{mode === 'login' ? 'Forgot password?' : 'Back to login'}</button>
        <a className="btn btn-quiet -mr-4" href="#/">View website</a>
      </div>
    </Card>
  );
}

const groups: { name: string; items: [string, string][] }[] = [
  { name: 'You', items: [['profile', 'Profile information'], ['about', 'About me'], ['cv', 'CV'], ['links', 'Academic profile links'], ['contact', 'Contact information']] },
  { name: 'Content', items: entities.filter((e) => !['links', 'sections'].includes(e.path)).map((e) => [e.path, e.many]) },
  { name: 'Website', items: [['messages', 'Messages'], ['sections', 'Page sections'], ['settings', 'Website settings'], ['account', 'Account and backup']] },
];

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const { ready, error, reload, messages } = useAdmin();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const unread = messages.filter((m) => !m.is_read).length;
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);

  if (!ready) {
    return error
      ? <Card title="The dashboard could not be loaded"><p role="alert">{error}</p><div className="mt-5 flex gap-2"><button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button><button type="button" className="btn btn-quiet" onClick={onSignOut}>Sign out</button></div></Card>
      : <p role="status" className="p-10 text-center">Loading the dashboard…</p>;
  }
  if (pathname === '/admin/preview') return <Preview />;

  const item = (to: string, label: string, end = false) => (
    <NavLink key={to} to={to} end={end} className="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-[15px] text-navy-100 hover:bg-navy-800 aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-navy-900">
      {label}{to === '/admin/messages' && unread > 0 && <span className="rounded-full bg-gold-500 px-2 text-xs font-bold text-navy-950">{unread}<span className="sr-only"> new</span></span>}
    </NavLink>
  );
  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      {open && <div className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside id="admin-menu" className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] overflow-y-auto bg-navy-900 p-4 lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-auto ${open ? 'block' : 'hidden'}`}>
        <div className="flex items-center justify-between"><p className="px-3 text-lg font-semibold text-white">Dashboard</p><button type="button" className="btn-icon text-white hover:bg-navy-800 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><Icon name="close" /></button></div>
        <nav aria-label="Dashboard" className="mt-3">
          {item('/admin', 'Overview', true)}
          {groups.map((g) => <div key={g.name} className="mt-5"><p className="mb-1 px-3 text-sm font-semibold text-gold-500">{g.name}</p>{g.items.map(([to, label]) => item(`/admin/${to}`, label))}</div>)}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-1 border-b border-line bg-white px-3 sm:px-6">
          <button type="button" className="btn-icon lg:hidden" aria-expanded={open} aria-controls="admin-menu" aria-label="Open menu" onClick={() => setOpen(true)}><Icon name="menu" className="size-6" /></button>
          <div className="ml-auto flex items-center">
            <Link className="btn btn-quiet" to="/admin/preview">Preview</Link>
            <a className="btn btn-quiet" href="#/" target="_blank" rel="noopener">Website</a>
            <button type="button" className="btn btn-quiet" onClick={onSignOut}>Sign out</button>
          </div>
        </header>
        <main ref={main} className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {error && <p role="alert" className="mb-4 rounded-lg border border-red-700 bg-red-50 p-4 text-red-900">{error}</p>}
          <Routes>
            <Route index element={<Overview />} />
            {entities.map((e) => <Route key={e.path} path={e.path} element={<ListPage key={e.path} entity={e} />} />)}
            {entities.map((e) => <Route key={e.path} path={`${e.path}/:id`} element={<EditPage key={e.path} entity={e} />} />)}
            {singletons.map((s) => <Route key={s.path} path={s.path} element={<SingletonEditor key={s.path} page={s} />} />)}
            <Route path="cv" element={<CvPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Gate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [allowed, setAllowed] = useState<boolean | 'error' | null>(null);
  const { toast, setDirty } = useFeedback();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const userId = session?.user.id;

  useEffect(() => {
    const { data } = adminDb().auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  // The database decides who is an administrator. This check only chooses which screen to show.
  const verify = useCallback(() => {
    setAllowed(null);
    if (userId) void adminDb().rpc('is_admin').then(({ data, error }) => setAllowed(error ? 'error' : data === true));
  }, [userId]);
  useEffect(verify, [verify]);
  const signOut = useCallback(async () => { setDirty(false); await adminDb().auth.signOut({ scope: 'local' }); nav('/admin/login', { replace: true }); }, [nav, setDirty]);

  if (session === undefined) return <p role="status" className="p-10 text-center">Loading…</p>;
  if (!session) return pathname === '/admin/login' ? <Login /> : <Navigate to="/admin/login" replace />;
  if (pathname === '/admin/reset-password') {
    return <Card title="Choose a new password"><NewPassword onSave={async (password) => {
      const { error } = await adminDb().auth.updateUser({ password });
      if (error) throw new Error(error.code === 'same_password' ? 'Choose a password you have not used before.' : 'The password could not be saved. Ask for a new link and try again.');
      toast('Password changed.'); nav('/admin', { replace: true });
    }} /></Card>;
  }
  if (allowed === null) return <p role="status" className="p-10 text-center">Checking your account…</p>;
  if (allowed === 'error') return <Card title="The server could not be reached"><p role="alert">Check your internet connection and try again. If this continues, the Supabase project may be paused.</p><button type="button" className="btn btn-primary mt-5" onClick={verify}>Try again</button></Card>;
  if (!allowed) return <Card title="No access"><p>{session.user.email} is signed in but is not an administrator of this website.</p><button type="button" className="btn btn-primary mt-5" onClick={() => void signOut()}>Sign out</button></Card>;
  if (pathname === '/admin/login') return <Navigate to="/admin" replace />;
  return <FileDb.Provider value={adminDb()}><StoreProvider><Shell onSignOut={() => void signOut()} /></StoreProvider></FileDb.Provider>;
}

export default function AdminApp() {
  if (!isConfigured) return <Card title="Not connected yet"><p>The Supabase address and key are missing. Follow the setup guide, then build the website again.</p></Card>;
  return <FeedbackProvider><Gate /></FeedbackProvider>;
}
