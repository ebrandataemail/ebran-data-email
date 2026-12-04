alter table public.client_source_extractions
  add column if not exists reviewed_at timestamptz,
  add column if not exists verified_groups jsonb not null default '[]'::jsonb;

alter table public.client_source_extractions
  add constraint client_source_extractions_verified_groups_array
  check (jsonb_typeof(verified_groups) = 'array');

comment on column public.client_source_extractions.reviewed_at is
  'Timestamp when the owner reviewed normalized OCR output.';
comment on column public.client_source_extractions.verified_groups is
  'Owner-verified OCR information group keys for this extraction.';
