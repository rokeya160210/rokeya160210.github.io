// Checks the security rules through the same public API an attacker would use.
import { execFileSync as sql } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { ADMIN, OTHER, client, finish, test, users, URL_ } from './setup.mjs';
const { adminId } = await users();
sql('psql', [process.env.TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', '-qc', `insert into public.admin_users (user_id) values ('${adminId}'); delete from public.contact_messages;`]);

const anon = client(), other = client(), admin = client();
await other.auth.signInWithPassword(OTHER); await admin.auth.signInWithPassword(ADMIN);
const lists = ['site_sections', 'academic_links', 'research_interests', 'experiences', 'education', 'publications', 'research_projects', 'skill_categories', 'skills', 'teaching_experience', 'achievements', 'training_workshops', 'academic_references'];
const single = ['profiles', 'contact_information', 'site_settings'];
const pdf = new Blob(['%PDF-1.4 test'], { type: 'application/pdf' });

test('visitor is not an admin', (await anon.rpc('is_admin')).data === false);
test('user_metadata role gives nothing', (await other.rpc('is_admin')).data === false);
test('allowlisted account is an admin', (await admin.rpc('is_admin')).data === true);

const { data: cat } = await admin.from('skill_categories').select('id').limit(1).single();
const sample = { site_sections: { title: 'T' }, academic_links: { platform: 'ORCID', url: 'https://orcid.org/x' }, research_interests: { name: 'T' }, experiences: { title: 'T', organization: 'O' }, education: { degree: 'T' }, publications: { title: 'T', authors: 'A' }, research_projects: { title: 'T' }, skill_categories: { name: 'T' }, skills: { name: 'T', category_id: cat.id }, teaching_experience: { title: 'T' }, achievements: { title: 'T' }, training_workshops: { title: 'T' }, academic_references: { name: 'T' } };
for (const t of lists) {
  const { data: hidden, error } = await admin.from(t).insert({ ...sample[t], is_published: false }).select('id').single();
  test(`${t}: admin creates`, !error, error);
  const id = hidden?.id;
  for (const [who, db] of [['visitor', anon], ['other account', other]]) {
    test(`${t}: ${who} cannot see hidden record`, (await db.from(t).select('id').eq('id', id)).data?.length === 0);
    test(`${t}: ${who} cannot create`, Boolean((await db.from(t).insert(sample[t])).error));
    const u = await db.from(t).update({ is_published: true }).eq('id', id).select('id'); test(`${t}: ${who} cannot edit`, Boolean(u.error) || u.data.length === 0);
    const d = await db.from(t).delete().eq('id', id).select('id'); test(`${t}: ${who} cannot delete`, Boolean(d.error) || d.data.length === 0);
  }
  const up = await admin.from(t).update({ is_published: true }).eq('id', id).select('is_published').single(); test(`${t}: admin edits`, up.data?.is_published === true, up.error);
  if (t !== 'academic_references') test(`${t}: visitor sees it once published`, (await anon.from(t).select('id').eq('id', id)).data?.length === 1);
  else test(`${t}: stays private while its section is off`, (await anon.from(t).select('id')).data?.length === 0);
  const del = await admin.from(t).delete().eq('id', id).select('id'); test(`${t}: admin deletes`, del.data?.length === 1, del.error);
}
for (const t of single) for (const [who, db] of [['visitor', anon], ['other account', other]]) {
  const row = (await admin.from(t).select('id').single()).data;
  const u = await db.from(t).update({ is_published: false }).eq('id', row.id).select('id'); test(`${t}: ${who} cannot edit`, Boolean(u.error) || u.data.length === 0);
  const d = await db.from(t).delete().eq('id', row.id).select('id'); test(`${t}: ${who} cannot delete`, Boolean(d.error) || d.data.length === 0);
}
for (const [who, db] of [['visitor', anon], ['other account', other], ['admin', admin]]) {
  test(`admin_users: ${who} cannot read the list`, Boolean((await db.from('admin_users').select('*')).error));
  test(`admin_users: ${who} cannot add an admin`, Boolean((await db.from('admin_users').insert({ user_id: adminId })).error));
}
for (const [who, db] of [['visitor', anon], ['other account', other]]) {
  const d = await db.from('content_drafts').select('*'); test(`drafts: ${who} cannot read`, Boolean(d.error) || d.data.length === 0);
  test(`drafts: ${who} cannot write`, Boolean((await db.from('content_drafts').insert({ entity: 'publications', row_id: 'x', data: {} })).error));
  const m = await db.from('contact_messages').select('*'); test(`messages: ${who} cannot read`, Boolean(m.error) || m.data.length === 0);
  test(`messages: ${who} cannot insert directly`, Boolean((await db.from('contact_messages').insert({ name: 'a', email: 'a@b.co', message: 'hello hello' })).error));
  test(`${who} cannot reorder`, Boolean((await db.rpc('reorder_items', { p_table: 'publications', p_ids: [] })).error));
  test(`${who} cannot change project links`, Boolean((await db.rpc('set_project_publications', { p_project: cat.id, p_ids: [] })).error));
  test(`${who} cannot activate a CV`, Boolean((await db.rpc('set_active_cv', { p_id: null })).error));
  test(`${who} cannot switch CV table`, Boolean((await db.from('cv_documents').insert({ title: 'x', file_path: 'x.pdf' })).error));
}

// unsafe values are refused even for the admin
test('javascript: link refused', Boolean((await admin.from('academic_links').insert({ platform: 'ORCID', url: 'javascript:alert(1)' })).error));
test('path traversal refused', Boolean((await admin.from('publications').insert({ title: 'x', authors: 'x', pdf_path: '../secret.pdf' })).error));
test('bad DOI refused', Boolean((await admin.from('publications').insert({ title: 'x', authors: 'x', doi: 'hello' })).error));
test('built-in section cannot be deleted', Boolean((await admin.from('site_sections').delete().eq('key', 'about')).error));
test('second profile refused', Boolean((await admin.from('profiles').insert({ name: 'x' })).error));

// files
const buckets = ['profile-images', 'project-images', 'publication-pdfs', 'achievement-certificates', 'training-certificates', 'cv-documents'];
for (const b of buckets) for (const [who, db] of [['visitor', anon], ['other account', other]])
  test(`${b}: ${who} cannot upload`, Boolean((await db.storage.from(b).upload(`t/${who.slice(0, 3)}.pdf`, pdf)).error));
test('wrong file type refused', Boolean((await admin.storage.from('publication-pdfs').upload('t/x.html', new Blob(['<script>'], { type: 'text/html' }))).error));
test('too large file refused', Boolean((await admin.storage.from('cv-documents').upload('t/big.pdf', new Blob([new Uint8Array(11 * 1024 * 1024)], { type: 'application/pdf' }))).error));
const cases = [['publication-pdfs', 'publications', { title: 'F', authors: 'A' }, 'pdf_path', 'is_published'], ['achievement-certificates', 'achievements', { title: 'F' }, 'certificate_path', 'is_published'], ['training-certificates', 'training_workshops', { title: 'F' }, 'certificate_path', 'is_published'], ['cv-documents', 'cv_documents', { title: 'F' }, 'file_path', 'is_active']];
for (const [bucket, table, base, col, flag] of cases) {
  const path = `t/${table.replaceAll('_', '-')}.pdf`;
  const up = await admin.storage.from(bucket).upload(path, pdf, { upsert: true }); test(`${bucket}: admin uploads`, !up.error, up.error?.message);
  const { data: r } = await admin.from(table).insert({ ...base, [col]: path, [flag]: false }).select('id').single();
  test(`${bucket}: visitor cannot open file of a hidden record`, Boolean((await anon.storage.from(bucket).createSignedUrl(path, 60)).error));
  test(`${bucket}: no public address`, !(await fetch(`${URL_}/storage/v1/object/public/${bucket}/${path}`)).ok);
  await admin.from(table).update({ [flag]: true }).eq('id', r.id);
  const s = await anon.storage.from(bucket).createSignedUrl(path, 60); test(`${bucket}: visitor opens file once published`, !s.error && (await fetch(s.data.signedUrl)).ok, s.error?.message);
  await anon.storage.from(bucket).remove([path]); test(`${bucket}: visitor cannot delete`, !(await admin.storage.from(bucket).download(path)).error);
  await admin.from(table).delete().eq('id', r.id);
  test(`${bucket}: closed again after the record is deleted`, Boolean((await anon.storage.from(bucket).createSignedUrl(path, 60)).error));
  await admin.storage.from(bucket).remove([path]); test(`${bucket}: admin deletes`, Boolean((await admin.storage.from(bucket).download(path)).error));
}

// contact form
const send = (x = {}) => anon.rpc('submit_contact_message', { p_name: 'Visitor', p_email: 'v@example.test', p_subject: '', p_message: 'Hello, this is a test.', p_website: '', p_elapsed_ms: 5000, ...x });
const count = async () => (await admin.from('contact_messages').select('id', { count: 'exact', head: true })).count;
await send({ p_website: 'spam' }); await send({ p_elapsed_ms: 100 }); test('spam is dropped silently', (await count()) === 0);
test('invalid email refused', Boolean((await send({ p_email: 'nope' })).error));
await send(); await send(); await send(); test('three messages arrive', (await count()) === 3);
test('fourth message within 15 minutes refused', Boolean((await send()).error) && (await count()) === 3);

const signup = await client().auth.signUp({ email: 'new@example.test', password: 'local-test-password-3' });
test('public registration is off', Boolean(signup.error), 'sign-ups are allowed in this Supabase project');
test('no secret key in the built site', !readdirSync('dist/assets').some((f) => f.endsWith('.js') && readFileSync(`dist/assets/${f}`, 'utf8').includes(process.env.TEST_SECRET_KEY)));
sql('psql', [process.env.TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', '-qc', 'delete from public.contact_messages;']);
finish();
