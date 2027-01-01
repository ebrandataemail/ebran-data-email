# Tahap 2B.2 — pre-production validation

## Boundaries

All candidates are in the draft PR. No production migration, settings change,
account freeze, Google revocation, file deletion, or deployment is authorized.
The owner request intake remains default-off. The Gmail smoke test is separately gated
and must never have access to production accounts, production OAuth credentials or
production Supabase. Its environment is intentionally distinct from standard CI.

## Read-only audit (1 January 2027)

- Production Supabase organization plan: Free; project healthy, PostgreSQL 17.
- 51 public base tables have a UUID user_id and RLS enabled. 50 direct owner
  foreign keys cascade from auth.users; lovable_projects cascades indirectly via
  its parent email account. A further private owner table,
  vault_private.ai_gateway_rate_limits, directly cascades from Auth. Auth-managed
  session/identity/factor tables are outside app-owned tables.
- All 73 current foreign keys between owner tables were audited. 45 include the owner
  in the foreign key; the remaining 28 were checked using aggregate joins; zero
  cross-owner mismatches were found. The operator inventory rechecks every such
  relationship at runtime and blocks a case if a cross-owner link exists.
  Three same-owner dependency constraints use RESTRICT or NO ACTION:
  projects_client_owner_fkey, task_brief_shares_version_fkey, and
  client_source_extractions_owner_client_fk. The inventory records their counts;
  operator must review child-before-parent cleanup order, then re-inventory and
  verify. A full cascade cannot be assumed just from direct Auth FKs.
- Cross-owner task_brief_approvals.reviewer_id requires candidate SET NULL.
  task_brief_versions.created_by and task_briefs.approved_by already SET NULL.
- All six current Storage objects match the owner prefix in the private
  client-files bucket. Never delete storage.objects rows directly.
- Two authenticated security-definer RPCs (get_or_create_my_ntfy_topic,
  set_my_ntfy_enabled) and two anonymous share-link RPCs (get_shared_task_brief,
  submit_shared_task_brief_feedback) bypass ordinary RLS. A separate reviewed
  SQL candidate adds lifecycle checks to all four, preserving signatures and grants.
  The local fixture exercises public read/feedback denial and notification access.
  Previously issued signed Storage URLs still require expiry/drain before processing.
- Audit used metadata/aggregate reads only, not customer content, tokens or owner IDs.
  Schema coverage must be regenerated if new tables, RPCs or integrations are added.

## Operator freeze candidate

1. Apply the request SQL, freeze SQL, and RPC gate SQL only on a fresh isolated stack.
   The latter installs a live-session predicate, restrictive authenticated
   policies over discovered owner tables and Storage, and a database mutation
   guard including the private rate-limit table. The mutation guard participates
   in per-owner advisory locks and blocks INSERT/UPDATE even for service role;
   DELETE is denied until separate cleanup approval. A frozen account remains
   frozen if the toggle is turned off.
2. The service-role-only owner-active boolean and authenticated session boolean are
   used by staged web, phone Vault, AI, OCR, Gmail and webhook entry points. Enable
   ACCOUNT_LIFECYCLE_SESSION_GUARD_ENABLED in both server and Edge runtimes only
   after the database candidate is installed and verified. Guard failures deny
   access. No generated Auth middleware was rewritten.
3. Operator (database owner only) obtains inventory_case(request UUID, owner UUID).
   The JSON contains per-table counts, exact Storage paths, Gmail connection IDs,
   blockers, and SHA-256 digest. It has no credentials, emails or row payloads.
   Unexpected missing table guards, cross-owner project ownership or mismatched
   object owner/prefix/bucket prevents approval.
4. With explicit case approval and the operator toggle enabled, freeze_case binds
   the request, immutable UUID and digest. Recheck inventory and authorize_cleanup
   separately before any irreversible action. Neither function deletes anything.
   Case freeze blocks other authenticated operations while leaving other accounts
   unaffected. Do not weaken or bypass the freeze marker for convenience.
5. Operator runner must additionally ban the Auth user, revoke refresh sessions,
   drain already-running work and wait out outstanding signed Storage URL/token
   lifetimes where necessary. RLS does not revoke already-issued signed URLs,
   and admins/service-role Storage API can bypass RLS. Revoke Gmail before
   deleting connection credentials; only remove exact approved objects through
   Storage API. Use Admin Auth hard-delete last; verify all residuals.
6. A complete production-equivalent migration-history run, rollout performance
   review, RPC read review, background/Storage service-role drain and signed URL
   expiry evidence are required before approving any production case. A lock or
   ban alone is not proof of full revocation. No automated production eraser
   is provided.

## Real Google test (one-time)

Use a dedicated Google test user and a separate testing-mode OAuth client with
Gmail readonly, openid and userinfo.email scopes. Add the official OAuth
Playground redirect URI only to the **test** OAuth client:
https://developers.google.com/oauthplayground

