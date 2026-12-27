// Uses the dashboard like a person would, and checks the result as a separate, signed-out visitor.
// The site is built once and never rebuilt here, so every change seen by the visitor came live from Supabase.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
import { ADMIN, OTHER, finish, root, test, users, URL_ } from './setup.mjs';

const DB = process.env.TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const MAIL = process.env.TEST_MAIL_URL ?? 'http://127.0.0.1:54324';
const sql = (q) => execFileSync('psql', [DB, '-qAtc', q]).toString().trim();
const { adminId } = await users();
sql(`insert into public.admin_users (user_id) values ('${adminId}'); delete from public.contact_messages;`);
const servers = [await serve(4173), await serve(4174, '/my-repo/')];
const site = 'http://localhost:4173/';
writeFileSync('/tmp/test.pdf', '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>');
writeFileSync('/tmp/fake.pdf', 'this is not a pdf');

const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const options = { reducedMotion: 'reduce', viewport: { width: 1366, height: 900 } };
const adminContext = await browser.newContext(options), visitorContext = await browser.newContext(options);
const a = await adminContext.newPage(), v = await visitorContext.newPage();
a.setDefaultTimeout(8000); v.setDefaultTimeout(8000);
const errors = []; for (const p of [a, v]) p.on('pageerror', (e) => errors.push(e.message));
const step = async (name, fn) => { try { const r = await fn(); test(name, r !== false, r === false ? 'unexpected result' : ''); } catch (e) { test(name, false, e.message.split('\n').slice(0, 3).join(' ')); } };
const go = (p) => a.goto(`${site}#/admin/${p}`);
const button = (name, scope = a) => scope.getByRole('button', { name, exact: true });
const toast = (t) => a.getByText(t).first().waitFor();
/** What a signed-out visitor sees right now, after a normal page load. */
const visitorSees = async (text) => { const wait = v.waitForResponse((r) => r.url().includes('get_site_content')); await v.goto('about:blank'); await v.goto(site); await wait; await v.waitForTimeout(150); return (await v.locator('main').textContent()).includes(text); };

// --- sign in
await step('dashboard address without login shows the login page', async () => { await go('publications'); await a.getByRole('heading', { name: 'Admin login' }).waitFor(); return a.url().endsWith('#/admin/login'); });
const login = async (u) => { await a.getByLabel('Email').fill(u.email); await a.getByLabel('Password').fill(u.password); await button('Log in').click(); };
await step('wrong password is refused', async () => { await login({ ...ADMIN, password: 'wrong-password-123' }); await a.getByText('not correct').waitFor(); });
await step('signed-in account that is not an admin gets no access', async () => { await login(OTHER); await a.getByRole('heading', { name: 'No access' }).waitFor(); await button('Sign out').click(); await a.getByRole('heading', { name: 'Admin login' }).waitFor(); });
await step('administrator logs in', async () => { await login(ADMIN); await a.getByRole('heading', { name: 'Overview' }).waitFor(); });
await step('refresh keeps the session and the page', async () => { await go('education'); await a.reload(); await a.getByRole('heading', { name: 'Education' }).waitFor(); });

