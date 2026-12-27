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

