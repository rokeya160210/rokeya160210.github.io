begin;
-- =====================================================================
-- 1 of 4. Tables
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- value checks shared by the tables ------------------------
-- Only http(s) links. Blocks "javascript:" links even if the dashboard is bypassed.
create function public.is_safe_url(u text) returns boolean
language sql immutable set search_path = '' as $$
  select u is null or (length(u) <= 2000 and u ~* '^https?://[^\s<>"]+$');
$$;
-- The name of a file inside its storage bucket. "./name" is a file shipped with the site.
create function public.is_safe_path(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or (length(p) <= 300 and p ~ '^(\./)?[A-Za-z0-9][A-Za-z0-9._/-]*$' and p !~ '\.\.');
$$;

create function public.is_link_list(j jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare e jsonb;
begin
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) > 30 then return false; end if;
  for e in select * from jsonb_array_elements(j) loop
    if jsonb_typeof(e) <> 'object' or coalesce(e->>'label', '') = '' or length(e->>'label') > 200
       or e->>'url' is null or not public.is_safe_url(e->>'url') then return false; end if;
  end loop;
  return true;
end $$;

-- ---------- who is an administrator ----------------------------------
-- An allowlist. It can only be changed from the Supabase SQL Editor.
create table public.admin_users (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- single-row tables ----------------------------------------
create table public.profiles (
  id           uuid primary key default gen_random_uuid(),
  singleton    boolean not null default true unique check (singleton), -- allows one row only
  name               text not null check (length(name) between 1 and 120),
  designation        text check (length(designation) <= 160),
  department         text check (length(department) <= 200),
  institution        text check (length(institution) <= 200),
  institution_url    text check (public.is_safe_url(institution_url)),
  intro              text check (length(intro) <= 600),
  photo_path         text check (public.is_safe_path(photo_path)),
  author_aliases     text[] not null default '{}',
  biography          text check (length(biography) <= 8000),
  current_position   text check (length(current_position) <= 4000),
  academic_background text check (length(academic_background) <= 4000),
  teaching_interests text check (length(teaching_interests) <= 4000),
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.contact_information (
  id           uuid primary key default gen_random_uuid(),
  singleton    boolean not null default true unique check (singleton), -- allows one row only
  email           text check (email is null or email ~* '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$'),
  alternate_email text check (alternate_email is null or alternate_email ~* '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$'),
  phone        text check (length(phone) <= 60),
  office       text check (length(office) <= 300),
  address      text check (length(address) <= 500),
  office_hours text check (length(office_hours) <= 300),
  note         text check (length(note) <= 1000),
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.site_settings (
  id           uuid primary key default gen_random_uuid(),
  singleton    boolean not null default true unique check (singleton), -- allows one row only
  site_title           text check (length(site_title) <= 120),
  meta_description     text check (length(meta_description) <= 320),
  share_image_path     text check (public.is_safe_path(share_image_path)),
  footer_text          text check (length(footer_text) <= 300),
  publications_per_page integer not null default 8 check (publications_per_page between 3 and 100),
  show_citation_counts boolean not null default true,
  show_last_updated    boolean not null default true,
  contact_form_enabled boolean not null default true,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.site_meta (
  id           smallint primary key default 1 check (id = 1),
  last_updated timestamptz not null default now()
);
insert into public.site_meta default values;

-- ---------- lists ----------------------------------------------------
create table public.site_sections (
  id           uuid primary key default gen_random_uuid(),
  key          text unique check (key ~ '^[a-z0-9-]{1,60}$'),
  kind         text not null default 'custom' check (kind in ('builtin', 'custom')),
  title        text not null check (length(title) between 1 and 120),
  nav_label    text check (length(nav_label) <= 40),
  subtitle     text check (length(subtitle) <= 400),
  body         text check (length(body) <= 20000),
  show_in_nav  boolean not null default true,
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.academic_links (
  id           uuid primary key default gen_random_uuid(),
  platform     text not null check (platform in
    ('Google Scholar','ORCID','ResearchGate','LinkedIn','GitHub','Scopus','Web of Science','DBLP','University profile','Facebook','X','YouTube','Website')),
  label        text check (length(label) <= 80),
  url          text not null check (public.is_safe_url(url)),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.research_interests (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 1 and 120),
  description  text check (length(description) <= 1000),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.experiences (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (length(title) between 1 and 200),
  organization     text not null check (length(organization) between 1 and 300),
  organization_url text check (public.is_safe_url(organization_url)),
  department       text check (length(department) <= 200),
  location         text check (length(location) <= 200),
  start_date       text check (length(start_date) <= 40),
  end_date         text check (length(end_date) <= 40),
  is_current       boolean not null default false,
  description      text check (length(description) <= 5000),
  sort_order       integer not null default 0,
  is_published     boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.education (
  id              uuid primary key default gen_random_uuid(),
  degree          text not null check (length(degree) between 1 and 200),
  institution     text check (length(institution) <= 300),
  institution_url text check (public.is_safe_url(institution_url)),
  location        text check (length(location) <= 200),
  start_date      text check (length(start_date) <= 40),
  end_date        text check (length(end_date) <= 40),
  result          text check (length(result) <= 120),
  thesis          text check (length(thesis) <= 600),
  description     text check (length(description) <= 5000),
  sort_order      integer not null default 0,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.publications (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 1 and 500),
  authors      text not null check (length(authors) between 1 and 2000),
  venue        text check (length(venue) <= 500),
  details      text check (length(details) <= 300),
  year         integer check (year between 1950 and 2100),
  type         text not null default 'Conference paper' check (type in
    ('Journal article','Conference paper','Workshop paper','Extended abstract','Poster','Book chapter','Book','Thesis','Preprint','Other')),
  status       text not null default 'Published' check (status in
    ('Published','Accepted','Presented','Submitted','Under Review')),
  doi          text check (doi is null or doi ~ '^10\.[0-9]{4,9}/[^\s<>"]+$'),
  url          text check (public.is_safe_url(url)),
  pdf_path     text check (public.is_safe_path(pdf_path)),
  abstract     text check (length(abstract) <= 10000),
  citation     text check (length(citation) <= 4000),
  indexing     text check (length(indexing) <= 300),
  cited_by     integer check (cited_by >= 0),
  is_featured  boolean not null default false,
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.research_projects (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (length(title) between 1 and 400),
  status          text not null default 'Ongoing' check (status in ('Ongoing','Completed','Planned')),
  start_date      text check (length(start_date) <= 40),
  end_date        text check (length(end_date) <= 40),
  description     text check (length(description) <= 8000),
  objectives      text check (length(objectives) <= 5000),
  methodology     text check (length(methodology) <= 5000),
  technologies    text[] not null default '{}',
  image_path      text check (public.is_safe_path(image_path)),
  links           jsonb not null default '[]' check (public.is_link_list(links)),
  sort_order      integer not null default 0,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.skill_categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 1 and 120),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.skills (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.skill_categories (id) on delete cascade,
  name         text not null check (length(name) between 1 and 120),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.teaching_experience (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 1 and 300),
  kind         text not null default 'Theory and lab course' check (kind in
    ('Theory and lab course','Theory course','Laboratory course','Advising and mentoring','Teaching activity')),
  course_code  text check (length(course_code) <= 40),
  level        text check (length(level) <= 160),
  term         text check (length(term) <= 120),
  institution  text check (length(institution) <= 300),
  description  text check (length(description) <= 5000),
  url          text check (public.is_safe_url(url)),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.achievements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 1 and 400),
  year         text check (length(year) <= 40),
  issuer       text check (length(issuer) <= 300),
  description  text check (length(description) <= 5000),
  certificate_path text check (public.is_safe_path(certificate_path)),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.training_workshops (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (length(title) between 1 and 400),
  organizer       text check (length(organizer) <= 300),
  date            text check (length(date) <= 80),
  location        text check (length(location) <= 200),
  description     text check (length(description) <= 5000),
  certificate_path text check (public.is_safe_path(certificate_path)),
  sort_order      integer not null default 0,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Which publications belong to which project.
create table public.project_publications (
  project_id     uuid not null references public.research_projects (id) on delete cascade,
  publication_id uuid not null references public.publications (id) on delete cascade,
  primary key (project_id, publication_id)
);
create index project_publications_publication_idx on public.project_publications (publication_id);

create table public.academic_references (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 1 and 160),
  position     text check (length(position) <= 200),
  organization text check (length(organization) <= 300),
  email        text check (email is null or email ~* '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$'),
  phone        text check (length(phone) <= 60),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Every CV that was uploaded. At most one is active; visitors only ever get that one.
create table public.cv_documents (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(title) between 1 and 160),
  file_path  text not null check (public.is_safe_path(file_path)),
  file_size  bigint,
  is_active  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index cv_documents_one_active on public.cv_documents (is_active) where is_active;

create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null,
  subject     text,
  message     text not null,
  is_read     boolean not null default false,
  sender_hash text,
  created_at  timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

-- Edits saved but not yet published. The live row stays untouched until
-- "Publish" copies the draft over it. Never readable by visitors.
create table public.content_drafts (
  entity     text not null,
  row_id     text not null,
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (entity, row_id)
);

-- ---------- indexes for the public queries ---------------------------
create index publications_public_idx on public.publications (year desc, sort_order) where is_published;
create index publications_status_idx on public.publications (status);
create index skills_order_idx on public.skills (category_id, sort_order);
-- =====================================================================
-- 2 of 4. Security rules and triggers
--
--   * Visitors (role "anon") can only READ rows where is_published = true.
--   * Only accounts listed in public.admin_users can write. Being signed in
--     is not enough, so a stray sign-up gains nothing.
--   * user_metadata, which users can edit, is never consulted.
-- =====================================================================

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ---------- triggers and policies for every content table ------------
create function private.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- "Last updated" on the public site: moves only when something visible changes.
create function private.touch_site() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.is_published)
     or (tg_op = 'DELETE' and old.is_published)
     or (tg_op = 'UPDATE' and (new.is_published or old.is_published)) then
    update public.site_meta set last_updated = now() where id = 1;
  end if;
  return null;
end $$;

create function private.drop_draft() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.content_drafts where entity = tg_table_name and row_id = old.id::text;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','contact_information','site_settings','site_sections','academic_links','research_interests',
    'experiences','education','publications','research_projects','skill_categories','skills','teaching_experience',
    'achievements','training_workshops','academic_references'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if t not in ('skills', 'academic_references') then
      execute format('create policy "published rows are public" on public.%I for select to anon, authenticated using (is_published)', t);
    end if;
    execute format('create policy "admin reads all" on public.%I for select to authenticated using ((select public.is_admin()))', t);
    execute format('create policy "admin inserts" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin updates" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin deletes" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    execute format('create trigger touch_row before update on public.%I for each row execute function private.touch_row()', t);
    execute format('create trigger touch_site after insert or update or delete on public.%I for each row execute function private.touch_site()', t);
    execute format('create trigger drop_draft after delete on public.%I for each row execute function private.drop_draft()', t);
  end loop;
end $$;

-- A skill is public only while its category is public too.
create policy "published rows are public" on public.skills for select to anon, authenticated
  using (is_published and exists (select 1 from public.skill_categories c where c.id = category_id and c.is_published));

-- Referees' details stay private until the References section is switched on.
create policy "published rows are public" on public.academic_references for select to anon, authenticated
  using (is_published and exists (select 1 from public.site_sections s where s.key = 'references' and s.is_published));

alter table public.site_meta enable row level security;
revoke all on public.site_meta from anon, authenticated;
grant select on public.site_meta to anon, authenticated;
create policy "public read" on public.site_meta for select to anon, authenticated using (true);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

alter table public.content_drafts enable row level security;
revoke all on public.content_drafts from anon, authenticated;
grant select, insert, update, delete on public.content_drafts to authenticated;
create policy "admin only" on public.content_drafts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create trigger touch_row before update on public.content_drafts for each row execute function private.touch_row();

-- Built-in sections can be hidden, renamed and moved, but not removed.
create function private.guard_sections() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.kind = 'builtin' then raise exception 'Built-in sections can be hidden but not deleted.'; end if;
    return old;
  end if;
  if new.kind <> old.kind or (old.kind = 'builtin' and new.key is distinct from old.key) then
    raise exception 'The type of a section cannot be changed.';
  end if;
  return new;
end $$;
create trigger guard_sections before update or delete on public.site_sections
  for each row execute function private.guard_sections();

-- Project links follow the project they belong to.
alter table public.project_publications enable row level security;
revoke all on public.project_publications from anon, authenticated;
grant select on public.project_publications to anon;
grant select, insert, delete on public.project_publications to authenticated;
create policy "published projects are public" on public.project_publications for select to anon, authenticated
  using (exists (select 1 from public.research_projects r where r.id = project_id and r.is_published)
     and exists (select 1 from public.publications x where x.id = publication_id and x.is_published));
create policy "admin reads all" on public.project_publications for select to authenticated using ((select public.is_admin()));
create policy "admin inserts"   on public.project_publications for insert to authenticated with check ((select public.is_admin()));
create policy "admin deletes"   on public.project_publications for delete to authenticated using ((select public.is_admin()));

-- Only the active CV is visible to visitors.
create function private.touch_site_cv() returns trigger
language plpgsql security definer set search_path = '' as $$
begin update public.site_meta set last_updated = now() where id = 1; return null; end $$;
alter table public.cv_documents enable row level security;
revoke all on public.cv_documents from anon, authenticated;
grant select on public.cv_documents to anon;
grant select, insert, update, delete on public.cv_documents to authenticated;
create policy "active cv is public" on public.cv_documents for select to anon, authenticated using (is_active);
create policy "admin reads all" on public.cv_documents for select to authenticated using ((select public.is_admin()));
create policy "admin inserts" on public.cv_documents for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates" on public.cv_documents for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes" on public.cv_documents for delete to authenticated using ((select public.is_admin()));
create trigger touch_row before update on public.cv_documents for each row execute function private.touch_row();
create trigger touch_site after update of is_active on public.cv_documents for each row execute function private.touch_site_cv();

-- Contact messages: nobody can insert directly, see submit_contact_message.
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select, delete on public.contact_messages to authenticated;
grant update (is_read) on public.contact_messages to authenticated;
create policy "admin reads"   on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy "admin updates" on public.contact_messages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes" on public.contact_messages for delete to authenticated using ((select public.is_admin()));

-- =====================================================================
-- 3 of 4. Functions the website calls
-- =====================================================================

-- Everything a page needs in one request. Runs with the caller's rights,
-- so the policies above still decide which rows are included.
create function public.get_site_content() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profiles',            (select to_jsonb(t) from public.profiles t),
    'contact_information', (select to_jsonb(t) from public.contact_information t),
    'site_settings',       (select to_jsonb(t) from public.site_settings t),
    'last_updated',        (select last_updated from public.site_meta),
    'cv_documents',        coalesce((select jsonb_agg(t order by created_at desc) from public.cv_documents t), '[]'),
    'publications',        coalesce((select jsonb_agg(t order by sort_order, created_at) from public.publications t), '[]'),
    'research_projects',   coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('publication_ids',
                             coalesce((select jsonb_agg(l.publication_id) from public.project_publications l where l.project_id = t.id), '[]'))
                             order by sort_order, created_at) from public.research_projects t), '[]'),
    'site_sections',       coalesce((select jsonb_agg(t order by sort_order, created_at) from public.site_sections t), '[]'),
    'academic_links',      coalesce((select jsonb_agg(t order by sort_order, created_at) from public.academic_links t), '[]'),
    'research_interests',  coalesce((select jsonb_agg(t order by sort_order, created_at) from public.research_interests t), '[]'),
    'experiences',         coalesce((select jsonb_agg(t order by sort_order, created_at) from public.experiences t), '[]'),
    'education',           coalesce((select jsonb_agg(t order by sort_order, created_at) from public.education t), '[]'),
    'skill_categories',    coalesce((select jsonb_agg(t order by sort_order, created_at) from public.skill_categories t), '[]'),
    'skills',              coalesce((select jsonb_agg(t order by sort_order, created_at) from public.skills t), '[]'),
    'teaching_experience', coalesce((select jsonb_agg(t order by sort_order, created_at) from public.teaching_experience t), '[]'),
    'achievements',        coalesce((select jsonb_agg(t order by sort_order, created_at) from public.achievements t), '[]'),
    'training_workshops',  coalesce((select jsonb_agg(t order by sort_order, created_at) from public.training_workshops t), '[]'),
    'academic_references', coalesce((select jsonb_agg(t order by sort_order, created_at) from public.academic_references t), '[]')
  );
$$;
revoke all on function public.get_site_content() from public;
grant execute on function public.get_site_content() to anon, authenticated, service_role;

-- Save a new order in one step. Row Level Security still applies.
create function public.reorder_items(p_table text, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_table not in ('site_sections','academic_links','research_interests','experiences','education','publications',
      'research_projects','skill_categories','skills','teaching_experience','achievements','training_workshops','academic_references') then
    raise exception 'Unknown list';
  end if;
  execute format('update public.%I t set sort_order = o.n from unnest($1) with ordinality o(id, n) where t.id = o.id', p_table)
    using p_ids;
end $$;
revoke all on function public.reorder_items(text, uuid[]) from public, anon;
grant execute on function public.reorder_items(text, uuid[]) to authenticated;

-- Replace the list of publications linked to a project.
create function public.set_project_publications(p_project uuid, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.project_publications where project_id = p_project and publication_id <> all (p_ids);
  insert into public.project_publications select p_project, x.id from public.publications x where x.id = any (p_ids)
    on conflict do nothing;
end $$;
revoke all on function public.set_project_publications(uuid, uuid[]) from public, anon;
grant execute on function public.set_project_publications(uuid, uuid[]) to authenticated;

-- Make one CV the public one (or none, with null), in one step.
create function public.set_active_cv(p_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.cv_documents set is_active = false where is_active and id is distinct from p_id;
  update public.cv_documents set is_active = true where id = p_id and not is_active;
end $$;
revoke all on function public.set_active_cv(uuid) from public, anon;
grant execute on function public.set_active_cv(uuid) to authenticated;

-- ---------- contact form ---------------------------------------------
create table private.settings (id smallint primary key default 1 check (id = 1), salt text not null default gen_random_uuid()::text);
insert into private.settings default values;

-- The only way a visitor can write anything. Spam protection: a hidden
-- field that people never fill in, a minimum time on the form, and limits
-- per sender (3 in 15 minutes) and overall (30 an hour).
create function public.submit_contact_message(
  p_name text, p_email text, p_subject text, p_message text, p_website text default '', p_elapsed_ms integer default 0
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text := coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(h->>'x-forwarded-for', ',', 1), '');
  v_hash text;
begin
  if coalesce(p_website, '') <> '' or coalesce(p_elapsed_ms, 0) < 2500 then
    return; -- looks automated: pretend it worked
  end if;
  if not exists (select 1 from public.site_settings where contact_form_enabled) then
    raise exception 'The contact form is switched off.';
  end if;
  p_name := btrim(coalesce(p_name, '')); p_email := btrim(coalesce(p_email, ''));
  p_subject := nullif(btrim(coalesce(p_subject, '')), ''); p_message := btrim(coalesce(p_message, ''));
  if length(p_name) not between 1 and 120 then raise exception 'Please enter your name.'; end if;
  if length(p_email) > 200 or p_email !~* '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$' then raise exception 'Please enter a valid email address.'; end if;
  if length(p_subject) > 200 then raise exception 'The subject is too long.'; end if;
  if length(p_message) not between 10 and 5000 then raise exception 'Please write between 10 and 5000 characters.'; end if;

  select encode(sha256(convert_to(salt || ip, 'UTF8')), 'hex') into v_hash from private.settings;
  perform pg_advisory_xact_lock(727274);
  if (select count(*) from public.contact_messages where sender_hash = v_hash and created_at > now() - interval '15 minutes') >= 3
     or (select count(*) from public.contact_messages where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many messages were sent recently. Please try again later.';
  end if;
  insert into public.contact_messages (name, email, subject, message, sender_hash)
    values (p_name, p_email, p_subject, p_message, v_hash);
end $$;
revoke all on function public.submit_contact_message(text, text, text, text, text, integer) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text, integer) to anon, authenticated;

-- =====================================================================
-- 4 of 4. File storage
--
-- Photos are in public buckets. PDFs and certificates are in PRIVATE
-- buckets: a visitor can open one only while a published record uses it,
-- through a link that expires. Drafts and hidden records stay private.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('profile-images',           'profile-images',           true,   5242880, array['image/jpeg','image/png','image/webp']),
  ('project-images',           'project-images',           true,   5242880, array['image/jpeg','image/png','image/webp']),
  ('publication-pdfs',         'publication-pdfs',         false, 20971520, array['application/pdf']),
  ('achievement-certificates', 'achievement-certificates', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']),
  ('training-certificates',    'training-certificates',    false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']),
  ('cv-documents',             'cv-documents',             false, 10485760, array['application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Does a published record use this file?
create function public.file_is_published(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_bucket
    when 'publication-pdfs'         then exists (select 1 from public.publications where is_published and pdf_path = p_name)
    when 'achievement-certificates' then exists (select 1 from public.achievements where is_published and certificate_path = p_name)
    when 'training-certificates'    then exists (select 1 from public.training_workshops where is_published and certificate_path = p_name)
    when 'cv-documents'             then exists (select 1 from public.cv_documents where is_active and file_path = p_name)
    else false end;
$$;
revoke all on function public.file_is_published(text, text) from public;
grant execute on function public.file_is_published(text, text) to anon, authenticated, service_role;

create policy "portfolio: published files are readable" on storage.objects for select to anon, authenticated
  using (public.file_is_published(bucket_id, name));

do $$
declare b text := $q$bucket_id in ('profile-images','project-images','publication-pdfs','achievement-certificates','training-certificates','cv-documents') and (select public.is_admin())$q$;
begin
  execute format('create policy "portfolio: admin reads"   on storage.objects for select to authenticated using (%s)', b);
  execute format('create policy "portfolio: admin uploads" on storage.objects for insert to authenticated with check (%s)', b);
  execute format('create policy "portfolio: admin updates" on storage.objects for update to authenticated using (%s) with check (%s)', b, b);
  execute format('create policy "portfolio: admin deletes" on storage.objects for delete to authenticated using (%s)', b);
end $$;
commit;
