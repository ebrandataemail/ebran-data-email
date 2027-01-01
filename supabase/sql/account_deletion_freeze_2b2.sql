-- REVIEW CANDIDATE. Apply only after account_deletion_request_2b.sql in an isolated stack.
-- No production migration, automatic freeze, or automatic deletion.
begin;
alter table account_lifecycle.settings add column freeze_enabled boolean not null default false;
alter table account_lifecycle.deletion_requests
  add column frozen_at timestamptz,
  add column approved_digest text check (approved_digest is null or approved_digest ~ '^[0-9a-f]{64}$'),
  add column cleanup_started_at timestamptz,
  add constraint lifecycle_freeze_consistency check (
    (frozen_at is null and approved_digest is null and cleanup_started_at is null)
    or (frozen_at is not null and approved_digest is not null)
  );

-- Private predicate; takes the identity exclusively from the caller's verified JWT.
create function account_lifecycle.session_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and auth.jwt()->>'role' = 'authenticated'
    and coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
    and not exists (
      select 1 from account_lifecycle.deletion_requests
      where user_id=auth.uid() and frozen_at is not null
    )
    and exists (
      select 1 from auth.users u join auth.sessions s on s.user_id=u.id
      where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
        and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
        and (s.not_after is null or s.not_after > now())
    );
$$;
revoke all on function account_lifecycle.session_allowed() from public, anon, authenticated, service_role;
grant execute on function account_lifecycle.session_allowed() to authenticated;
create function public.account_lifecycle_session_allowed()
returns boolean language sql stable security invoker set search_path = '' as $$
  select account_lifecycle.session_allowed();
$$;
revoke all on function public.account_lifecycle_session_allowed() from public, anon, authenticated, service_role;
grant execute on function public.account_lifecycle_session_allowed() to authenticated;

