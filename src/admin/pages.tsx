import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileLink } from '../lib/files';
import { formatDate } from '../lib/format';
import { adminDb } from '../lib/supabase';
import type { ContactMessage } from '../lib/types';
import { Icon } from '../public/ui';
import { entities, type Entity, type SingletonPage } from './entities';
import { leaveQuestion, useFeedback, useTitle } from './feedback';
import { RecordForm } from './RecordForm';
import { explain, useAdmin, type Table, type Values } from './store';
import { uploadFile } from './upload';

export function Page({ title, actions, children, intro }: { title: string; actions?: ReactNode; children: ReactNode; intro?: string }) {
  useTitle(title);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h1 className="text-2xl font-semibold">{title}</h1>{intro && <p className="mt-1 max-w-[65ch] text-[15px]">{intro}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

const Badge = ({ children, tone }: { children: ReactNode; tone: 'green' | 'gray' | 'gold' }) => (
  <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${{ green: 'bg-emerald-50 text-emerald-900', gray: 'bg-slate-100 text-slate-700', gold: 'bg-gold-50 text-gold-700' }[tone]}`}>{children}</span>
);

/** Runs an action, then says whether it worked. */
function useAction() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  return { busy, run: async (done: string, action: () => Promise<unknown>) => {
    setBusy(true);
    try { await action(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, 'error'); return false; } finally { setBusy(false); }
  } };
}

// ---------------------------------------------------------------- overview
export function Overview() {
  const { content: c, drafts, messages, publishAllDrafts } = useAdmin();
  const { busy, run } = useAction();
  const { confirm } = useFeedback();
  const unread = messages.filter((m) => !m.is_read).length;
  const stats: [string, number, string][] = [
    ['Publications', c.publications.length, 'publications'], ['Research projects', c.research_projects.length, 'projects'],
    ['Achievements', c.achievements.length, 'achievements'], ['Skills', c.skills.length, 'skills'],
  ];
  const recent = entities.flatMap((e) => (c[e.table] as unknown as Values[]).map((r) => ({ e, r }))).sort((a, b) => String(b.r.updated_at).localeCompare(String(a.r.updated_at))).slice(0, 6);
  const byStatus = ['Published', 'Accepted', 'Presented', 'Submitted', 'Under Review'].map((s) => [s, c.publications.filter((p) => p.status === s).length] as const);
  const hidden = entities.reduce((n, e) => n + (c[e.table] as { is_published: boolean }[]).filter((r) => !r.is_published).length, 0);
  const todo = [
    !c.cv_documents.some((d) => d.is_active) && { text: 'Upload your CV so visitors can download it.', to: 'cv' },
    !c.research_projects.length && { text: 'Add a research project. This section stays off the website until it has one.', to: 'projects/new' },
    !c.profiles?.teaching_interests && { text: 'Write your teaching interests.', to: 'about' },
  ].filter(Boolean) as { text: string; to: string }[];

  return (
    <Page title="Overview" intro={c.last_updated ? `The website was last changed on ${formatDate(c.last_updated)}.` : undefined}>
      {drafts.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
          <p className="text-ink">{drafts.length === 1 ? 'One edit is' : `${drafts.length} edits are`} saved but not published.</p>
          <div className="flex flex-wrap gap-2">
            <Link className="btn btn-secondary" to="/admin/preview">Preview</Link>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { if (await confirm({ title: 'Publish all edits?', text: 'Every saved edit replaces its live version on the website.', action: 'Publish all' })) void run('All edits are published.', publishAllDrafts); }}>Publish all</button>
          </div>
        </div>
      )}
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, n, to]) => <li key={label}><Link to={`/admin/${to}`} className="block rounded-lg border border-line bg-white p-5 transition-colors hover:border-navy-700"><span className="block text-3xl font-semibold tabular-nums text-navy-900">{n}</span><span className="text-[15px]">{label}</span></Link></li>)}
      </ul>
      <h2 className="mb-3 mt-8 text-lg font-semibold">Quick actions</h2>
      <div className="flex flex-wrap gap-2">
        {entities.filter((e) => ['publications', 'projects', 'achievements', 'training', 'skills'].includes(e.path)).map((e) => <Link key={e.path} className="btn btn-secondary" to={`/admin/${e.path}/new`}><Icon name="plus" />Add {e.one}</Link>)}
        <Link className="btn btn-secondary" to="/admin/cv"><Icon name="file" />Update CV</Link>
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-white p-5">
          <h2 className="mb-2 text-lg font-semibold">Recent updates</h2>
          <ul className="divide-y divide-line">{recent.map(({ e, r }) => <li key={r.id as string}><Link to={`/admin/${e.path}/${r.id}`} className="block py-3 hover:underline"><span className="line-clamp-2 font-medium text-navy-900">{e.title(r)}</span><span className="text-sm text-muted">{e.many}, {formatDate(r.updated_at as string)}</span></Link></li>)}</ul>
        </section>
        <div className="space-y-6">
          {todo.length > 0 && <section className="rounded-lg border border-line bg-white p-5"><h2 className="mb-2 text-lg font-semibold">Still missing</h2><ul className="space-y-1">{todo.map((t) => <li key={t.to}><Link className="link inline-flex min-h-11 items-center" to={`/admin/${t.to}`}>{t.text}</Link></li>)}</ul></section>}
          <section className="rounded-lg border border-line bg-white p-5">
            <h2 className="mb-2 text-lg font-semibold">Content statistics</h2>
            <dl className="divide-y divide-line">
              {byStatus.filter(([, n]) => n > 0).map(([s, n]) => <div key={s} className="flex justify-between py-2"><dt>Publications: {s.toLowerCase()}</dt><dd className="font-semibold tabular-nums text-ink">{n}</dd></div>)}
              <div className="flex justify-between py-2"><dt>Hidden records</dt><dd className="font-semibold tabular-nums text-ink">{hidden}</dd></div>
              <div className="flex justify-between py-2"><dt>Unread messages</dt><dd className="font-semibold tabular-nums text-ink">{unread}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------- lists
interface AnyRow extends Values { id: string; is_published: boolean; updated_at: string; sort_order: number }

export function ListPage({ entity: e }: { entity: Entity }) {
  const { content, draftOf, setVisible, remove, reorder } = useAdmin();
  const { confirm } = useFeedback();
  const { busy, run } = useAction();
  const [query, setQuery] = useState('');
  const [state, setState] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState('order');
  const rows = content[e.table] as unknown as AnyRow[];
  const grouped = e.table === 'skills';
  const label = (name: string, v: unknown) => (name === 'category_id' ? content.skill_categories.find((c) => c.id === v)?.name ?? '' : String(v ?? 'None'));

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = rows.filter((r) => {
      const hay = Object.values(r).filter((v) => typeof v === 'string' || typeof v === 'number').join(' ').toLowerCase();
      const draft = Boolean(draftOf(e.table, r.id));
      return words.every((w) => hay.includes(w)) && (!state || (state === 'published' ? r.is_published : state === 'hidden' ? !r.is_published : draft)) && Object.entries(filters).every(([k, v]) => !v || String(r[k] ?? 'None') === v);
    });
    if (sort === 'title') list.sort((a, b) => e.title(a).localeCompare(e.title(b)));
    if (sort === 'updated') list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    if (sort === 'year') list.sort((a, b) => Number(b.year ?? 0) - Number(a.year ?? 0));
    return list;
  }, [rows, query, state, filters, sort, e, draftOf]);

  const filtered = Boolean(query || state || Object.values(filters).some(Boolean));
  const canMove = sort === 'order' && !filtered;
  const groups = grouped ? content.skill_categories.map((c) => ({ id: c.id, name: c.name, rows: shown.filter((r) => r.category_id === c.id) })).filter((g) => g.rows.length) : [{ id: 'all', name: '', rows: shown }];

  const move = (list: AnyRow[], from: number, to: number) => {
    const ids = list.map((r) => r.id); ids.splice(to, 0, ids.splice(from, 1)[0]);
    void run('New order saved.', () => reorder(e.table, ids));
  };
  async function askDelete(r: AnyRow) {
    const skills = e.table === 'skill_categories' ? content.skills.filter((s) => s.category_id === r.id).length : 0;
    if (await confirm({ title: `Delete this ${e.one}?`, text: `“${e.title(r)}” will be deleted permanently${skills ? `, together with the ${skills} skill${skills > 1 ? 's' : ''} in it` : ''}. To take it off the website for now, choose Hide instead.`, action: 'Delete', danger: true })) await run('Deleted.', () => remove(e.table, r.id));
  }

  return (
    <Page title={e.many} intro={e.orderHint} actions={<Link className="btn btn-primary" to={`/admin/${e.path}/new`}><Icon name="plus" />Add {e.one}</Link>}>
      {rows.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="col-span-2 md:col-span-4"><span className="field-label">Search</span><input type="search" className="input" value={query} onChange={(x) => setQuery(x.target.value)} /></label>
          <label><span className="field-label">Show</span><select className="input" value={state} onChange={(x) => setState(x.target.value)}><option value="">All</option><option value="published">Published</option><option value="hidden">Hidden</option><option value="draft">With unpublished edits</option></select></label>
          {e.filters?.map((f) => <label key={f.name}><span className="field-label">{f.label}</span><select className="input" value={filters[f.name] ?? ''} onChange={(x) => setFilters({ ...filters, [f.name]: x.target.value })}><option value="">All</option>{[...new Set(rows.map((r) => String(r[f.name] ?? 'None')))].sort().map((v) => <option key={v} value={v}>{label(f.name, v)}</option>)}</select></label>)}
          <label><span className="field-label">Sort by</span><select className="input" value={sort} onChange={(x) => setSort(x.target.value)}><option value="order">Display order</option><option value="title">Title</option>{e.table === 'publications' && <option value="year">Year</option>}<option value="updated">Last changed</option></select></label>
        </div>
      )}
      {rows.length === 0 && <p className="rounded-lg border border-dashed border-line bg-white p-8 text-center">Nothing here yet. Choose “Add {e.one}” to start.</p>}
      {rows.length > 0 && shown.length === 0 && <p className="rounded-lg border border-dashed border-line bg-white p-8 text-center">Nothing matches. Clear the search or filters.</p>}
      {groups.map((g) => (
        <div key={g.id} className="mb-6">
          {g.name && <h2 className="mb-2 font-semibold">{g.name}</h2>}
          <ul className="divide-y divide-line rounded-lg border border-line bg-white">
            {g.rows.map((r, i) => {
              const title = e.title(r);
              return (
                <li key={r.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center md:gap-4">
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/${e.path}/${r.id}`} className="font-semibold text-navy-900 hover:underline">{title}</Link>
                    {e.detail?.(r) && <p className="break-words text-sm text-muted">{e.detail(r)}</p>}
                    <p className="mt-1 flex flex-wrap gap-2"><Badge tone={r.is_published ? 'green' : 'gray'}>{r.is_published ? 'Published' : 'Hidden'}</Badge>{draftOf(e.table, r.id) && <Badge tone="gold">Unpublished edit</Badge>}{r.is_featured === true && <Badge tone="gold">Featured</Badge>}</p>
                  </div>
                  <div className="-ml-2 flex shrink-0 items-center md:ml-0">
                    {canMove && <><button type="button" className="btn-icon" disabled={busy || i === 0} aria-label={`Move up: ${title}`} onClick={() => move(g.rows, i, i - 1)}><Icon name="up" /></button><button type="button" className="btn-icon" disabled={busy || i === g.rows.length - 1} aria-label={`Move down: ${title}`} onClick={() => move(g.rows, i, i + 1)}><Icon name="down" /></button></>}
                    <button type="button" className="btn btn-quiet w-22" disabled={busy} onClick={() => void run(r.is_published ? 'Hidden from the website.' : 'Now on the website.', () => setVisible(e.table, r.id, !r.is_published))} aria-label={`${r.is_published ? 'Hide' : 'Publish'}: ${title}`}>{r.is_published ? 'Hide' : 'Publish'}</button>
                    <Link className="btn-icon" to={`/admin/${e.path}/${r.id}`} aria-label={`Edit: ${title}`}><Icon name="edit" /></Link>
                    {!(e.table === 'site_sections' && r.kind === 'builtin') && <button type="button" className="btn-icon text-red-700 hover:bg-red-50" disabled={busy} aria-label={`Delete: ${title}`} onClick={() => void askDelete(r)}><Icon name="trash" /></button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </Page>
  );
}

// ---------------------------------------------------------------- forms
function DraftNotice({ table, id }: { table: Table; id: string }) {
  const { discardDraft } = useAdmin();
  const { confirm } = useFeedback();
  const { busy, run } = useAction();
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
      <p className="text-ink">You are looking at an edit that is not published. The website still shows the earlier version.</p>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={async () => { if (await confirm({ title: 'Discard this edit?', text: 'The form goes back to the version on the website.', action: 'Discard edit', danger: true })) await run('Edit discarded.', () => discardDraft(table, id)); }}>Discard edit</button>
    </div>
  );
}

