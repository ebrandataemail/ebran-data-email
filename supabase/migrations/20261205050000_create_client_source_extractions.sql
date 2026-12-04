create table if not exists public.client_source_extractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  asset_id uuid not null references public.client_brand_assets(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','processing','completed','failed')),
  ocr_provider text not null default 'ocr.space',
  ocr_engine text not null default '2',
  file_name text,
  mime_type text,
  page_count integer,
  extracted_text text,
  normalized_data jsonb not null default '{}'::jsonb,
  quality_report jsonb not null default '{}'::jsonb,
  error_message text,
  processing_started_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_source_extractions_owner_client_fk
    foreign key (user_id, client_id) references public.clients(user_id, id)
);

create index if not exists idx_client_source_extractions_client_created
  on public.client_source_extractions (client_id, created_at desc);
create index if not exists idx_client_source_extractions_asset
  on public.client_source_extractions (asset_id);
create index if not exists idx_client_source_extractions_user
  on public.client_source_extractions (user_id);

alter table public.client_source_extractions enable row level security;

create policy client_source_extractions_owner_select
on public.client_source_extractions for select to authenticated
using (
  user_id = (select auth.uid())
  and exists (select 1 from public.clients c where c.id = client_id and c.user_id = (select auth.uid()))
);

create policy client_source_extractions_owner_insert
on public.client_source_extractions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.clients c where c.id = client_id and c.user_id = (select auth.uid()))
  and exists (select 1 from public.client_brand_assets a where a.id = asset_id and a.client_id = client_id and a.user_id = (select auth.uid()))
);

create policy client_source_extractions_owner_update
on public.client_source_extractions for update to authenticated
using (
  user_id = (select auth.uid())
  and exists (select 1 from public.clients c where c.id = client_id and c.user_id = (select auth.uid()))
)
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.clients c where c.id = client_id and c.user_id = (select auth.uid()))
);

create policy client_source_extractions_owner_delete
on public.client_source_extractions for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.client_source_extractions from anon;
grant select, insert, update, delete on public.client_source_extractions to authenticated;
