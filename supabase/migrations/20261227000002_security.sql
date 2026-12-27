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

