-- REVIEWED SQL CANDIDATE ONLY. Not an auto-applied migration.
-- Apply first in an isolated project; production rollout requires separate approval.
-- No account deletion, data cleanup, or live permission changes are performed by this candidate.
begin;

create schema account_lifecycle;
revoke all on schema account_lifecycle from public, anon, authenticated, service_role;
grant usage on schema account_lifecycle to authenticated;

-- Independent database-side switch: even a direct RPC call remains disabled by default.
create table account_lifecycle.settings (
  singleton boolean primary key default true check (singleton),
  requests_enabled boolean not null default false
);
insert into account_lifecycle.settings default values;
alter table account_lifecycle.settings enable row level security;
revoke all on table account_lifecycle.settings from public, anon, authenticated, service_role;

create table account_lifecycle.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table account_lifecycle.deletion_requests enable row level security;
revoke all on table account_lifecycle.deletion_requests from public, anon, authenticated, service_role;

-- The private function is the only user-accessible write operation.
-- The owner comes from the verified JWT, never from an input parameter.
create function account_lifecycle.submit_request(p_confirmation text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  claims jsonb := auth.jwt();
  now_epoch numeric := extract(epoch from clock_timestamp());
  request_id uuid;
begin
  if not exists (select 1 from account_lifecycle.settings where singleton and requests_enabled) then
    raise exception 'Account deletion request intake is disabled' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'HAPUS AKUN' then
    raise exception 'Confirmation required' using errcode = '22023';
  end if;
  if owner_id is null
     or claims->>'role' is distinct from 'authenticated'
     or claims->>'is_anonymous' = 'true'
     or claims->>'client_id' is not null
     or not exists (
       select 1 from auth.users u
       join auth.sessions s on s.user_id = u.id
       where u.id = owner_id
         and u.email_confirmed_at is not null
         and u.deleted_at is null
         and (u.banned_until is null or u.banned_until <= now())
         and s.id::text = claims->>'session_id'
         and (s.not_after is null or s.not_after > now())
     )
     or (exists (
       select 1 from auth.mfa_factors f
       where f.user_id = owner_id and f.status::text = 'verified'
     ) and claims->>'aal' is distinct from 'aal2')
  then
    raise exception 'Account verification required' using errcode = '42501';
  end if;

  -- Do not trust the JWT issue/refresh time. Require a recent password authentication
  -- method recorded by Supabase Auth; a refresh must not reset this window.
  if not exists (
    select 1
    from jsonb_array_elements(
      case when jsonb_typeof(claims->'amr') = 'array' then claims->'amr' else '[]'::jsonb end
    ) as method(value)
    where method.value->>'method' = 'password'
      and case
        when jsonb_typeof(method.value->'timestamp') = 'number'
        then (method.value->>'timestamp')::numeric between now_epoch - 300 and now_epoch + 5
        else false
      end
  ) then
    raise exception 'Fresh password authentication required' using errcode = '42501';
  end if;

  insert into account_lifecycle.deletion_requests (user_id)
  values (owner_id)
  on conflict (user_id) do nothing;
  select id into strict request_id from account_lifecycle.deletion_requests where user_id = owner_id;
  return request_id;
end;
$$;
revoke all on function account_lifecycle.submit_request(text) from public, anon, authenticated, service_role;
grant execute on function account_lifecycle.submit_request(text) to authenticated;

-- Thin API entry point; privileges stay in the non-exposed private schema.
create function public.request_account_deletion(p_confirmation text)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select account_lifecycle.submit_request(p_confirmation); $$;
revoke all on function public.request_account_deletion(text) from public, anon, authenticated, service_role;
grant execute on function public.request_account_deletion(text) to authenticated;

-- Retain another owner's approval history without retaining a deleted reviewer's identity.
-- Before production deployment, regenerate schema types and review approval UI null handling.
alter table public.task_brief_approvals alter column reviewer_id drop not null;
alter table public.task_brief_approvals drop constraint task_brief_approvals_reviewer_id_fkey;
alter table public.task_brief_approvals
  add constraint task_brief_approvals_reviewer_id_fkey
  foreign key (reviewer_id) references auth.users(id) on delete set null;

commit;