// --- every list: create, read, edit, draft, preview, hide, delete
const lists = [
  ['publications', 'publication', { Title: 'Zeta study', Authors: 'Rokeya Akter, B. Person' }, 'Title'], ['projects', 'research project', { Title: 'Zeta study' }, 'Title'],
  ['experience', 'position', { Position: 'Zeta study', Organization: 'Org' }, 'Position'], ['education', 'qualification', { 'Degree or certificate': 'Zeta study' }, 'Degree or certificate'],
  ['skills', 'skill', { Skill: 'Zeta study' }, 'Skill', { Category: 'Databases' }], ['teaching', 'teaching item', { 'Course or activity': 'Zeta study' }, 'Course or activity'],
  ['achievements', 'achievement', { Title: 'Zeta study' }, 'Title'], ['training', 'training or workshop', { Name: 'Zeta study' }, 'Name'], ['interests', 'research interest', { Interest: 'Zeta study' }, 'Interest'],
  ['links', 'profile link', { Link: 'orcid.org/0000-0000-0000-0000', 'Text to show instead of the platform name': 'Zeta study' }, 'Text to show instead of the platform name'],
  ['sections', 'section', { Heading: 'Zeta study', Text: 'Some text.' }, 'Heading'],
];
const field = (label) => a.getByRole('main').getByLabel(new RegExp(`^${label.replace(/[()]/g, '\\$&')}( \\(required\\))?$`));
const open = (title) => a.getByRole('link', { name: `Edit: ${title}`, exact: true }).click();
for (const [path, one, values, main, selects] of lists) {
  await step(`${path}: create, visible to visitors at once`, async () => {
    await go(path); await a.getByRole('link', { name: `Add ${one}`, exact: true }).click();
    for (const [k, x] of Object.entries(values)) await field(k).fill(x);
    for (const [k, x] of Object.entries(selects ?? {})) await field(k).selectOption({ label: x });
    await button('Save and publish').click(); await toast('It is on the website now'); return visitorSees('Zeta study');
  });
  await step(`${path}: draft edit stays private, preview shows it`, async () => {
    await open('Zeta study'); await field(main).fill('Zeta draft'); await button('Preview').click();
    await a.getByText('Visitors do not see this version').waitFor(); if (!(await a.locator('#main').textContent()).includes('Zeta draft')) return false;
    if ((await visitorSees('Zeta draft')) || !(await visitorSees('Zeta study'))) return false;
    await a.getByRole('link', { name: 'Back to editing' }).click(); await a.getByText('an edit that is not published').waitFor();
  });
  await step(`${path}: publish the edit`, async () => { await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: Zeta draft', exact: true }).waitFor(); return (await visitorSees('Zeta draft')) && !(await visitorSees('Zeta study')) && sql('select count(*) from content_drafts') === '0'; });
  await step(`${path}: hide and publish again`, async () => { await button('Hide: Zeta draft').click(); await button('Publish: Zeta draft').waitFor(); if (await visitorSees('Zeta draft')) return false; await button('Publish: Zeta draft').click(); await button('Hide: Zeta draft').waitFor(); return visitorSees('Zeta draft'); });
  await step(`${path}: delete asks first, then deletes`, async () => {
    await button('Delete: Zeta draft').click(); await button('Cancel', a.getByRole('dialog')).click(); if (!(await a.getByText('Zeta draft').count())) return false;
    await button('Delete: Zeta draft').click(); await button('Delete', a.getByRole('dialog')).click(); await a.getByRole('link', { name: 'Edit: Zeta draft', exact: true }).waitFor({ state: 'detached' }); return !(await visitorSees('Zeta draft'));
  });
}
await step('references: hidden from visitors while the section is off, shown when on', async () => {
  if (await visitorSees('Dr. G M Atiqur Rahaman')) return false;
  await go('sections'); await button('Publish: Academic references').click(); await button('Hide: Academic references').waitFor(); if (!(await visitorSees('Dr. G M Atiqur Rahaman'))) return false;
  await button('Hide: Academic references').click(); await button('Publish: Academic references').waitFor(); return !(await visitorSees('Dr. G M Atiqur Rahaman'));
});
await step('skill categories: new category appears once it has a skill; deleting removes both', async () => {
  await go('skill-categories/new'); await field('Category name').fill('Zeta tools'); await button('Save and publish').click(); await toast('on the website now');
  await go('skills/new'); await field('Skill').fill('Zeta lang'); await field('Category').selectOption({ label: 'Zeta tools' }); await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: Zeta lang' }).waitFor();
  if (!(await visitorSees('Zeta tools')) || !(await visitorSees('Zeta lang'))) return false;
  await go('skill-categories'); await button('Delete: Zeta tools').click(); await a.getByText('together with the 1 skill in it').waitFor(); await button('Delete', a.getByRole('dialog')).click(); await a.getByRole('link', { name: 'Edit: Zeta tools' }).waitFor({ state: 'detached' }); return !(await visitorSees('Zeta lang'));
});

// --- forms
await step('required fields and bad values are explained', async () => {
  await go('publications/new'); await field('Year').fill('20x5'); await field('DOI').fill('abc'); await field('Publication link').fill('javascript:alert(1)'); await button('Save and publish').click();
  for (const t of ['Title is required.', 'Authors is required.', 'Enter a whole number', 'A DOI starts with', 'Enter a full link']) await a.getByText(t).first().waitFor();
});
await step('leaving an unsaved form asks first', async () => { await a.getByRole('link', { name: 'Education', exact: true }).click(); await a.getByText('Leave without saving?').waitFor(); await button('Cancel', a.getByRole('dialog')).click(); if (!a.url().includes('publications/new')) return false; await a.getByRole('link', { name: 'Education', exact: true }).click(); await button('Leave page').click(); await a.getByRole('heading', { name: 'Education' }).waitFor(); });
await step('order change is saved and shown to visitors', async () => {
  await go('interests'); await button('Move down: Human Computer Interaction').click(); await toast('New order saved'); await visitorSees('');
  const order = await v.locator('#interests li h3').allTextContents(); await button('Move up: Human Computer Interaction').click(); await a.waitForTimeout(400); return order[1] === 'Human Computer Interaction';
});
await step('project: technologies, dataset link and related publication', async () => {
  await go('projects/new'); await field('Title').fill('Zeta project'); await field('Technologies').fill('Python, PyTorch'); await a.getByLabel(/^Internet Disconnection/).check();
  await button('Add link').click(); await a.getByLabel('Datasets and links: name 1').fill('Zeta dataset'); await a.getByLabel('Datasets and links: address 1').fill('https://example.org/data');
  await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: Zeta project' }).waitFor(); await visitorSees(''); const t = await v.locator('#projects').textContent();
  await button('Delete: Zeta project').click(); await button('Delete', a.getByRole('dialog')).click(); await a.getByRole('link', { name: 'Edit: Zeta project' }).waitFor({ state: 'detached' });
  return ['PyTorch', 'Zeta dataset', 'Internet Disconnection'].every((x) => t.includes(x));
});

// --- files
const count = (b) => Number(sql(`select count(*) from storage.objects where bucket_id='${b}'`));
await step('publication PDF: fake file refused, real file opens for visitors, replaced and deleted files are removed', async () => {
  await go('publications/new'); await field('Title').fill('Zeta paper'); await field('Authors').fill('A'); await field('PDF').setInputFiles('/tmp/fake.pdf'); await a.getByText('This file cannot be used here').waitFor();
  await field('PDF').setInputFiles('/tmp/test.pdf'); await button('Open file').waitFor(); await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: Zeta paper' }).waitFor();
  await visitorSees(''); await v.getByLabel('Search by title or author').fill('zeta paper');
  const [tab] = await Promise.all([visitorContext.waitForEvent('page'), button('PDF', v).click()]); await tab.waitForURL(/token=/, { waitUntil: 'commit' }).catch(() => {}); const ok = (await fetch(tab.url())).headers.get('content-type') === 'application/pdf'; await tab.close();
  await open('Zeta paper'); await field('PDF').setInputFiles('/tmp/test.pdf'); await a.getByText('Uploading').waitFor({ state: 'detached' }); await a.waitForTimeout(300); await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: Zeta paper' }).waitFor(); const one = count('publication-pdfs');
  await button('Delete: Zeta paper').click(); await button('Delete', a.getByRole('dialog')).click(); await a.getByRole('link', { name: 'Edit: Zeta paper' }).waitFor({ state: 'detached' }); return ok && one === 1 && count('publication-pdfs') === 0;
});
await step('certificate upload shows a link to visitors', async () => { await go('achievements'); await open('BRAC Bank Medhabikash scholarship for SSC'); await field('Certificate').setInputFiles('/tmp/test.pdf'); await button('Open file').waitFor(); await button('Save and publish').click(); await toast('on the website now'); const seen = (await visitorSees('View certificate')); await a.waitForTimeout(200); await open('BRAC Bank Medhabikash scholarship for SSC'); await button('Remove').click(); await button('Save and publish').click(); await a.getByRole('link', { name: 'Edit: BRAC Bank Medhabikash scholarship for SSC' }).waitFor(); return seen && !(await visitorSees('View certificate')) && count('achievement-certificates') === 0; });
await step('CV: upload, download as a visitor, second version, switch back, delete', async () => {
  await visitorSees(''); if (await button('Download CV', v).count()) return false;
  writeFileSync('/tmp/CV one.pdf', '%PDF-1.4 one'); writeFileSync('/tmp/CV two.pdf', '%PDF-1.4 two'); const { readFileSync } = await import('node:fs');
  const download = async () => { await visitorSees(''); const [d] = await Promise.all([v.waitForEvent('download'), button('Download CV', v).click()]); return [d.suggestedFilename(), readFileSync(await d.path(), 'utf8')]; };
  await go('cv'); await a.getByLabel('Upload a new CV').setInputFiles('/tmp/CV one.pdf'); await a.getByText('CV one', { exact: true }).waitFor(); const first = await download();
  await a.getByLabel('Upload a new CV').setInputFiles('/tmp/CV two.pdf'); await a.getByText('CV two', { exact: true }).waitFor(); const second = await download();
  await button('Make active').click(); await toast('This CV is active now'); const third = await download();
  for (let i = 0; i < 2; i++) { await button('Delete').first().click(); await button('Delete', a.getByRole('dialog')).click(); await a.waitForTimeout(500); }
  await visitorSees(''); return first[0] === 'Rokeya Akter - CV.pdf' && first[1].endsWith('one') && second[1].endsWith('two') && third[1].endsWith('one') && count('cv-documents') === 0 && !(await button('Download CV', v).count());
});
await step('profile photo: upload replaces the picture for visitors', async () => {
  await go('profile'); await field('Profile photo').setInputFiles('public/profile.jpg'); await a.locator('img[alt="Current picture"][src*="/storage/"]').waitFor(); await button('Save and publish').click(); await toast('on the website now'); await visitorSees('');
  const ok = await v.locator('img[alt^="Portrait"]').evaluate((i) => i.decode().then(() => i.src.includes('/storage/v1/object/public/profile-images/') && i.naturalWidth > 0));
  sql("update profiles set photo_path = './profile.jpg'"); await root.storage.from('profile-images').remove(sql("select name from storage.objects where bucket_id='profile-images'").split('\n')); return ok;
});

// --- single pages
for (const [path, label, table, col] of [['profile', 'Designation', 'profiles', 'designation'], ['about', 'Teaching interests', 'profiles', 'teaching_interests'], ['contact', 'Office', 'contact_information', 'office'], ['settings', 'Footer text', 'site_settings', 'footer_text']]) {
  await step(`${path}: draft, discard, publish`, async () => {
    const before = sql(`select coalesce(${col}, '') from ${table}`); await go(path); await field(label).fill('Zeta value'); await button('Save as draft').click(); await a.getByText('an edit that is not published').waitFor();
    if (sql(`select coalesce(${col}, '') from ${table}`) !== before) return false; await button('Discard edit').click(); await button('Discard edit', a.getByRole('dialog')).click(); await a.getByText('an edit that is not published').waitFor({ state: 'detached' }); if ((await field(label).inputValue()) !== before) return false;
    await field(label).fill('Zeta value'); await button('Save and publish').click(); await toast('on the website now'); await visitorSees(''); const ok = (await v.locator('body').textContent()).includes('Zeta value');
    await a.waitForTimeout(200); await field(label).fill(before); await button('Save and publish').click(); await a.waitForTimeout(600); return ok && sql(`select coalesce(${col}, '') from ${table}`) === before;
  });
}
await step('publish all drafts from the overview', async () => {
  await go('contact'); await field('Office').fill('Zeta room'); await button('Save as draft').click(); await a.getByText('an edit that is not published').waitFor(); await go(''); await button('Publish all').click(); await button('Publish all', a.getByRole('dialog')).click(); await toast('All edits are published'); const ok = await visitorSees('Zeta room'); sql('update contact_information set office = null'); return ok;
});
await step('dashboard search, filter and sort', async () => { await go('publications'); await a.getByLabel('Search', { exact: true }).fill('Heliyon'); if ((await a.getByRole('link', { name: /^Edit:/ }).count()) !== 1) return false; await a.getByLabel('Search', { exact: true }).fill(''); await a.getByLabel('Status').selectOption('Submitted'); if ((await a.getByRole('link', { name: /^Edit:/ }).count()) !== 3) return false; await a.getByLabel('Status').selectOption(''); await a.getByLabel('Sort by').selectOption('title'); return (await a.getByRole('link', { name: /^Edit:/ }).first().getAttribute('aria-label')).includes('AdTriMaR'); });
await step('backup downloads', async () => { await go('account'); const [d] = await Promise.all([a.waitForEvent('download'), button('Download backup').click()]); return d.suggestedFilename().endsWith('.json'); });

// --- public site
await step('public search, filters, sort, show more', async () => {
  await visitorSees(''); const n = () => v.locator('#publications li[id^=publication-]').count(); if ((await n()) !== 8) return false; await v.getByRole('button', { name: /Show 7 more/ }).click(); if ((await n()) !== 15) return false;
  await v.getByLabel('Search by title or author').fill('mondal'); if ((await n()) !== 1) return false; await v.getByLabel('Search by title or author').fill(''); await v.getByLabel('Year').selectOption('2022'); if ((await n()) !== 3) return false; await v.getByLabel('Type').selectOption('Journal article'); if ((await n()) !== 1) return false; await v.getByLabel('Status').selectOption('Submitted'); await v.getByText('No publications match').waitFor(); await button('Clear filters', v).click(); return (await n()) === 15;
});
await step('section address works after refresh', async () => { await v.goto(site + '#/publications'); await v.reload(); await v.waitForTimeout(400); const y = await v.locator('#publications').evaluate((e) => e.getBoundingClientRect().top); return Math.abs(y - 88) < 30; });
await step('phone menu opens, moves to a section and closes', async () => { await v.setViewportSize({ width: 390, height: 800 }); await button('Open menu', v).click(); await v.locator('#mobile-menu').getByRole('link', { name: 'Teaching experience' }).click(); await v.waitForTimeout(300); const y = await v.locator('#teaching').evaluate((e) => e.getBoundingClientRect().top); const open = await v.locator('#mobile-menu').count(); await v.setViewportSize({ width: 1366, height: 900 }); return !open && Math.abs(y - 88) < 30; });
await step('works from a repository folder, with refresh', async () => { const p = await visitorContext.newPage(); const missing = []; p.on('response', (r) => r.status() === 404 && missing.push(r.url())); await p.goto('http://localhost:4174/my-repo/#/admin/login'); await p.getByRole('heading', { name: 'Admin login' }).waitFor(); await p.reload(); await p.getByRole('heading', { name: 'Admin login' }).waitFor(); await p.goto('http://localhost:4174/my-repo/'); await p.locator('#publications').waitFor(); const ok = await p.locator('img[alt^="Portrait"]').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)); await p.close(); return ok && missing.length === 0; });
await step('unknown address gives the 404 page', async () => { const r = await v.goto(site + 'old-page'); return r.status() === 404 && (await v.getByRole('heading', { name: 'Page not found' }).count()) === 1; });
await step('saved copy is shown when the server is down', async () => { const c = await browser.newContext(options); const p = await c.newPage(); await p.route('**/rest/v1/**', (r) => r.abort()); await p.goto(site); await p.waitForTimeout(500); const ok = (await p.locator('main').textContent()).includes('Heliyon'); await c.close(); return ok; });
await step('page source has title, description, share data and publications', async () => { const h = await (await fetch(site)).text(); return ['<title>Rokeya Akter | Lecturer', 'og:image', 'application/ld+json', 'rel="canonical"', 'Colon and lung cancer classification'].every((x) => h.includes(x)); });
await step('contact form: message reaches the dashboard, can be read and deleted', async () => {
  await v.goto(site + '#/contact'); await v.waitForTimeout(2700); await v.getByLabel('Your name').fill('Zeta Visitor'); await v.getByLabel('Your email').fill('visitor@example.test'); await v.getByLabel('Message', { exact: true }).fill('Hello from the test.'); await button('Send message', v).click(); await v.getByText('Your message has been sent').waitFor();
  await go('messages'); await a.reload(); await a.getByText('Hello from the test.').waitFor(); await button('Mark as read').click(); await button('Mark as new').waitFor(); await button('Delete').click(); await button('Delete', a.getByRole('dialog')).click(); await a.getByText('No messages yet').waitFor();
});

