\set ON_ERROR_STOP on
set role authenticated;
select test.login(1);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'intake enabled without operator approval';
exception when insufficient_privilege then null;
end $$;
reset role;
-- Enable intake only in the disposable fixture.
update account_lifecycle.settings set requests_enabled=true where singleton;
set role anon;
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'anon was allowed';
exception when insufficient_privilege then null;
end $$;
reset role;
set role authenticated;
select test.login(1);
do $$ begin
  perform public.request_account_deletion('not confirmed');
  raise exception 'incorrect phrase accepted';
exception when invalid_parameter_value then null;
end $$;
do $$ begin
  perform count(*) from account_lifecycle.deletion_requests;
  raise exception 'private request table was readable';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  insert into account_lifecycle.deletion_requests(user_id) values ('00000000-0000-4000-8000-000000000002');
  raise exception 'direct insert allowed';
exception when insufficient_privilege then null;
end $$;
select test.login(1,301);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'stale password authentication accepted';
exception when insufficient_privilege then null;
end $$;
select test.login(1,0,2);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'session of other user accepted';
exception when insufficient_privilege then null;
end $$;
select test.login(3);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'unverified email accepted';
exception when insufficient_privilege then null;
end $$;
reset role;
insert into auth.mfa_factors values ('00000000-0000-4000-8000-000000000002','verified');
set role authenticated;
select test.login(2);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'MFA bypass accepted';
exception when insufficient_privilege then null;
end $$;
select test.login(2,0,null,'aal2');
select public.request_account_deletion('HAPUS AKUN');
select test.login(1);
do $$
declare r1 uuid; r2 uuid;
begin
  r1 := public.request_account_deletion('HAPUS AKUN');
  r2 := public.request_account_deletion('HAPUS AKUN');
  if r1 is null or r1 is distinct from r2 then raise exception 'idempotency failed'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from account_lifecycle.deletion_requests) <> 2 then
    raise exception 'unexpected request count';
  end if;
  if (select count(*) from auth.users) <> 3 or (select count(*) from public.email_accounts) <> 2 then
    raise exception 'submitting a request deleted account data';
  end if;
end $$;

-- A deliberately synthetic user only. Direct SQL deletion here exercises FK behavior,
-- not a substitute for Supabase Admin Auth in the real operator process.
delete from auth.users where id = '00000000-0000-4000-8000-000000000001';
do $$ begin
  if exists(select 1 from auth.sessions where user_id='00000000-0000-4000-8000-000000000001')
    or exists(select 1 from account_lifecycle.deletion_requests where user_id='00000000-0000-4000-8000-000000000001')
    or exists(select 1 from public.email_accounts where user_id='00000000-0000-4000-8000-000000000001')
    or exists(select 1 from public.lovable_projects where id='30000000-0000-4000-8000-000000000001')
    or exists(select 1 from public.task_brief_approvals where user_id='00000000-0000-4000-8000-000000000001')
    then raise exception 'test account cascade incomplete';
  end if;
  if not exists(select 1 from auth.users where id='00000000-0000-4000-8000-000000000002')
    or not exists(select 1 from account_lifecycle.deletion_requests where user_id='00000000-0000-4000-8000-000000000002')
    or not exists(select 1 from public.email_accounts where user_id='00000000-0000-4000-8000-000000000002')
    or not exists(select 1 from public.lovable_projects where id='30000000-0000-4000-8000-000000000002')
    or not exists(select 1 from public.task_brief_approvals where user_id='00000000-0000-4000-8000-000000000002' and reviewer_id is null)
    then raise exception 'other owner data was lost or reviewer identity retained';
  end if;
end $$;
-- Old JWT of deleted user must fail even if its expiry has not elapsed.
set role authenticated;
select test.login(1);
do $$ begin
  perform public.request_account_deletion('HAPUS AKUN');
  raise exception 'deleted session accepted';
exception when insufficient_privilege then null;
end $$;
reset role;
select 'All isolated deletion request / FK checks passed' as result;
