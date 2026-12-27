import type { ReactNode } from 'react';
import type { Bucket, Section, SiteContent } from '../lib/types';
import { FileLink, imageUrl } from '../lib/files';
import { period } from '../lib/format';
import { ContactForm } from './ContactForm';
import { Publications } from './Publications';
import { Ext, Icon, RichText } from './ui';

type Render = (c: SiteContent, preview: boolean) => ReactNode;

const join = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(', ');

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <div><h3 className="mb-1.5 text-base font-semibold">{title}</h3>{children}</div>;
}

function Attachment({ bucket, path }: { bucket: Bucket; path: string }) {
  return <FileLink bucket={bucket} path={path} className="link inline-flex min-h-11 items-center gap-1.5 text-sm"><Icon name="file" className="size-4" />View certificate</FileLink>;
}

const about: Render = (c) => {
  const p = c.profiles;
  if (!p || !(p.biography || p.academic_background || p.current_position || p.teaching_interests)) return null;
  return (
    <div className="space-y-8">
      <RichText text={p.biography} className="max-w-[68ch] text-lg text-ink" />
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {p.current_position && <Block title="Current role"><RichText text={p.current_position} /></Block>}
        {p.academic_background && <Block title="Academic background"><RichText text={p.academic_background} /></Block>}
        {p.teaching_interests && <Block title="Teaching interests"><RichText text={p.teaching_interests} /></Block>}
      </div>
    </div>
  );
};

const interests: Render = (c) => c.research_interests.length > 0 && (
  <ul className={c.research_interests.some((i) => i.description) ? 'grid gap-4 sm:grid-cols-2' : 'flex flex-wrap gap-3'}>
    {c.research_interests.map((i) => (
      <li key={i.id} className="rounded-lg border border-line bg-white px-5 py-4">
        <h3 className="font-serif text-lg font-semibold">{i.name}</h3>
        <RichText text={i.description} className="mt-1 text-[15px]" />
      </li>
    ))}
  </ul>
);

const experience: Render = (c) => c.experiences.length > 0 && (
  <ol className="border-l-2 border-navy-100">
    {c.experiences.map((x) => (
      <li key={x.id} className="relative pb-9 pl-6 last:pb-0 sm:pl-8">
        <span className={`absolute -left-[9px] top-1.5 size-4 rounded-full border-[3px] border-white ring-2 ${x.is_current ? 'bg-gold-500 ring-gold-500' : 'bg-white ring-navy-700'}`} aria-hidden="true" />
        <div className="flex flex-col gap-x-6 sm:flex-row sm:justify-between">
          <h3 className="font-serif text-xl font-semibold">{x.title}</h3>
          <p className="shrink-0 text-sm font-medium text-gold-700 sm:pt-1.5">{period(x.start_date, x.end_date, x.is_current)}</p>
        </div>
        <p className="mt-0.5 font-medium text-ink">{x.organization_url ? <Ext href={x.organization_url}>{x.organization}</Ext> : x.organization}</p>
        {(x.department || x.location) && <p className="text-[15px] text-muted">{join(x.department, x.location)}</p>}
        <RichText text={x.description} className="mt-2 max-w-[68ch]" />
      </li>
    ))}
  </ol>
);

const education: Render = (c) => c.education.length > 0 && (
  <ul className="divide-y divide-line border-y border-line">
    {c.education.map((e) => (
      <li key={e.id} className="grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[1fr_auto]">
        <div>
          <h3 className="font-serif text-xl font-semibold">{e.degree}</h3>
          <p className="mt-0.5 font-medium text-ink">
            {e.institution && (e.institution_url ? <Ext href={e.institution_url}>{e.institution}</Ext> : e.institution)}
            {e.location && <span className="font-normal text-muted">{e.institution && ', '}{e.location}</span>}
          </p>
          {e.thesis && <p className="mt-2 max-w-[68ch]"><span className="font-semibold text-ink">Thesis:</span> {e.thesis}</p>}
          <RichText text={e.description} className="mt-2 max-w-[68ch]" />
        </div>
        <div className="flex flex-wrap gap-x-4 text-sm sm:block sm:pt-1.5 sm:text-right">
          <p className="font-medium text-gold-700">{period(e.start_date, e.end_date)}</p>
          {e.result && <p className="font-semibold text-ink">{e.result}</p>}
        </div>
      </li>
    ))}
  </ul>
);