export function EditPage({ entity: e }: { entity: Entity }) {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const { content, rowOf, draftOf, publish, saveDraft } = useAdmin();
  const { toast, confirm } = useFeedback();
  const row = isNew ? undefined : rowOf(e.table, id!);
  const draft = isNew ? undefined : draftOf(e.table, id!);
  if (!isNew && !row) return <Page title="Not found"><p>This {e.one} does not exist any more.</p><Link className="btn btn-secondary mt-4" to={`/admin/${e.path}`}>Back to {e.many.toLowerCase()}</Link></Page>;

  const orders = (content[e.table] as unknown as AnyRow[]).map((r) => r.sort_order);
  const create = { sort_order: orders.length === 0 ? 1 : e.newFirst ? Math.min(...orders) - 1 : Math.max(...orders) + 1 };
  const back = () => nav(`/admin/${e.path}`);
  const recordId = isNew ? null : id!;
  return (
    <Page title={isNew ? `Add ${e.one}` : `Edit ${e.one}`}>
      <RecordForm key={`${id}-${row?.updated_at}-${draft?.updated_at}`} fields={e.fields} initial={{ ...row, ...draft?.data }}
        notice={draft && <DraftNotice table={e.table} id={id!} />}
        onPublish={async (v) => { await publish(e.table, recordId, v, create); toast('Saved. It is on the website now.'); back(); }}
        onDraft={async (v) => { await saveDraft(e.table, recordId, v, create); toast('Saved as a draft.'); back(); }}
        onPreview={async (v) => { const saved = await saveDraft(e.table, recordId, v, create); nav(`/admin/preview?back=${e.path}/${saved}`); }}
        onCancel={async () => { if (!document.querySelector('form')?.dataset.dirty || (await confirm(leaveQuestion))) back(); }} />
    </Page>
  );
}

