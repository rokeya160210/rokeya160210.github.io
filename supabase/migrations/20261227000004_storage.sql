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
