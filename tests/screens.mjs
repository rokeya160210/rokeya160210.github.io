// Opens the site and dashboard at every required width. Fails on sideways scrolling, script errors or accessibility problems.
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
import { ADMIN, finish, test, users } from './setup.mjs';

const { adminId } = await users();
execFileSync('psql', [process.env.TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', '-qc', `insert into public.admin_users (user_id) values ('${adminId}')`]);
const server = await serve(4173); const site = 'http://localhost:4173/';
await mkdir('tests/screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1920];
const context = await browser.newContext({ reducedMotion: 'reduce' });
const page = await context.newPage();
const problems = []; page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const axe = async (name) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze(); test(`${name}: accessibility`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target).join(' ')}`).join('; ')); };

await page.goto(site); await page.waitForSelector('#publications');
for (const w of widths) {
  await page.setViewportSize({ width: w, height: w < 768 ? 800 : 900 }); await page.waitForTimeout(60);
  test(`website ${w}px: no sideways scrolling`, (await overflow()) <= 0, String(await overflow()));
  if ([390, 768, 1440].includes(w)) { await page.screenshot({ path: `tests/screenshots/site-${w}.png`, fullPage: true }); await axe(`website ${w}px`); }
}
await page.goto(site + '#/admin'); await page.fill('[name=email]', ADMIN.email); await page.fill('[name=password]', ADMIN.password); await page.click('button:has-text("Log in")');
await page.waitForSelector('h1:has-text("Overview")');
const pages = ['', 'publications', 'publications/new', 'projects', 'projects/new', 'experience', 'education', 'skills', 'skill-categories', 'teaching', 'achievements', 'training/new', 'interests', 'links', 'references', 'sections', 'profile', 'about', 'cv', 'contact', 'messages', 'settings', 'account'];
for (const p of pages) {
  await page.goto(`${site}#/admin/${p}`); await page.waitForTimeout(80);
  const bad = [];
  for (const w of widths) { await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(25); if ((await overflow()) > 0) bad.push(w); }
  test(`dashboard /${p}: no sideways scrolling at any width`, bad.length === 0, bad.join());
  await page.setViewportSize({ width: 390, height: 800 });
  await axe(`dashboard /${p}`);
  if (['', 'publications', 'publications/new', 'cv'].includes(p)) for (const w of [390, 1440]) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(40); await page.screenshot({ path: `tests/screenshots/admin-${p.replace('/', '-') || 'overview'}-${w}.png` }); }
}
test('no script or console errors', problems.length === 0, problems.slice(0, 5).join(' | '));
await browser.close(); server.close(); finish();