// --- password and sign out
await step('sign out closes the dashboard', async () => { await button('Sign out').click(); await a.getByRole('heading', { name: 'Admin login' }).waitFor(); await go('publications'); await a.waitForTimeout(300); return a.url().endsWith('#/admin/login'); });
await step('password reset by email, opened in a different browser', async () => {
  await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE' }); await button('Forgot password?').click(); await a.getByLabel('Email').fill(ADMIN.email); await button('Send reset link').click(); await a.getByText('an email with a link is on its way').waitFor();
  let id; for (let i = 0; i < 20 && !id; i++) { await a.waitForTimeout(250); id = (await (await fetch(`${MAIL}/api/v1/messages`)).json()).messages[0]?.ID; }
  const link = (await (await fetch(`${MAIL}/api/v1/message/${id}`)).json()).HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&');
  const c = await browser.newContext(options); const p = await c.newPage(); await p.goto(link); await p.getByRole('heading', { name: 'Choose a new password' }).waitFor();
  await p.getByLabel('New password', { exact: true }).fill('changed-password-9'); await p.getByLabel('New password again').fill('changed-password-9'); await button('Save password', p).click(); await p.getByRole('heading', { name: 'Overview' }).waitFor(); await c.close();
  const d = await browser.newContext(options); const q = await d.newPage(); await q.goto(link); await q.getByText('expired or was already used').waitFor(); await d.close();
  await a.reload(); await login({ ...ADMIN, password: 'changed-password-9' }); await a.getByRole('heading', { name: 'Overview' }).waitFor();
});
test('no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); servers.forEach((s) => s.close()); finish();
