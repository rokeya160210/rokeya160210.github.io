import { useMemo, useState } from 'react';
import type { Publication, SiteContent } from '../lib/types';
import { FileLink } from '../lib/files';
import { citationOf } from '../lib/format';
import { CopyButton, Ext, Icon, RichText } from './ui';

const PENDING = ['Submitted', 'Under Review'];
const statusStyle: Record<string, string> = {
  Published: 'bg-navy-50 text-navy-800',
  Accepted: 'bg-emerald-50 text-emerald-900',
  Presented: 'bg-sky-50 text-sky-900',
  Submitted: 'bg-gold-50 text-gold-700',
  'Under Review': 'bg-gold-50 text-gold-700',
};

function Authors({ text, highlight }: { text: string; highlight: string[] }) {
  const names = highlight.filter((n) => n.trim());
  if (!names.length) return <>{text}</>;
  const pattern = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|')})`, 'gi');
  return <>{text.split(pattern).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-navy-900">{part}</strong> : part))}</>;
}

function Card({ p, highlight, showCitations }: { p: Publication; highlight: string[]; showCitations: boolean }) {
  const href = p.doi ? `https://doi.org/${p.doi}` : p.url;
  const citation = citationOf(p);
  return (
    <li id={`publication-${p.id}`} className="rounded-lg border border-line bg-white p-5 transition-shadow hover:shadow-md sm:p-6">
      <article>
        <h3 className="font-serif text-lg font-semibold leading-snug sm:text-xl">
          {href ? <Ext href={href} className="transition-colors hover:text-navy-700 hover:underline">{p.title}</Ext> : p.title}
        </h3>
        <p className="mt-2 text-[15px]"><Authors text={p.authors} highlight={highlight} /></p>
        {p.venue && <p className="mt-1 font-serif text-[15px] italic text-ink">{[p.venue, p.details].filter(Boolean).join(', ')}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {p.year && <span className="font-semibold tabular-nums text-navy-900">{p.year}</span>}
          <span className={`rounded px-2 py-0.5 font-medium ${statusStyle[p.status] ?? ''}`}>{p.status}</span>
          <span className="text-muted">{p.type}</span>
          {p.is_featured && <span className="rounded bg-gold-50 px-2 py-0.5 font-medium text-gold-700">Featured</span>}
          {p.indexing && <span className="text-muted">Indexed in {p.indexing}</span>}
          {showCitations && p.cited_by != null && <span className="text-muted">Cited by {p.cited_by}</span>}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-5 text-sm">
          {p.doi && <Ext href={`https://doi.org/${p.doi}`} className="link inline-flex min-h-11 items-center break-all">DOI: {p.doi}</Ext>}
          {p.url && <Ext href={p.url} className="link inline-flex min-h-11 items-center">Publication page</Ext>}
          {p.pdf_path && <FileLink bucket="publication-pdfs" path={p.pdf_path} className="link inline-flex min-h-11 items-center">PDF</FileLink>}
        </div>
        <div className="mt-1 divide-y divide-line border-t border-line text-[15px]">
          {p.abstract && (
            <details className="group">
              <summary className="flex min-h-11 items-center text-sm font-semibold text-navy-800">Abstract</summary>
              <RichText text={p.abstract} className="pb-4" />
            </details>
          )}
          <details>
            <summary className="flex min-h-11 items-center text-sm font-semibold text-navy-800">Cite this work</summary>
            <div className="pb-2">
              <p className="whitespace-pre-line rounded-md bg-mist p-3 text-sm text-ink">{citation}</p>
              <CopyButton text={citation} />
            </div>
          </details>
        </div>
      </article>
    </li>
  );
}

const unique = <T,>(xs: T[]) => [...new Set(xs)];

export function Publications({ content }: { content: SiteContent }) {
  const all = content.publications;
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const page = content.site_settings?.publications_per_page ?? 8;
  const [limit, setLimit] = useState(page);
  const highlight = [content.profiles?.name ?? '', ...(content.profiles?.author_aliases ?? [])];

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const order: Record<string, (a: Publication, b: Publication) => number> = {
      newest: (a, b) => Number(b.is_featured) - Number(a.is_featured) || (b.year ?? 9999) - (a.year ?? 9999) || a.sort_order - b.sort_order,
      oldest: (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.sort_order - b.sort_order,
      title: (a, b) => a.title.localeCompare(b.title),
    };
    return all.filter((p) => {
      const hay = `${p.title} ${p.authors}`.toLowerCase();
      return words.every((w) => hay.includes(w)) && (!year || String(p.year ?? 'none') === year) && (!type || p.type === type) && (!status || p.status === status);
    }).sort((a, b) => Number(PENDING.includes(a.status)) - Number(PENDING.includes(b.status)) || order[sort](a, b));
  }, [all, query, year, type, status, sort]);

  const filtered = Boolean(query || year || type || status);
  const shown = found.slice(0, limit);
  const groups = [
    { heading: '', items: shown.filter((p) => !PENDING.includes(p.status)) },
    { heading: 'Submitted and under review', items: shown.filter((p) => PENDING.includes(p.status)) },
  ].filter((g) => g.items.length);
  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <label className="block">
      <span className="field-label">{label}</span>
      <select className="input" value={value} onChange={(e) => set(e.target.value)}>
        {label !== 'Sort by' && <option value="">All</option>}
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <div>
      <search className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="col-span-2 block sm:col-span-4">
          <span className="field-label">Search by title or author</span>
          <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {select('Year', year, setYear, unique(all.map((p) => p.year)).map((y) => [String(y ?? 'none'), String(y ?? 'No year')]))}
        {select('Type', type, setType, unique(all.map((p) => p.type)).map((t) => [t, t]))}
        {select('Status', status, setStatus, unique(all.map((p) => p.status)).map((s) => [s, s]))}
        {select('Sort by', sort, setSort, [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['title', 'Title']])}
      </search>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-4 text-sm text-muted">
        <p aria-live="polite">{filtered ? `${found.length} of ${all.length} publications` : `${all.length} publication${all.length === 1 ? '' : 's'}`}</p>
        {filtered && <button type="button" className="btn btn-quiet" onClick={() => { setQuery(''); setYear(''); setType(''); setStatus(''); }}>Clear filters</button>}
      </div>
      {found.length === 0 && <p className="rounded-lg border border-dashed border-line p-6">No publications match. Try fewer words or clear the filters.</p>}
      {groups.map((g) => (
        <div key={g.heading} className="mb-8">
          {g.heading && <h3 className="mb-4 text-base font-semibold">{g.heading}</h3>}
          <ul className="space-y-4">{g.items.map((p) => <Card key={p.id} p={p} highlight={highlight} showCitations={content.site_settings?.show_citation_counts ?? false} />)}</ul>
        </div>
      ))}
      {found.length > shown.length && (
        <button type="button" className="btn btn-secondary mt-5" onClick={() => setLimit(limit + page)}><Icon name="down" />Show {Math.min(page, found.length - shown.length)} more</button>
      )}
    </div>
  );
}
