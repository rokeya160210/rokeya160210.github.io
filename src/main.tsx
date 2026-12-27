import './index.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { handleAuthLink } from './lib/supabase';
import { PublicApp } from './public/PublicApp';

// The dashboard is a separate download that visitors never fetch.
const AdminApp = lazy(() => import('./admin/AdminApp'));

const loading = <p role="status" className="p-10 text-center">Loading…</p>;

handleAuthLink().finally(() => {
  const root = document.getElementById('root')!;
  const saved = document.getElementById('site-content')?.textContent;
  const app = (
    <StrictMode>
      <HashRouter>
        <Routes>
          <Route path="/admin/*" element={<Suspense fallback={loading}><AdminApp /></Suspense>} />
          <Route path="*" element={<PublicApp initial={saved ? JSON.parse(saved) : null} />} />
        </Routes>
      </HashRouter>
    </StrictMode>
  );
  // The page already contains the public site, so reuse it unless the dashboard was asked for.
  if (saved && !location.hash.startsWith('#/admin')) hydrateRoot(root, app);
  else { root.textContent = ''; createRoot(root).render(app); }
});
