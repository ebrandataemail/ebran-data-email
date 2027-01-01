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