export function SingletonEditor({ page }: { page: SingletonPage }) {
  const { rowOf, draftOf, publish, saveDraft } = useAdmin();
  const { toast } = useFeedback();
  const nav = useNavigate();
  const row = rowOf(page.table, '');
  const draft = row && draftOf(page.table, row.id);
  const pending = draft && page.fields.some((f) => f.name in draft.data);
  const id = row?.id ?? null;
  return (
    <Page title={page.title}>
      <RecordForm key={`${page.path}-${row?.updated_at}-${draft?.updated_at}`} fields={page.fields} initial={{ ...row, ...draft?.data }} notice={pending && <DraftNotice table={page.table} id={row!.id} />}
        onPublish={async (v) => { await publish(page.table, id, v); toast('Saved. It is on the website now.'); }}
        onDraft={async (v) => { await saveDraft(page.table, id, v); toast('Saved as a draft.'); }}
        onPreview={async (v) => { await saveDraft(page.table, id, v); nav(`/admin/preview?back=${page.path}`); }} />
    </Page>
  );
}

// ---------------------------------------------------------------- CV
export function CvPage() {
  const { content, reload } = useAdmin();
  const { confirm } = useFeedback();
  const { busy, run } = useAction();
  const [progress, setProgress] = useState<number | null>(null);
  const db = adminDb();
  const ok = ({ error }: { error: { message: string } | null }) => { if (error) throw new Error(explain(error)); };

  const upload = async (file?: File) => {
    if (!file) return;
    setProgress(0);
    await run('Your new CV is on the website now.', async () => {
      const { path, size } = await uploadFile('cv-documents', file, setProgress);
      const { data, error } = await db.from('cv_documents').insert({ title: file.name.replace(/\.pdf$/i, '').slice(0, 160) || 'CV', file_path: path, file_size: size }).select('id').single();
      if (error) { await db.storage.from('cv-documents').remove([path]); throw new Error(explain(error)); }
      ok(await db.rpc('set_active_cv', { p_id: data.id }));
      await reload();
    });
    setProgress(null);
  };
  return (
    <Page title="CV" intro="Visitors always download the CV marked as active. Older versions stay here, and only you can see them.">
      <div className="mb-6 rounded-lg border border-line bg-white p-5">
        <label htmlFor="cv-file" className="field-label">Upload a new CV</label>
        <input id="cv-file" type="file" accept="application/pdf" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} className="block w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-line file:bg-white file:px-4 file:font-semibold file:text-navy-900" />
        <p className="mt-2 text-sm text-muted">PDF, up to 10 MB. It becomes the active CV straight away.</p>
        {progress !== null && <div className="mt-2"><progress className="h-2 w-full accent-navy-700" max={100} value={progress} aria-label="Upload progress" /><p className="text-sm">Uploading {progress}%</p></div>}
      </div>
      {content.cv_documents.length === 0 && <p className="rounded-lg border border-dashed border-line bg-white p-8 text-center">No CV yet. The website hides the download button until you upload one.</p>}
      <ul className="space-y-3">
        {content.cv_documents.map((d) => (
          <li key={d.id} className={`rounded-lg border bg-white p-5 ${d.is_active ? 'border-navy-700' : 'border-line'}`}>
            <p className="break-words font-semibold text-navy-900">{d.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{d.is_active && <Badge tone="green">Active</Badge>}Uploaded {formatDate(d.created_at)}{d.file_size ? `, ${(d.file_size / 1024 / 1024).toFixed(2)} MB` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <FileLink bucket="cv-documents" path={d.file_path} className="btn btn-secondary"><Icon name="eye" />Preview</FileLink>
              <FileLink bucket="cv-documents" path={d.file_path} downloadAs={`${d.title}.pdf`} className="btn btn-secondary"><Icon name="download" />Download</FileLink>
              {d.is_active
                ? <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void run('The CV is off the website.', async () => { ok(await db.rpc('set_active_cv', { p_id: null })); await reload(); })}>Take off the website</button>
                : <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run('This CV is active now.', async () => { ok(await db.rpc('set_active_cv', { p_id: d.id })); await reload(); })}>Make active</button>}
              <button type="button" className="btn btn-quiet text-red-700 hover:bg-red-50" disabled={busy} onClick={async () => {
                if (await confirm({ title: 'Delete this CV?', text: `“${d.title}” will be deleted permanently.${d.is_active ? ' The website will have no CV to download.' : ''}`, action: 'Delete', danger: true }))
                  await run('Deleted.', async () => { ok(await db.from('cv_documents').delete().eq('id', d.id)); await db.storage.from('cv-documents').remove([d.file_path]); await reload(); });
              }}><Icon name="trash" />Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}

// ---------------------------------------------------------------- messages
export function MessagesPage() {
  const { messages, reload } = useAdmin();
  const { confirm } = useFeedback();
  const { busy, run } = useAction();
  const db = adminDb();
  const ok = ({ error }: { error: { message: string } | null }) => { if (error) throw new Error(explain(error)); };
  const mark = (m: ContactMessage, is_read: boolean) => run('', async () => { ok(await db.from('contact_messages').update({ is_read }).eq('id', m.id)); await reload(); });
  return (
    <Page title="Messages" intro="Sent through the contact form. The dashboard does not send you an email about new messages.">
      {messages.length === 0 && <p className="rounded-lg border border-dashed border-line bg-white p-8 text-center">No messages yet.</p>}
      <ul className="space-y-3">
        {messages.map((m) => (
          <li key={m.id} className={`rounded-lg border bg-white p-5 ${m.is_read ? 'border-line' : 'border-navy-700'}`}>
            <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">{m.subject || 'No subject'}{!m.is_read && <Badge tone="gold">New</Badge>}</p>
            <p className="break-words text-sm text-muted">{m.name}, {m.email}, {new Date(m.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <p className="mt-3 whitespace-pre-line text-ink">{m.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a className="btn btn-secondary" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || 'your message'}`)}`}><Icon name="mail" />Reply by email</a>
              <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void mark(m, !m.is_read)}>{m.is_read ? 'Mark as new' : 'Mark as read'}</button>
              <button type="button" className="btn btn-quiet text-red-700 hover:bg-red-50" disabled={busy} onClick={async () => { if (await confirm({ title: 'Delete this message?', text: `The message from ${m.name} will be deleted permanently.`, action: 'Delete', danger: true })) await run('Deleted.', async () => { ok(await db.from('contact_messages').delete().eq('id', m.id)); await reload(); }); }}><Icon name="trash" />Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}

// ---------------------------------------------------------------- account
export function NewPassword({ onSave }: { onSave: (password: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    const a = String(f.get('new')); 
    if (a.length < 12) return setError('Use at least 12 characters.');
    if (a !== f.get('again')) return setError('The two passwords are different.');
    setError(''); setBusy(true);
    try { await onSave(a); form.reset(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block"><span className="field-label">New password</span><input className="input" type="password" name="new" autoComplete="new-password" required aria-describedby="pw-hint" /></label>
      <p id="pw-hint" className="-mt-2 text-sm text-muted">At least 12 characters.</p>
      <label className="block"><span className="field-label">New password again</span><input className="input" type="password" name="again" autoComplete="new-password" required /></label>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
    </form>
  );
}

export function AccountPage() {
  const { content, messages, drafts } = useAdmin();
  const { toast } = useFeedback();
  const [current, setCurrent] = useState('');
  const db = adminDb();
  function backup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ saved_at: new Date().toISOString(), content, drafts, messages }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Page title="Account and backup">
      <section className="max-w-lg rounded-lg border border-line bg-white p-5 sm:p-7">
        <h2 className="mb-4 text-lg font-semibold">Change password</h2>
        <label className="mb-4 block"><span className="field-label">Current password</span><input className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <NewPassword onSave={async (password) => {
          const { data } = await db.auth.getUser();
          const signIn = await db.auth.signInWithPassword({ email: data.user?.email ?? '', password: current });
          if (signIn.error) throw new Error('The current password is not correct.');
          const { error } = await db.auth.updateUser({ password });
          if (error) throw new Error(explain(error));
          await db.auth.signOut({ scope: 'others' });
          setCurrent(''); toast('Password changed. Other devices are signed out.');
        }} />
      </section>
      <section className="mt-6 max-w-lg rounded-lg border border-line bg-white p-5 sm:p-7">
        <h2 className="mb-1 text-lg font-semibold">Backup</h2>
        <p className="mb-4">Download all text on the website as one file. Uploaded files are not included.</p>
        <button type="button" className="btn btn-secondary" onClick={backup}><Icon name="download" />Download backup</button>
      </section>
    </Page>
  );
}
