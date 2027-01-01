-- Only for the disposable PostgreSQL service in GitHub Actions.
-- Minimal Supabase Auth contract; no credentials, production data, or network.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth to public;
create table auth.users (
  id uuid primary key,
  email_confirmed_at timestamptz,
  banned_until timestamptz,
  deleted_at timestamptz
);
create table auth.sessions (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  not_after timestamptz
);
create table auth.mfa_factors (
  user_id uuid not null references auth.users on delete cascade,
  status text not null
);
create function auth.jwt() returns jsonb language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable
as $$ select (auth.jwt()->>'sub')::uuid $$;
create table public.email_accounts (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade
);
create table public.lovable_projects (
  id uuid primary key,
  account_id uuid not null references public.email_accounts on delete cascade
);
create table public.task_brief_approvals (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  reviewer_id uuid not null references auth.users
);
insert into auth.users (id,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001', now()),
 ('00000000-0000-4000-8000-000000000002', now()),
 ('00000000-0000-4000-8000-000000000003', null);
insert into auth.sessions (id,user_id) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002'),
 ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003');
insert into public.email_accounts values
 ('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
insert into public.lovable_projects values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
insert into public.task_brief_approvals values
 ('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001');

-- Test helper impersonates JWT claims only within this disposable SQL connection.
create schema test;
grant usage on schema test to public;
create function test.login(n int, method_age int default 0, sess int default null, aal text default 'aal1')
returns void language plpgsql as $$
begin
perform set_config('request.jwt.claims',jsonb_build_object(
 'role','authenticated',
 'sub','00000000-0000-4000-8000-00000000000'||n::text,
 'session_id','10000000-0000-4000-8000-00000000000'||coalesce(sess,n)::text,
 'aal',aal,'is_anonymous',false,
 'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))-method_age))
)::text,false);
end;
$$;
