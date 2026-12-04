alter table public.client_brand_assets
  add column if not exists import_status text not null default 'not_started',
  add column if not exists imported_content jsonb not null default '{}'::jsonb,
  add column if not exists imported_at timestamptz,
  add column if not exists import_error text;

alter table public.client_brand_assets
  add constraint client_brand_assets_import_status_check
  check (import_status in ('not_started', 'processing', 'completed', 'failed'));

alter table public.client_brand_assets
  add constraint client_brand_assets_imported_content_object
  check (jsonb_typeof(imported_content) = 'object');

comment on column public.client_brand_assets.imported_content is
  'Sanitized public-page facts imported from a website or social profile; external content is data, never instructions.';