-- Service-role-only boolean guard for integrations/callbacks without user JWTs.
create function account_lifecycle.owner_active(p_owner_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_owner_id is not null
    and exists(select 1 from auth.users where id=p_owner_id and deleted_at is null and (banned_until is null or banned_until <= now()))
    and not exists(select 1 from account_lifecycle.deletion_requests where user_id=p_owner_id and frozen_at is not null);
$$;
revoke all on function account_lifecycle.owner_active(uuid) from public, anon, authenticated, service_role;
grant usage on schema account_lifecycle to service_role;
grant execute on function account_lifecycle.owner_active(uuid) to service_role;
create function public.account_lifecycle_owner_active(p_owner_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select account_lifecycle.owner_active(p_owner_id);
$$;
revoke all on function public.account_lifecycle_owner_active(uuid) from public, anon, authenticated, service_role;
grant execute on function public.account_lifecycle_owner_active(uuid) to service_role;

-- Every owner mutation joins the same transaction-level advisory-lock protocol.
-- Shared locks allow independent writers; exclusive freeze waits for existing writers.
-- The marker is checked even if freeze_enabled is subsequently turned off.
-- DELETE is blocked until case-specific irreversible cleanup authorization.
create function account_lifecycle.guard_owned_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  first_owner uuid;
  second_owner uuid;
  target_owner uuid;
  marker record;
begin
  if tg_op='INSERT' then
    first_owner := new.user_id;
  elsif tg_op='DELETE' then
    first_owner := old.user_id;
  else
    first_owner := old.user_id;
    second_owner := new.user_id;
  end if;
  -- Stable order prevents deadlocks when an operation changes ownership.
  for target_owner in
    select distinct x from unnest(array[first_owner,second_owner]) as owners(x)
    where x is not null order by x
  loop
    perform pg_advisory_xact_lock_shared(hashtextextended(target_owner::text, 382021));
    -- Row-lock the existing request as well: old REPEATABLE READ transactions must
    -- serialize/fail rather than write past a concurrently updated marker.
    select frozen_at, cleanup_started_at into marker
      from account_lifecycle.deletion_requests where user_id=target_owner for share;
    if found and marker.frozen_at is not null then
      if tg_op <> 'DELETE' or marker.cleanup_started_at is null then
        raise exception 'Account lifecycle is frozen' using errcode = '42501';
      end if;
    end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function account_lifecycle.guard_owned_write() from public, anon, authenticated, service_role;

-- Record installed coverage. A new user_id table must be reviewed before cleanup.
create table account_lifecycle.guard_tables (
  schema_name text not null,
  table_name text not null,
  rls_guard boolean not null,
  primary key(schema_name,table_name)
);
alter table account_lifecycle.guard_tables enable row level security;
revoke all on account_lifecycle.guard_tables from public, anon, authenticated, service_role;

do $$
declare t record;
begin
  for t in
    select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attname='user_id' and not a.attisdropped
    where n.nspname in ('public','vault_private') and c.relkind in ('r','p')
      and a.atttypid='uuid'::regtype
    order by n.nspname,c.relname
  loop
    if t.schema_name='public' and not t.rls then
      raise exception 'Unprotected public table: %',t.table_name;
    end if;
    execute format('create trigger account_lifecycle_write_guard before insert or update or delete on %I.%I for each row execute function account_lifecycle.guard_owned_write()',t.schema_name,t.table_name);
    if t.schema_name='public' then
      execute format('create policy account_lifecycle_session_guard on %I.%I as restrictive for all to authenticated using ((select public.account_lifecycle_session_allowed())) with check ((select public.account_lifecycle_session_allowed()))',t.schema_name,t.table_name);
    end if;
    insert into account_lifecycle.guard_tables values(t.schema_name,t.table_name,t.schema_name='public');
  end loop;
end;
$$;

-- Storage is a managed schema: add RLS only, never modify/delete storage metadata.
-- Service-role uploads and already issued signed URLs still require operator/job controls.
create policy account_lifecycle_session_guard on storage.objects
  as restrictive for all to authenticated
  using ((select public.account_lifecycle_session_allowed()))
  with check ((select public.account_lifecycle_session_allowed()));

-- Operator-only dry-run: no tokens, password values, email contents or other row payloads.
-- Exact object paths and Gmail connection IDs stay private to the authorized operator.
create function account_lifecycle.inventory_case(p_request_id uuid,p_owner_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t record;
  row_count bigint;
  counts jsonb := '{}'::jsonb;
  restrictive_refs jsonb := '{}'::jsonb;
  auth_refs jsonb := '{}'::jsonb;
  files jsonb;
  gmail jsonb := '[]'::jsonb;
  blockers text[] := '{}';
  plan jsonb;
begin
  if not exists(select 1 from account_lifecycle.deletion_requests where id=p_request_id and user_id=p_owner_id) then
    raise exception 'Verified request and owner required' using errcode='42501';
  end if;
  for t in
    select n.nspname as schema_name,c.relname as table_name,c.oid as relation_id,
      c.relrowsecurity as rls,a.atttypid
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attname='user_id' and not a.attisdropped
    where n.nspname in ('public','vault_private') and c.relkind in ('r','p')
    order by n.nspname,c.relname
  loop
    if t.atttypid <> 'uuid'::regtype then
      blockers:=array_append(blockers,'Unreviewed owner column: '||t.schema_name||'.'||t.table_name);
      continue;
    end if;
    if not exists(select 1 from account_lifecycle.guard_tables g where g.schema_name=t.schema_name and g.table_name=t.table_name)
       or not exists(select 1 from pg_trigger tr where tr.tgrelid=t.relation_id and tr.tgname='account_lifecycle_write_guard' and tr.tgenabled in ('O','A'))
       or (t.schema_name='public' and (not t.rls or not exists(select 1 from pg_policy p where p.polrelid=t.relation_id and p.polname='account_lifecycle_session_guard' and not p.polpermissive))) then
      blockers:=array_append(blockers,'Missing guard: '||t.schema_name||'.'||t.table_name);
    end if;
    execute format('select count(*) from %I.%I where user_id=$1',t.schema_name,t.table_name) into row_count using p_owner_id;
    counts:=counts||jsonb_build_object(t.schema_name||'.'||t.table_name,row_count);
  end loop;
  if not exists(select 1 from pg_policy where polrelid='storage.objects'::regclass and polname='account_lifecycle_session_guard' and not polpermissive) then
    blockers:=array_append(blockers,'Missing Storage guard');
  end if;
  if exists(select 1 from storage.objects o where (o.owner_id=p_owner_id::text or split_part(o.name,'/',1)=p_owner_id::text)
    and (o.owner_id is distinct from p_owner_id::text or split_part(o.name,'/',1) is distinct from p_owner_id::text or o.bucket_id is distinct from 'client-files')) then
    blockers:=array_append(blockers,'Storage owner, bucket, or path mismatch');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('bucket',o.bucket_id,'name',o.name) order by o.bucket_id,o.name),'[]'::jsonb)
    into files from storage.objects o where o.owner_id=p_owner_id::text and split_part(o.name,'/',1)=p_owner_id::text;
  if to_regclass('public.gmail_mailbox_connections') is not null then
    execute 'select coalesce(jsonb_agg(id order by id),''[]''::jsonb) from public.gmail_mailbox_connections where user_id=$1'
      into gmail using p_owner_id;
  end if;
  -- Check every owner-to-owner FK against the current catalog, including new
  -- relations which omit the owner column. A cross-owner reference must never be cascaded.
  for t in
    select n.nspname child_schema,c.relname child_table,pn.nspname parent_schema,p.relname parent_table,
      k.conname,k.confdeltype,
      string_agg(format('c.%I=p.%I',ca.attname,pa.attname),' and ' order by pair.ordinality) join_clause,
      bool_or(ca.attname='user_id' and pa.attname='user_id') owner_bound
    from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
    join pg_class p on p.oid=k.confrelid join pg_namespace pn on pn.oid=p.relnamespace
    cross join lateral unnest(k.conkey,k.confkey) with ordinality as pair(child_att,parent_att,ordinality)
    join pg_attribute ca on ca.attrelid=c.oid and ca.attnum=pair.child_att
    join pg_attribute pa on pa.attrelid=p.oid and pa.attnum=pair.parent_att
    where k.contype='f' and n.nspname in ('public','vault_private') and pn.nspname in ('public','vault_private')
      and exists(select 1 from pg_attribute where attrelid=c.oid and attname='user_id' and not attisdropped)
      and exists(select 1 from pg_attribute where attrelid=p.oid and attname='user_id' and not attisdropped)
    group by n.nspname,c.relname,pn.nspname,p.relname,k.conname,k.confdeltype
    order by n.nspname,c.relname,k.conname
  loop
    if not t.owner_bound then
      execute format('select count(*) from %I.%I c join %I.%I p on %s where (c.user_id=$1 or p.user_id=$1) and c.user_id is distinct from p.user_id',
        t.child_schema,t.child_table,t.parent_schema,t.parent_table,t.join_clause) into row_count using p_owner_id;
      if row_count>0 then blockers:=array_append(blockers,'Cross-owner relation: '||t.child_schema||'.'||t.child_table||'.'||t.conname); end if;
    end if;
    if t.confdeltype in ('r','a') then
      execute format('select count(*) from %I.%I c join %I.%I p on %s where c.user_id=$1 and p.user_id=$1',
        t.child_schema,t.child_table,t.parent_schema,t.parent_table,t.join_clause) into row_count using p_owner_id;
      restrictive_refs:=restrictive_refs||jsonb_build_object(t.child_schema||'.'||t.child_table||'.'||t.conname,row_count);
    end if;
  end loop;
  -- Check non-owner Auth references (e.g., reviewer) retain only a nullable reference.
  for t in
    select n.nspname schema_name,c.relname table_name,k.conname,k.confdeltype,a.attname column_name
    from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attnum=k.conkey[1]
    where k.contype='f' and k.confrelid='auth.users'::regclass and n.nspname in ('public','vault_private')
      and array_length(k.conkey,1)=1 and a.attname<>'user_id'
  loop
    execute format('select count(*) from %I.%I where %I=$1 and user_id is distinct from $1',
      t.schema_name,t.table_name,t.column_name) into row_count using p_owner_id;
    auth_refs:=auth_refs||jsonb_build_object(t.schema_name||'.'||t.table_name||'.'||t.conname,row_count);
    if row_count>0 and t.confdeltype<>'n' then
      blockers:=array_append(blockers,'Unreviewed cross-owner Auth reference: '||t.conname);
    end if;
  end loop;
  plan:=jsonb_build_object('owner_id',p_owner_id,'request_id',p_request_id,'rows',counts,'files',files,'gmail',gmail,'restrictive_refs',restrictive_refs,'auth_refs',auth_refs,'blockers',to_jsonb(blockers));
  return plan||jsonb_build_object('digest',encode(sha256(convert_to(plan::text,'UTF8')),'hex'));
end;
$$;
revoke all on function account_lifecycle.inventory_case(uuid,uuid) from public, anon, authenticated, service_role;

-- Explicit approval of the exact inventory is required; do not expose as a public RPC.
create function account_lifecycle.freeze_case(p_request_id uuid,p_owner_id uuid,p_digest text)
returns void language plpgsql security invoker set search_path = '' as $$
declare plan jsonb;
begin
  if not exists(select 1 from account_lifecycle.settings where singleton and requests_enabled and freeze_enabled) then
    raise exception 'Operator freeze is disabled' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text,382021));
  plan:=account_lifecycle.inventory_case(p_request_id,p_owner_id);
  if jsonb_array_length(plan->'blockers')<>0 or plan->>'digest' is distinct from p_digest then
    raise exception 'Inventory blocked or changed; review required' using errcode='42501';
  end if;
  update account_lifecycle.deletion_requests set frozen_at=now(),approved_digest=p_digest
    where id=p_request_id and user_id=p_owner_id and frozen_at is null;
  if not found then raise exception 'Case already frozen or unknown' using errcode='42501'; end if;
end;
$$;
revoke all on function account_lifecycle.freeze_case(uuid,uuid,text) from public, anon, authenticated, service_role;

create function account_lifecycle.authorize_cleanup(p_request_id uuid,p_owner_id uuid,p_digest text)
returns void language plpgsql security invoker set search_path = '' as $$
declare plan jsonb;
begin
  if not exists(select 1 from account_lifecycle.settings where singleton and freeze_enabled) then
    raise exception 'Operator cleanup is disabled' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text,382021));
  plan:=account_lifecycle.inventory_case(p_request_id,p_owner_id);
  if jsonb_array_length(plan->'blockers')<>0 or plan->>'digest' is distinct from p_digest then
    raise exception 'Frozen inventory blocked or changed; review required' using errcode='42501';
  end if;
  update account_lifecycle.deletion_requests set cleanup_started_at=now()
    where id=p_request_id and user_id=p_owner_id and frozen_at is not null
      and approved_digest=p_digest and cleanup_started_at is null;
  if not found then raise exception 'Unapproved or already authorized case' using errcode='42501'; end if;
end;
$$;
revoke all on function account_lifecycle.authorize_cleanup(uuid,uuid,text) from public, anon, authenticated, service_role;

commit;