- In OAuth Playground settings, choose own OAuth credentials (test client only).
  Authorize only the dedicated test account; exchange authorization code for
  tokens and obtain its refresh token. Do not send tokens/password/client secret
  through chat, email, a commit, workflow inputs or logs.
- Create a GitHub repository **environment** named gmail-revocation-test. Restrict
  its allowed deployment branch to security/account-deletion-2b where available.
  Add the following four **environment secrets** (not production secrets):
  GMAIL_TEST_USER_EMAIL, GMAIL_TEST_CLIENT_ID, GMAIL_TEST_CLIENT_SECRET,
  GMAIL_TEST_REFRESH_TOKEN. Do not add secrets to an issue/PR or repository file.
- Notify the operator that the secrets are ready and explicitly confirm the account
  and OAuth client are isolated. The workflow is gated on a dedicated push
  commit message, not normal code pushes. It verifies the refresh grant, verified
  Google identity, and Gmail profile before invoking the same revoke helper used
  by Disconnect. It verifies subsequent refresh is rejected (invalid_grant).
  It does not read messages or touch Supabase. Delete the environment secrets
  after the run. Reauthorize the test account separately if needed.

## Retention & restore

- Supabase Free does not include automated downloadable daily backups (official
  Supabase Free-plan backup guidance). This does not prove there are no provider
  recovery copies or manual dumps. Do not declare a fixed expiry without evidence.
- Account database records and private object data remain active until removal
  under the privacy policy; database backups contain object metadata, not object
  contents. Storage cleanup must use the Storage API.
- Verified Supabase Free tier: published API/database log retention is one day
  (https://supabase.com/docs/guides/observability/logs). Vercel team plan is Hobby;
  published runtime-log retention is one hour (https://vercel.com/docs/logs/runtime).
  Cloudflare Worker ebran-data-email settings show an assets binding only and
  no explicit observability setting; no KV, D1, or R2 binding was present in that
  Worker configuration. Current Workers Logs documentation states maximum
  retention seven days, not proof of this account's specific setting or external
  log exports (https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
- Actual manual exports, third-party provider recovery copies and log exports
  remain to be verified; do not promise instant physical deletion or a false
  retention period. No backup deletion or provider setting was changed. Never store raw tokens,
  Vault material, email content, or customer identifiers in CI/support logs.
- Proposed minimal completed-case receipt: case UUID, completion timestamp,
  outcome and documented exception only, with an explicit retention decision
  before live use. A protected restore suppression ledger may need a keyed
  pseudonymous identifier until backup expiry; retain it separately from restored
  data, restrict access, replay verified deletion cases after any restore, and
  verify restorations do not reactivate deleted users. Do not add this ledger to
  production before legal/retention review and an approved key lifecycle.

## Remaining approval gates

No live schema application or merge to main. Obtain separate approval for
production-equivalent validation, migration/rollout and the actual case-wise
operator execution. Confirm the Google smoke test result after dedicated
credentials are configured. Existing public email request route remains usable.

## Verification evidence and migration history blocker (1 January 2027)

- Dedicated isolated security workflow: https://github.com/ebrandataemail/ebran-data-email/actions/runs/53073006197 — 3/3 jobs passed, 13 unit tests passed, SQL and real local Supabase fixtures passed including freeze, Storage, private inventory, service-role writes, public shares, ntfy gates, FK cross-owner and child-first cleanup.
- One-time repository formatter applied the exact Prettier output to gmail-oauth and removed the temporary workflow. General CI passed: https://github.com/ebrandataemail/ebran-data-email/actions/runs/53073543946.
- Full migration-history audit: https://github.com/ebrandataemail/ebran-data-email/actions/runs/53073540018 — local cron was disabled and replay stopped at migration 20261030195152_ads_marketing_assets_foundation.sql because ads_assets had already been created by 20261030190000_create_ads_assets.sql. These are different schema definitions, not an interchangeable duplicate. Do not bypass by adding IF NOT EXISTS or dropping a production table.
- Read-only migration metadata comparison: GitHub has 59 migration files; live Supabase records 65 migration versions. 37 exact version matches; 22 repository-only versions and 28 live-only versions, of which 21 migration names correspond under differing timestamps. One repository-only name (create_ads_assets) is not recorded on live. Seven live-only names lack a counterpart in the repository: revoke_anon_access_internal_tables_20261205, revoke_postgres_anon_default_privileges_public_20261205, revoke_public_execute_trigger_helpers_20261205, fix_client_source_extractions_asset_owner_policy, ai_gateway_user_rate_limit_v1, ai_gateway_rate_limit_service_rpc_wrapper, gmail_oauth_pkce_verifier_v1.
- A separate migration reconciliation/baseline audit is required. Preserve applied history, compare live definitions and constraints read-only, generate a reviewed schema-only baseline in an isolated environment, replay and compare before production. Do not modify historical applied migrations or repair production migration history without specific approval.
- Actual Google smoke test workflow is installed in the draft branch but skipped on normal pushes. The user must configure the dedicated environment secrets; no live revoke has been performed as part of these results.
