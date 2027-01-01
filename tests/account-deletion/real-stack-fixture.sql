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