const projects: Render = (c) => c.research_projects.length > 0 && (
  <div className="space-y-10">
    {['Ongoing', 'Completed', 'Planned'].map((status) => {
      const list = c.research_projects.filter((p) => p.status === status);
      return list.length > 0 && (
        <div key={status}>
          <h3 className="mb-4 text-base font-semibold">{status}</h3>
          <ul className="space-y-4">
            {list.map((p) => {
              const pubs = c.publications.filter((x) => p.publication_ids.includes(x.id));
              return (
                <li key={p.id} className="rounded-lg border border-line bg-white p-5 sm:p-6">
                  {p.image_path && <img src={imageUrl('project-images', p.image_path)} alt="" loading="lazy" className="mb-4 max-h-72 w-full rounded-md object-cover" />}
                  <h4 className="font-serif text-xl font-semibold leading-snug">{p.title}</h4>
                  <p className="mt-1 text-sm font-medium text-gold-700">{period(p.start_date, p.end_date)}</p>
                  <RichText text={p.description} className="mt-3 max-w-[68ch]" />
                  {(p.objectives || p.methodology) && (
                    <div className="mt-5 grid gap-6 md:grid-cols-2">
                      {p.objectives && <div><h5 className="mb-1 font-semibold text-navy-900">Objectives</h5><RichText text={p.objectives} /></div>}
                      {p.methodology && <div><h5 className="mb-1 font-semibold text-navy-900">Methodology</h5><RichText text={p.methodology} /></div>}
                    </div>
                  )}
                  {p.technologies.length > 0 && (
                    <div className="mt-5"><h5 className="mb-2 font-semibold text-navy-900">Technologies</h5>
                      <ul className="flex flex-wrap gap-2">{p.technologies.map((t) => <li key={t} className="chip">{t}</li>)}</ul></div>
                  )}
                  {(pubs.length > 0 || p.links.length > 0) && (
                    <div className="mt-5"><h5 className="mb-1 font-semibold text-navy-900">Publications, datasets and links</h5>
                      <ul className="space-y-1">
                        {pubs.map((x) => <li key={x.id}><a className="link" href="#/publications">{x.title}</a></li>)}
                        {p.links.map((l, i) => <li key={i}><Ext href={l.url}>{l.label}</Ext></li>)}
                      </ul></div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      );
    })}
  </div>
);

const skills: Render = (c) => {
  const groups = c.skill_categories.map((g) => ({ ...g, items: c.skills.filter((s) => s.category_id === g.id) })).filter((g) => g.items.length);
  return groups.length > 0 && (
    <dl className="grid gap-x-10 gap-y-7 md:grid-cols-2">
      {groups.map((g) => (
        <div key={g.id}>
          <dt className="mb-2.5 font-semibold text-navy-900">{g.name}</dt>
          <dd><ul className="flex flex-wrap gap-2">{g.items.map((s) => <li key={s.id} className="chip">{s.name}</li>)}</ul></dd>
        </div>
      ))}
    </dl>
  );
};

const kinds: Record<string, string> = {
  'Theory and lab course': 'Theory and laboratory courses', 'Theory course': 'Theory courses', 'Laboratory course': 'Laboratory courses',
  'Advising and mentoring': 'Advising and mentoring', 'Teaching activity': 'Other teaching activities',
};
const teaching: Render = (c) => c.teaching_experience.length > 0 && (
  <div className="space-y-8">
    {Object.entries(kinds).map(([kind, heading]) => {
      const list = c.teaching_experience.filter((t) => t.kind === kind);
      return list.length > 0 && (
        <div key={kind}>
          <h3 className="mb-2 text-base font-semibold">{heading}</h3>
          <ul className={list.some((t) => t.description) ? 'divide-y divide-line border-y border-line' : 'grid gap-x-10 sm:grid-cols-2'}>
            {list.map((t) => (
              <li key={t.id} className={list.some((x) => x.description) ? 'py-4' : 'border-t border-line py-3'}>
                <h4 className="font-serif text-lg font-semibold leading-snug">
                  {t.url ? <Ext href={t.url} className="hover:underline">{t.title}</Ext> : t.title}
                  {t.course_code && <span className="ml-2 font-sans text-sm font-normal text-muted">{t.course_code}</span>}
                </h4>
                {(t.level || t.term || t.institution) && <p className="text-[15px] text-muted">{join(t.level, t.term, t.institution)}</p>}
                <RichText text={t.description} className="mt-1 max-w-[68ch]" />
              </li>
            ))}
          </ul>
        </div>
      );
    })}
  </div>
);

const achievements: Render = (c) => c.achievements.length > 0 && (
  <ul className="divide-y divide-line border-y border-line">
    {c.achievements.map((a) => (
      <li key={a.id} className="py-5">
        <div className="flex flex-col gap-x-6 sm:flex-row sm:justify-between">
          <h3 className="font-serif text-lg font-semibold leading-snug">{a.title}</h3>
          {a.year && <p className="shrink-0 text-sm font-medium text-gold-700 sm:pt-1">{a.year}</p>}
        </div>
        {a.issuer && <p className="mt-0.5 text-[15px] text-muted">{a.issuer}</p>}
        <RichText text={a.description} className="mt-2 max-w-[68ch]" />
        {a.certificate_path && <Attachment bucket="achievement-certificates" path={a.certificate_path} />}
      </li>
    ))}
  </ul>
);

const training: Render = (c) => c.training_workshops.length > 0 && (
  <ul className="grid gap-4 md:grid-cols-2">
    {c.training_workshops.map((t) => (
      <li key={t.id} className="rounded-lg border border-line bg-white p-5">
        <h3 className="font-serif text-lg font-semibold leading-snug">{t.title}</h3>
        {(t.organizer || t.location) && <p className="mt-1 text-[15px] text-ink">{join(t.organizer, t.location)}</p>}
        {t.date && <p className="text-sm font-medium text-gold-700">{t.date}</p>}
        <RichText text={t.description} className="mt-2 text-[15px]" />
        {t.certificate_path && <Attachment bucket="training-certificates" path={t.certificate_path} />}
      </li>
    ))}
  </ul>
);

const contact: Render = (c, preview) => {
  const i = c.contact_information;
  if (!i) return null;
  const form = c.site_settings?.contact_form_enabled ?? false;
  const row = (icon: string, label: string, value: ReactNode) => value && (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3">
      <dt className="contents"><Icon name={icon} className="mt-0.5 size-5 text-navy-700" /><span className="text-sm text-muted">{label}</span></dt>
      <dd className="col-start-2 whitespace-pre-line text-ink">{value}</dd>
    </div>
  );
  return (
    <div className={`grid gap-10 ${form ? 'lg:grid-cols-[2fr_3fr]' : ''}`}>
      <div>
        <dl className="space-y-4">
          {row('mail', 'Email', i.email && <a className="link break-all" href={`mailto:${i.email}`}>{i.email}</a>)}
          {row('mail', 'Alternate email', i.alternate_email && <a className="link break-all" href={`mailto:${i.alternate_email}`}>{i.alternate_email}</a>)}
          {row('phone', 'Phone', i.phone && <a className="link" href={`tel:${i.phone.replace(/[^\d+]/g, '')}`}>{i.phone}</a>)}
          {row('building', 'Office', i.office)}
          {row('pin', 'Address', i.address)}
          {row('clock', 'Office hours', i.office_hours)}
        </dl>
        <RichText text={i.note} className="mt-5" />
      </div>
      {form && <ContactForm preview={preview} />}
    </div>
  );
};

export function ProfileLinks({ content, className = '' }: { content: SiteContent; className?: string }) {
  if (!content.academic_links.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-5 ${className}`} aria-label="Academic and social profiles">
      {content.academic_links.map((l) => <li key={l.id}><Ext href={l.url} className="link inline-flex min-h-11 items-center gap-1 text-[15px]">{l.label || l.platform}<Icon name="external" className="size-3.5" /></Ext></li>)}
    </ul>
  );
}

const profiles: Render = (c) => c.academic_links.length > 0 && (
  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {c.academic_links.map((l) => (
      <li key={l.id}>
        <Ext href={l.url} className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-line bg-white px-5 font-semibold text-navy-900 transition-colors hover:border-navy-700">
          {l.label || l.platform}<Icon name="external" className="size-4 text-muted" />
        </Ext>
      </li>
    ))}
  </ul>
);

const references: Render = (c) => c.academic_references.length > 0 && (
  <ul className="grid gap-4 md:grid-cols-2">
    {c.academic_references.map((r) => (
      <li key={r.id} className="rounded-lg border border-line bg-white p-5">
        <h3 className="font-serif text-lg font-semibold">{r.name}</h3>
        {r.position && <p className="text-ink">{r.position}</p>}
        {r.organization && <p className="text-[15px]">{r.organization}</p>}
        {r.email && <p className="mt-2"><a className="link break-all" href={`mailto:${r.email}`}>{r.email}</a></p>}
        {r.phone && <p>{r.phone}</p>}
      </li>
    ))}
  </ul>
);

export function CvButton({ content }: { content: SiteContent }) {
  const cv = content.cv_documents.find((d) => d.is_active);
  if (!cv) return null;
  return <FileLink bucket="cv-documents" path={cv.file_path} downloadAs={`${content.profiles?.name ?? 'CV'} - CV.pdf`} className="btn btn-primary"><Icon name="download" />Download CV</FileLink>;
}

const builtin: Record<string, Render> = { about, interests, experience, education, publications: (c) => c.publications.length > 0 && <Publications content={c} />, projects, skills, teaching, achievements, training, profiles, references, contact };

/** Returns null when a section has nothing to show, so empty sections never appear. */
export function renderSection(s: Section, c: SiteContent, preview: boolean): ReactNode {
  const own = s.kind === 'builtin' ? builtin[s.key ?? '']?.(c, preview) : null;
  if (!own && !s.body?.trim()) return null;
  return <>{s.body && <RichText text={s.body} className="mb-6 max-w-[68ch]" />}{own}</>;
}
