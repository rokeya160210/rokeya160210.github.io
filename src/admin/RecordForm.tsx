import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { FileLink, imageUrl } from '../lib/files';
import type { Bucket, LabelledLink } from '../lib/types';
import { Icon } from '../public/ui';
import type { Field } from './entities';
import { useFeedback } from './feedback';
import { useAdmin, type Values } from './store';
import { deleteFile, rules, uploadFile } from './upload';

const isUrl = (v: string) => /^https?:\/\/[^\s<>"]+$/i.test(v);

/** Tidy the form values and list what is wrong with them. */
function check(fields: Field[], raw: Values) {
  const values: Values = {}; const errors: Record<string, string> = {};
  for (const f of fields) {
    let v = raw[f.name];
    if (typeof v === 'string') { v = v.trim(); if (v === '') v = null; }
    if (f.type === 'tags') v = (typeof raw[f.name] === 'string' ? (raw[f.name] as string).split(',') : (raw[f.name] as string[]) ?? []).map((t) => t.trim()).filter(Boolean);
    if (f.type === 'number' && v != null) {
      v = Number(v);
      if (!Number.isInteger(v) || (f.min != null && (v as number) < f.min) || (f.maxValue != null && (v as number) > f.maxValue)) errors[f.name] = `Enter a whole number${f.min != null ? ` from ${f.min}` : ''}${f.maxValue != null ? ` to ${f.maxValue}` : ''}.`;
    }
    if (f.type === 'doi' && v) { v = (v as string).replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, ''); if (!/^10\.\d{4,9}\/[^\s<>"]+$/.test(v as string)) errors[f.name] = 'A DOI starts with "10.", for example 10.1145/3555132.'; }
    if (f.type === 'url' && v) { if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(v as string)) v = `https://${v}`; if (!isUrl(v as string)) errors[f.name] = 'Enter a full link that starts with https://'; }
    if (f.type === 'email' && v && !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(v as string)) errors[f.name] = 'Enter a valid email address.';
    if (f.type === 'links') {
      v = ((v as LabelledLink[]) ?? []).map((l) => ({ label: l.label.trim(), url: l.url.trim() })).filter((l) => l.label || l.url);
      if ((v as LabelledLink[]).some((l) => !l.label || !isUrl(l.url))) errors[f.name] = 'Every link needs a name and an address that starts with https://';
    }
    if (f.max && typeof v === 'string' && v.length > f.max) errors[f.name] = `Shorten this to ${f.max} characters. It has ${v.length}.`;
    if (f.required && (v == null || v === '')) errors[f.name] = `${f.label} is required.`;
    values[f.name] = f.type === 'checkbox' ? Boolean(v) : v;
  }
  return { values, errors };
}

function FileInput({ id, field, value, onChange, onBusy, describedBy }: { id: string; field: Field; value: string | null; onChange: (v: string | null) => void; onBusy: (b: boolean) => void; describedBy: string }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const fresh = useRef<string | null>(null); // uploaded here but not saved yet
  const bucket = field.bucket as Bucket;
  const drop = () => { if (fresh.current) { void deleteFile(bucket, fresh.current); fresh.current = null; } };

  async function pick(file?: File) {
    if (!file) return;
    setError(''); setProgress(0); onBusy(true);
    try { const { path } = await uploadFile(bucket, file, setProgress); drop(); fresh.current = path; onChange(path); }
    catch (e) { setError((e as Error).message); }
    finally { setProgress(null); onBusy(false); }
  }
  return (
    <div className="rounded-md border border-line bg-mist p-4">
      {value && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {field.type === 'image'
            ? <img src={imageUrl(bucket, value)} alt="Current picture" className="h-28 rounded border border-line object-cover" />
            : <FileLink bucket={bucket} path={value} className="btn btn-secondary"><Icon name="eye" />Open file</FileLink>}
          <button type="button" className="btn btn-quiet" onClick={() => { drop(); onChange(null); }}>Remove</button>
        </div>
      )}
      <input id={id} type="file" accept={rules[bucket].types.join(',')} aria-describedby={describedBy} disabled={progress !== null} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }}
        className="block w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-line file:bg-white file:px-4 file:font-semibold file:text-navy-900" />
      <p className="mt-2 text-sm text-muted">{rules[bucket].words}.{value ? ' Choosing a file replaces the current one when you save.' : ''}</p>
      {progress !== null && <div className="mt-2"><progress className="h-2 w-full accent-navy-700" max={100} value={progress} aria-label="Upload progress" /><p className="text-sm">Uploading {progress}%</p></div>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function LinksInput({ value, onChange, label }: { value: LabelledLink[]; onChange: (v: LabelledLink[]) => void; label: string }) {
  const set = (i: number, patch: Partial<LabelledLink>) => onChange(value.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-3">
      {value.map((l, i) => (
        <div key={i} className="flex flex-wrap gap-2 sm:flex-nowrap">
          <input className="input sm:w-1/3" aria-label={`${label}: name ${i + 1}`} placeholder="Name" value={l.label} onChange={(e) => set(i, { label: e.target.value })} />
          <input className="input flex-1" aria-label={`${label}: address ${i + 1}`} placeholder="https://" inputMode="url" value={l.url} onChange={(e) => set(i, { url: e.target.value })} />
          <button type="button" className="btn-icon" aria-label={`Remove link ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Icon name="close" /></button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => onChange([...value, { label: '', url: '' }])}><Icon name="plus" />Add link</button>
    </div>
  );
}

export function RecordForm({ fields, initial, notice, onPublish, onDraft, onPreview, onCancel }: {
  fields: Field[]; initial: Values; notice?: ReactNode; onPublish: (v: Values) => Promise<void>; onDraft: (v: Values) => Promise<void>; onPreview: (v: Values) => Promise<void>; onCancel?: () => void;
}) {
  const uid = useId();
  const { content } = useAdmin();
  const { toast, setDirty } = useFeedback();
  const start = useMemo(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? f.default ?? null])) as Values, []); // eslint-disable-line
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [uploading, setUploading] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(start);
  useEffect(() => { setDirty(dirty); return () => setDirty(false); }, [dirty, setDirty]);

  const set = (name: string, v: unknown) => { setValues((o) => ({ ...o, [name]: v })); setErrors(({ [name]: _, ...rest }) => rest); };
  async function run(kind: string, action: (v: Values) => Promise<void>) {
    const { values: clean, errors: found } = check(fields, values);
    setErrors(found);
    const first = fields.find((f) => found[f.name]);
    if (first) { toast('Please correct the marked fields.', 'error'); document.getElementById(`${uid}-${first.name}`)?.focus(); return; }
    setBusy(kind);
    try { setDirty(false); await action(clean); } catch (e) { setDirty(true); toast((e as Error).message, 'error'); } finally { setBusy(''); }
  }

  const control = (f: Field) => {
    const id = `${uid}-${f.name}`; const v = values[f.name];
    const common = { id, 'aria-invalid': errors[f.name] ? true : undefined, 'aria-describedby': `${id}-hint`, 'aria-required': f.required || undefined };
    const str = (v ?? '') as string;
    switch (f.type) {
      case 'textarea': return <textarea {...common} className="input" rows={f.rows} value={str} onChange={(e) => set(f.name, e.target.value)} />;
      case 'select': return <select {...common} className="input" value={str} onChange={(e) => set(f.name, e.target.value)}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>;
      case 'category': return <select {...common} className="input" value={str} onChange={(e) => set(f.name, e.target.value)}><option value="">Choose a category</option>{content.skill_categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>;
      case 'tags': return <input {...common} className="input" value={Array.isArray(v) ? v.join(', ') : str} onChange={(e) => set(f.name, e.target.value)} />;
      case 'number': return <input {...common} className="input" inputMode="numeric" value={v == null ? '' : String(v)} onChange={(e) => set(f.name, e.target.value)} />;
      case 'links': return <LinksInput label={f.label} value={(v as LabelledLink[]) ?? []} onChange={(x) => set(f.name, x)} />;
      case 'publications': {
        const ids = (v as string[]) ?? [];
        return (
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-line p-3">
            {content.publications.length === 0 && <p className="text-sm">Add publications first.</p>}
            {content.publications.map((p) => (
              <label key={p.id} className="flex min-h-11 items-start gap-3 py-1.5 text-[15px]"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-navy-800" checked={ids.includes(p.id)} onChange={(e) => set(f.name, e.target.checked ? [...ids, p.id] : ids.filter((x) => x !== p.id))} />{p.title}</label>
            ))}
          </div>
        );
      }
      case 'image': case 'document': return <FileInput id={id} field={f} value={v as string | null} onChange={(x) => set(f.name, x)} onBusy={setUploading} describedBy={`${id}-hint`} />;
      default: return <input {...common} className="input" type={f.type === 'email' ? 'email' : 'text'} inputMode={f.type === 'url' ? 'url' : undefined} value={str} onChange={(e) => set(f.name, e.target.value)} />;
    }
  };
  const group = (f: Field) => f.type === 'links' || f.type === 'publications';

  return (
    <form ref={form} data-dirty={dirty || undefined} noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void run('publish', onPublish); }}>
      {notice}
      <div className="grid gap-x-5 gap-y-6 rounded-lg border border-line bg-white p-5 sm:grid-cols-2 sm:p-7">
        {fields.map((f) => {
          const id = `${uid}-${f.name}`;
          const help = <div id={`${id}-hint`}>{errors[f.name] ? <p className="mt-1.5 text-sm font-medium text-red-700">{errors[f.name]}</p> : f.hint && <p className="mt-1.5 text-sm text-muted">{f.hint}</p>}</div>;
          if (f.type === 'checkbox') return (
            <div key={f.name} className="sm:col-span-2"><label className="flex min-h-11 items-center gap-3 text-ink"><input id={id} type="checkbox" className="size-5 accent-navy-800" checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />{f.label}</label>{help}</div>);
          return (
            <div key={f.name} className={`min-w-0 ${f.half ? '' : 'sm:col-span-2'}`} role={group(f) ? 'group' : undefined} aria-labelledby={group(f) ? `${id}-label` : undefined}>
              {group(f) ? <span id={`${id}-label`} className="field-label">{f.label}</span> : <label htmlFor={id} className="field-label">{f.label}{f.required && <span className="font-normal text-muted"> (required)</span>}</label>}
              {control(f)}{help}
            </div>
          );
        })}
      </div>
      <div className="sticky bottom-0 z-10 -mx-4 mt-6 grid grid-cols-2 gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:flex sm:rounded-lg sm:border">
        <button className="btn btn-primary" disabled={Boolean(busy) || uploading}>{busy === 'publish' ? 'Saving…' : 'Save and publish'}</button>
        <button type="button" className="btn btn-secondary" disabled={Boolean(busy) || uploading} onClick={() => void run('draft', onDraft)}>{busy === 'draft' ? 'Saving…' : 'Save as draft'}</button>
        <button type="button" className="btn btn-secondary" disabled={Boolean(busy) || uploading} onClick={() => void run('preview', onPreview)}><Icon name="eye" />Preview</button>
        {onCancel && <button type="button" className="btn btn-quiet" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
