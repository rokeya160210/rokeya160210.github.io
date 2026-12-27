import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Section, SiteContent } from '../lib/types';
import { imageUrl } from '../lib/files';
import { formatDate } from '../lib/format';
import { CvButton, ProfileLinks, renderSection } from './sections';
import { Icon } from './ui';

const anchor = (s: Section) => s.key || `section-${s.id}`;

function Header({ name, sections }: { name: string; sections: Section[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
    }, { rootMargin: '-25% 0px -65% 0px' });
    document.querySelectorAll('main section[id]').forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  const link = (s: Section, className: string) => (
    <a href={`#/${anchor(s)}`} className={className} aria-current={active === anchor(s) ? 'location' : undefined} onClick={() => setOpen(false)}>{s.nav_label || s.title}</a>
  );
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#/" className="truncate font-serif text-xl font-semibold text-navy-900" onClick={() => setOpen(false)}>{name}</a>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex gap-1">
            {sections.filter((s) => s.show_in_nav).slice(0, 8).map((s) => (
              <li key={s.id}>{link(s, 'block whitespace-nowrap rounded-md px-3 py-2 text-[15px] font-medium text-body transition-colors hover:bg-navy-50 hover:text-navy-900 aria-[current]:text-navy-900 aria-[current]:underline aria-[current]:decoration-gold-500 aria-[current]:decoration-2 aria-[current]:underline-offset-8')}</li>
            ))}
          </ul>
        </nav>
        <button ref={toggle} type="button" className="btn-icon -mr-2 lg:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
          <Icon name={open ? 'close' : 'menu'} className="size-6" /><span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white px-5 py-3 shadow-lg sm:px-8 lg:hidden">
          <ul className="grid sm:grid-cols-2">{sections.map((s) => <li key={s.id}>{link({ ...s, nav_label: null }, 'flex min-h-12 items-center text-base font-medium text-navy-900')}</li>)}</ul>
        </nav>
      )}
    </header>
  );
}

function Hero({ content }: { content: SiteContent }) {
  const p = content.profiles!;
  return (
    <div id="top" className="border-b border-line bg-mist">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-10 sm:px-8 sm:py-16 md:grid-cols-[1fr_auto] md:gap-14 lg:py-20">
        <div className="order-2 min-w-0 md:order-1">
          <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">{p.name}</h1>
          <p className="mt-4 text-lg font-semibold text-ink">{p.designation}</p>
          <p className="text-lg">{p.department}{p.institution && <><br />{p.institution_url ? <a className="link" href={p.institution_url}>{p.institution}</a> : p.institution}</>}</p>
          {p.intro && <p className="mt-5 max-w-[58ch] text-lg leading-relaxed text-ink">{p.intro}</p>}
          {content.research_interests.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Research interests">{content.research_interests.map((i) => <li key={i.id} className="chip">{i.name}</li>)}</ul>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <CvButton content={content} />
            {content.contact_information?.email && <a className={`btn ${content.cv_documents.some((d) => d.is_active) ? 'btn-secondary' : 'btn-primary'}`} href={`mailto:${content.contact_information.email}`}><Icon name="mail" />Email</a>}
            <ProfileLinks content={content} className="sm:ml-2" />
          </div>
        </div>
        {p.photo_path && (
          <img src={imageUrl('profile-images', p.photo_path)} alt={`Portrait of ${p.name}`} width={436} height={545} fetchPriority="high"
            className="order-1 aspect-4/5 w-36 rounded-lg border border-line object-cover object-top sm:w-48 md:order-2 md:w-60 lg:w-72" />
        )}
      </div>
    </div>
  );
}

/** "#/publications" scrolls to that section, on a click and after a page refresh. */
function useScrollToSection(ready: boolean, enabled: boolean) {
  const { pathname, key } = useLocation();
  useEffect(() => {
    if (!ready || !enabled) return;
    const id = decodeURIComponent(pathname.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
    else if (key !== 'default') window.scrollTo(0, 0);
  }, [pathname, key, ready, enabled]);
}

export function Site({ content, preview = false }: { content: SiteContent; preview?: boolean }) {
  useScrollToSection(Boolean(content.profiles), !preview);
  const p = content.profiles;
  if (!p) return <main className="mx-auto max-w-xl px-5 py-24 text-center"><h1 className="font-serif text-3xl font-semibold">Coming soon</h1><p className="mt-3">This portfolio has not been published yet.</p></main>;

  const visible = content.site_sections.map((section) => ({ section, node: renderSection(section, content, preview) })).filter((x) => x.node);
  const sections = visible.map((v) => v.section);
  return (
    <>
      <a href="#/" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only z-50 bg-white px-4 py-3 font-semibold text-navy-900 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <Header name={p.name} sections={sections} />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero content={content} />
        {visible.map(({ section: s, node }, i) => (
          <section key={s.id} id={anchor(s)} aria-labelledby={`${anchor(s)}-title`} className={i % 2 ? 'border-y border-line bg-mist' : ''}>
            <div className="mx-auto grid max-w-6xl gap-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
              <div>
                <h2 id={`${anchor(s)}-title`} className="font-serif text-2xl font-semibold leading-tight sm:text-3xl lg:sticky lg:top-24 lg:text-2xl">{s.title}</h2>
                {s.subtitle && <p className="mt-2 text-[15px]">{s.subtitle}</p>}
              </div>
              <div className="min-w-0">{node}</div>
            </div>
          </section>
        ))}
      </main>
      <footer className="bg-navy-950 text-navy-100">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <nav aria-label="Footer"><ul className="flex flex-wrap gap-x-6">{sections.map((s) => <li key={s.id}><a className="inline-flex min-h-11 items-center text-[15px] hover:text-white hover:underline" href={`#/${anchor(s)}`}>{s.nav_label || s.title}</a></li>)}</ul></nav>
          <div className="mt-5 flex flex-col gap-1 border-t border-navy-800 pt-5 text-sm sm:flex-row sm:justify-between">
            <p>© {new Date(content.last_updated ?? Date.now()).getUTCFullYear()} {p.name}. {content.site_settings?.footer_text || 'All rights reserved.'}</p>
            {content.last_updated && content.site_settings?.show_last_updated && <p>Last updated {formatDate(content.last_updated)}</p>}
          </div>
        </div>
      </footer>
    </>
  );
}
