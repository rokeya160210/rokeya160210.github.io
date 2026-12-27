-- Gives one existing account access to the dashboard.
-- 1. Create the account first: Authentication > Users > Add user.
-- 2. Put its email between the quotes below, then run this in the SQL Editor.
insert into public.admin_users (user_id)
select id from auth.users where lower(email) = lower('YOUR-EMAIL-HERE')
on conflict (user_id) do nothing;

-- This must show one row with your email. If it is empty, the email above does not match.
select u.email, a.created_at from public.admin_users a join auth.users u on u.id = a.user_id;
