-- REVIEW CANDIDATE. Run after freeze candidate; preserve existing RPC signatures and grants.
-- Re-check function definitions against production before migration; data is never touched here.
begin;
CREATE OR REPLACE FUNCTION public.get_or_create_my_ntfy_topic()
 RETURNS TABLE(topic text, enabled boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not account_lifecycle.session_allowed() then raise exception 'Authentication required' using errcode='42501'; end if;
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
  if not account_lifecycle.owner_active(s.user_id) then return null; end if;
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
  if v_user_id is null or not account_lifecycle.session_allowed() then raise exception 'Authentication required' using errcode='42501'; end if;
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
  if not account_lifecycle.owner_active(v_share.user_id) then return false; end if;
  if p_comment is not null and length(trim(p_comment)) > 0 and not v_share.allow_comments then return false; end if;
  if p_decision is not null and not v_share.allow_confirmation then return false; end if;
  insert into public.task_brief_share_feedback(user_id,share_id,client_name,comment,decision)
  values (v_share.user_id,v_share.id,trim(p_client_name),nullif(trim(p_comment),''),p_decision);
  return true;
end;
$function$;

commit;
