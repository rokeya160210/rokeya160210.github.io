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
