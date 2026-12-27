import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { SiteContent } from '../lib/types';
import { Site } from '../public/Site';
import { entities } from './entities';
import { useAdmin } from './store';

/** The real public page, filled with unpublished edits. */
export function Preview() {
  const { content, drafts } = useAdmin();
  const [params] = useSearchParams();
  const [hidden, setHidden] = useState(true);
  const back = (params.get('back') ?? '').replace(/[^a-z0-9/-]/gi, '');

  const merged = useMemo(() => {
    const c = structuredClone(content) as unknown as Record<string, unknown>;
    for (const d of drafts) {
      const v = c[d.entity];
      if (Array.isArray(v)) c[d.entity] = v.map((r) => (r.id === d.row_id ? { ...r, ...d.data } : r));
      else if (v) c[d.entity] = { ...v, ...d.data };
    }
    for (const { table } of entities) {
      // A switched-off built-in section stays off, as on the website.
      c[table] = (c[table] as { is_published: boolean; kind?: string }[]).filter((r) => r.is_published || (hidden && r.kind !== 'builtin'));
    }
    return c as unknown as SiteContent;
  }, [content, drafts, hidden]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-gold-50 px-4 py-2 text-[15px] text-ink">
        <p><strong>Preview.</strong> Visitors do not see this version.</p>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-navy-800" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />Include drafts and hidden records</label>
        <Link className="btn btn-primary" to={`/admin/${back}`}>{back ? 'Back to editing' : 'Back to dashboard'}</Link>
      </div>
      {/* Section links would leave the preview, so scroll instead. */}
      <div onClickCapture={(e) => {
        const a = (e.target as Element).closest('a[href^="#/"]');
        if (!a) return;
        e.preventDefault();
        document.getElementById(a.getAttribute('href')!.slice(2) || 'top')?.scrollIntoView();
      }}>
        <Site content={merged} preview />
      </div>
    </>
  );
}
