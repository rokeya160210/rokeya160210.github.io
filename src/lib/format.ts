import type { Publication } from './types';

export function period(start: string | null, end: string | null, current = false) {
  const last = current ? 'Present' : end;
  return start && last && start !== last ? `${start} – ${last}` : (start ?? last ?? '');
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function citationOf(p: Publication) {
  if (p.citation) return p.citation;
  const end = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);
  return [end(p.authors), p.year ? `${p.year}.` : '', end(p.title), p.venue ? end([p.venue, p.details].filter(Boolean).join(', ')) : '', p.doi ? `https://doi.org/${p.doi}` : (p.url ?? '')]
    .filter(Boolean).join(' ');
}
