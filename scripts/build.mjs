// Builds the site and writes the published content into index.html, so search
// engines and link previews see real text and visitors see it instantly.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { build, loadEnv } from 'vite';

const env = { ...loadEnv('production', process.cwd(), ''), ...process.env };
const supabaseUrl = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const siteUrl = (env.SITE_URL || '').replace(/\/+$/, '');

function stop(message) { console.error(`\nBuild stopped: ${message}\n`); process.exit(1); }
if (!supabaseUrl || !key) stop('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are not set. See docs/SETUP.md.');
let role = '';
try { role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role; } catch { /* new-style key */ }
if (key.startsWith('sb_secret_') || role === 'service_role') stop('a SECRET key was given. Use the publishable (or anon) key: this one would be visible to everyone.');

const res = await fetch(`${supabaseUrl}/rest/v1/rpc/get_site_content`, { headers: { apikey: key } }).catch((e) => stop(`the database could not be reached (${e.cause?.code ?? e.message}). If the Supabase project is paused, open it in the Supabase dashboard and choose Resume project.`));
if (!res.ok) stop(`the database answered ${res.status}. Has supabase/migrations/setup-all.sql been run?`);
const content = await res.json();

await build();
await build({ build: { ssr: 'src/entry-server.tsx', outDir: '.ssr', copyPublicDir: false }, logLevel: 'warn' });
const { render, pageTitle } = await import(new URL('../.ssr/entry-server.js', import.meta.url));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
const p = content.profiles;
const settings = content.site_settings ?? {};
const pageUrl = siteUrl ? `${siteUrl}/` : '';
const imageAddress = (bucket, path) => (!path ? '' : path.startsWith('./') ? (pageUrl ? pageUrl + path.slice(2) : '') : `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`);

const csp = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob: ${new URL(supabaseUrl).origin}; font-src 'self' data:; connect-src 'self' ${new URL(supabaseUrl).origin}; object-src 'none'; base-uri 'self'; form-action 'self'`;
const security = `<meta http-equiv="Content-Security-Policy" content="${csp}" /><meta name="referrer" content="strict-origin-when-cross-origin" />`;

const shell = await readFile('dist/index.html', 'utf8');
const page = (head, app, data) => shell.replace('<!--head-->', () => security + head).replace('<!--app-->', () => app).replace('<!--snapshot-->', () => data);

// Unknown addresses: a small page that leads home. The site itself never needs it, thanks to HashRouter.
const title = p ? p.name : 'Portfolio';
await writeFile('dist/404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | ${esc(title)}</title><style>body{font:18px/1.6 system-ui,sans-serif;color:#1c2430;max-width:34rem;margin:20vh auto;padding:0 20px}a{color:#2a4f8a}</style></head><body><h1>Page not found</h1><p>This address does not exist. <a href="${esc(pageUrl || '/')}">Go to the home page</a></p></body></html>`);

if (p) {
  const fullTitle = pageTitle(content);
  const description = settings.meta_description || p.intro || [p.designation, p.department, p.institution].filter(Boolean).join(', ');
  const image = imageAddress('profile-images', settings.share_image_path || p.photo_path);
  const person = {
    '@type': 'Person', '@id': `${pageUrl}#person`, name: p.name, jobTitle: p.designation ?? undefined, url: pageUrl || undefined, image: image || undefined,
    worksFor: p.institution ? { '@type': 'CollegeOrUniversity', name: p.institution, url: p.institution_url ?? undefined } : undefined,
    knowsAbout: content.research_interests.map((i) => i.name), sameAs: content.academic_links.map((l) => l.url),
  };
  const articles = content.publications.map((x) => ({
    '@type': 'ScholarlyArticle', headline: x.title, author: x.authors.split(/,\s*(?:and\s+)?/).map((name) => ({ '@type': 'Person', name })),
    datePublished: x.year ? String(x.year) : undefined, isPartOf: x.venue ? { '@type': 'PublicationVolume', name: x.venue } : undefined,
    url: x.doi ? `https://doi.org/${x.doi}` : x.url ?? undefined,
  }));
  const meta = (attr, name, value) => (value ? `<meta ${attr}="${name}" content="${esc(value)}" />` : '');
  const head = [
    `<title>${esc(fullTitle)}</title>`, meta('name', 'description', description), meta('name', 'author', p.name),
    pageUrl && `<link rel="canonical" href="${esc(pageUrl)}" />`,
    meta('property', 'og:type', 'profile'), meta('property', 'og:title', fullTitle), meta('property', 'og:description', description),
    meta('property', 'og:url', pageUrl), meta('property', 'og:image', image), meta('property', 'og:site_name', p.name),
    meta('name', 'twitter:card', 'summary'), meta('name', 'twitter:title', fullTitle), meta('name', 'twitter:description', description), meta('name', 'twitter:image', image),
    `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': [{ '@type': 'ProfilePage', url: pageUrl || undefined, dateModified: content.last_updated, mainEntity: { '@id': `${pageUrl}#person` } }, person, ...articles] })}</script>`,
  ].filter(Boolean).join('\n    ');
  await writeFile('dist/index.html', page(head, render(content), `<script type="application/json" id="site-content">${json(content)}</script>`));
} else {
  await writeFile('dist/index.html', page(`<title>${esc(title)}</title>`, '', ''));
}

await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n${pageUrl ? `Sitemap: ${pageUrl}sitemap.xml\n` : ''}`);
if (pageUrl) await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(pageUrl)}</loc><lastmod>${(content.last_updated ?? '').slice(0, 10)}</lastmod></url></urlset>\n`);
await writeFile('dist/.nojekyll', '');
await rm('.ssr', { recursive: true, force: true });
console.log(`\nBuilt ${p ? p.name : 'an empty site'}: ${content.publications.length} publications, ${content.site_sections.length} sections.`);
