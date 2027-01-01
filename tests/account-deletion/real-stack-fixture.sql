-- This fixture is run only in a new, unlinked local Supabase CLI stack.
create table public.email_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade
);
create table public.task_brief_approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  reviewer_id uuid not null references auth.users
);
alter table public.email_accounts enable row level security;
alter table public.task_brief_approvals enable row level security;
grant select,insert on public.email_accounts, public.task_brief_approvals to service_role;
create policy "fixture upload under own prefix" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'client-files' and split_part(name,'/',1) = auth.uid()::text);
create policy "fixture read under own prefix" on storage.objects
  for select to authenticated
  using (bucket_id = 'client-files' and split_part(name,'/',1) = auth.uid()::text);

grant select,insert,update,delete on public.email_accounts to authenticated,service_role;
create policy fixture_email_owner on public.email_accounts for all to authenticated
  using (user_id=auth.uid()) with check (user_id=auth.uid());
create schema vault_private;
create table vault_private.ai_gateway_rate_limits (
  user_id uuid primary key references auth.users on delete cascade,
  request_count integer not null default 0
);
create table public.lovable_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  account_id uuid not null references public.email_accounts on delete cascade
);
alter table public.lovable_projects enable row level security;
grant select,insert,delete on public.lovable_projects to service_role;
create table public.gmail_mailbox_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade
);
alter table public.gmail_mailbox_connections enable row level security;
grant select,insert,delete on public.gmail_mailbox_connections to service_role;

-- Representative version-lock / public link and private notification paths.
create table public.task_briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null
);
create table public.task_brief_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  brief_id uuid not null references public.task_briefs on delete cascade,
  version_number integer not null,
  snapshot jsonb not null,
  unique(brief_id,version_number)
);
create table public.task_brief_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  brief_id uuid not null,
  version_number integer not null,
  token_hash text not null unique,
  revoked_at timestamptz,
  expires_at timestamptz,
  allow_comments boolean not null default true,
  allow_confirmation boolean not null default true,
  constraint task_brief_shares_version_fkey foreign key(brief_id,version_number)
    references public.task_brief_versions(brief_id,version_number) on delete restrict
);
create table public.task_brief_share_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  share_id uuid not null references public.task_brief_shares on delete cascade,
  client_name text,
  comment text,
  decision text
);
create table public.user_ntfy_channels (
  user_id uuid primary key references auth.users on delete cascade,
  topic text not null,
  enabled boolean not null,
  updated_at timestamptz not null default now()
);
alter table public.task_briefs enable row level security;
alter table public.task_brief_versions enable row level security;
alter table public.task_brief_shares enable row level security;
alter table public.task_brief_share_feedback enable row level security;
alter table public.user_ntfy_channels enable row level security;
grant select,insert,delete on public.task_briefs,public.task_brief_versions,public.task_brief_shares,public.task_brief_share_feedback to service_role;
create extension if not exists pgcrypto with schema extensions;
CREATE OR REPLACE FUNCTION public.get_or_create_my_ntfy_topic()
 RETURNS TABLE(topic text, enabled boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  insert into public.user_ntfy_channels(user_id, topic, enabled)
  values (v_user_id, 'ebran-wb-' || encode(extensions.gen_random_bytes(24), 'hex'), false)
  on conflict (user_id) do nothing;
  return query select c.topic, c.enabled from public.user_ntfy_channels c where c.user_id = v_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_task_brief(p_token_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  s public.task_brief_shares%rowtype;
  b public.task_briefs%rowtype;
  snap jsonb;
  secs jsonb;
  ds jsonb;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then return null; end if;
  select * into s from public.task_brief_shares
  where token_hash=p_token_hash and revoked_at is null and (expires_at is null or expires_at>now()) limit 1;
  if not found then return null; end if;
  select * into b from public.task_briefs where id=s.brief_id and user_id=s.user_id;
  if not found then return null; end if;
  select snapshot into snap from public.task_brief_versions
  where brief_id=s.brief_id and version_number=s.version_number and user_id=s.user_id;
  if not found then return null; end if;
  select coalesce(jsonb_agg(section),'[]'::jsonb) into secs
  from jsonb_array_elements(coalesce(snap->'sections','[]'::jsonb)) as section
  where section->>'key' in ('overview','background','objectives','scope','deliverables','specifications','acceptance','revisions','timeline');
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',d->>'id','title',d->>'title','description',d->>'description','scope_type',d->>'scope_type',
    'quantity',coalesce((d->>'quantity')::integer,1),'format',d->>'format',
    'specifications',d->'specifications','revision_quota',coalesce((d->>'revision_quota')::integer,0),
    'acceptance_criteria',coalesce(d->'acceptance_criteria','[]'::jsonb)
  )),'[]'::jsonb) into ds
  from jsonb_array_elements(coalesce(snap->'deliverables','[]'::jsonb)) as d;
  return jsonb_build_object(
    'title',coalesce(snap->>'title',b.title),'status',snap->>'status','version',s.version_number,
    'sections',secs,'deliverables',ds,
    'permissions',jsonb_build_object('allow_comments',s.allow_comments,'allow_confirmation',s.allow_confirmation)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.set_my_ntfy_enabled(p_enabled boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  update public.user_ntfy_channels set enabled = p_enabled, updated_at = now() where user_id = v_user_id;
  return found;
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_shared_task_brief_feedback(p_token_hash text, p_client_name text, p_comment text, p_decision text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_share public.task_brief_shares%rowtype;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then return false; end if;
  if length(trim(coalesce(p_client_name,''))) < 2 or length(p_client_name) > 120 then return false; end if;
  if length(coalesce(p_comment,'')) > 5000 then return false; end if;
  if p_decision is not null and p_decision not in ('confirmed','changes_requested') then return false; end if;
  select * into v_share from public.task_brief_shares
  where token_hash = p_token_hash and revoked_at is null
    and (expires_at is null or expires_at > now())
  limit 1;
  if not found then return false; end if;
  if p_comment is not null and length(trim(p_comment)) > 0 and not v_share.allow_comments then return false; end if;
  if p_decision is not null and not v_share.allow_confirmation then return false; end if;
  insert into public.task_brief_share_feedback(user_id,share_id,client_name,comment,decision)
  values (v_share.user_id,v_share.id,trim(p_client_name),nullif(trim(p_comment),''),p_decision);
  return true;
end;
$function$;

revoke all on function public.get_shared_task_brief(text) from public,authenticated,service_role;
grant execute on function public.get_shared_task_brief(text) to anon;
revoke all on function public.submit_shared_task_brief_feedback(text,text,text,text) from public,authenticated,service_role;
grant execute on function public.submit_shared_task_brief_feedback(text,text,text,text) to anon;
revoke all on function public.get_or_create_my_ntfy_topic() from public,anon,service_role;
grant execute on function public.get_or_create_my_ntfy_topic() to authenticated;
revoke all on function public.set_my_ntfy_enabled(boolean) from public,anon,service_role;
grant execute on function public.set_my_ntfy_enabled(boolean) to authenticated;
