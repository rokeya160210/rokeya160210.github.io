import { useCallback, useEffect, useState } from 'react';
import { fetchSiteContent } from '../lib/api';
import type { SiteContent } from '../lib/types';
import { Site } from './Site';

/** Shows the copy saved in the page straight away, then swaps in anything newer. */
export function PublicApp({ initial }: { initial: SiteContent | null }) {
  const [content, setContent] = useState(initial);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    fetchSiteContent().then(
      (fresh) => setContent((old) => (JSON.stringify(old) === JSON.stringify(fresh) ? old : fresh)),
      (e: Error) => setError(e.message),
    );
  }, []);
  useEffect(load, [load]);
  useEffect(() => { if (content?.profiles) document.title = pageTitle(content); }, [content]);

  if (content) return <Site content={content} />;
  if (error) {
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center" role="alert">
        <h1 className="font-serif text-3xl font-semibold">The page could not be loaded</h1>
        <p className="mt-3">{error}</p>
        <button type="button" className="btn btn-primary mt-6" onClick={load}>Try again</button>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-6xl animate-pulse px-5 py-20 sm:px-8" aria-busy="true">
      <p className="sr-only" role="status">Loading</p>
      <div className="h-12 w-2/3 rounded bg-navy-50" /><div className="mt-5 h-5 w-1/2 rounded bg-navy-50" /><div className="mt-3 h-5 w-2/5 rounded bg-navy-50" />
      <div className="mt-16 h-40 rounded bg-navy-50" />
    </main>
  );
}

export function pageTitle(c: SiteContent) {
  if (c.site_settings?.site_title) return c.site_settings.site_title;
  const p = c.profiles!;
  return p.designation ? `${p.name} | ${p.designation}${p.institution ? `, ${p.institution}` : ''}` : p.name;
}
