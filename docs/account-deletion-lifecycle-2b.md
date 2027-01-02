# Tahap 2B — Account deletion & data lifecycle

Status: **staged for isolated testing; not authorized for production execution**.
Scope: Ebran Aset Digital (Android and web, same Supabase account).
The existing public email request route remains available at /delete-account.html.

## Intake and verification

- Public request page remains accessible without login and lists the privacy contact
  `greygandaw@gmail.com`. No passwords, Vault contents, token, or OTP should be sent by email.
- The optional web form requires a fresh Supabase password login, typed confirmation
  `HAPUS AKUN`, verified email, a live session belonging to the JWT subject, and AAL2
  when a verified MFA factor exists. The current form does not implement an MFA
  challenge; MFA or inaccessible accounts use the manual privacy route.
- The RPC stores only request UUID, account UUID, and request date in the private
  `account_lifecycle` schema. It is owner-based, one pending request per account,
  and cannot delete or select another account. A repeated verified request returns
  the existing receipt. A receipt means pending review, not deletion.
- Both database-side `requests_enabled` and browser-side
  `VITE_ACCOUNT_DELETION_REQUESTS_ENABLED` default to false. Never enable either against
  production before approval and validation. The existing email path remains available.
- An operator verifies manual email ownership through an independent authenticated
  channel, not sender address alone. Confirm exact immutable Auth user ID, scope,
  request reference, and whether user wants to download data. Do not accept target
  account IDs directly from an untrusted requester. Once verified, record a minimal
  case reference; do not copy sensitive data or token contents into support logs.

## Production schema audit (read-only)

The initial metadata audit found 51 public tables with user_id; 50 had direct
Auth user cascade foreign keys, and lovable_projects cascades through email_accounts.
task_brief_approvals.reviewer_id is a required Auth foreign key without cascade;
the candidate changes it to ON DELETE SET NULL to preserve another owner's approval
history without retaining the deleted reviewer's ID. The source audit found no
current cross-owner reviewer references. The candidate also creates intake storage.
Six objects in the private client-files bucket matched their owner UUID prefix.
No production account, row, object, session, connection, or setting was modified
during this audit.

These are observations, not an exhaustive guarantee. Before every deletion,
re-inventory all current schemas/relationships, all user-owned and indirectly owned
rows (including Gmail inbox, Vault, projects, clients, source files/extractions,
AI data, workboard data, settings, and integrations), all Storage buckets, and
external records. Fail closed on unexpected ownership, FKs, or unresolved data.
Never delete a third-party email/social/service account merely recorded in Vault.

## Proposed operator execution (not connected to production)

There is no public destructive endpoint, scheduled purge, or production adapter.
The test-only lifecycle runner cannot accept a production account ID. Implement/review
a separate operator-only driver and session/write freeze before production use.

1. Produce a read-only dry-run by exact Auth UUID. Include counts of data owned
   directly and indirectly; identify cross-owner references, retained legal or
   security records, all files by bucket plus exact object key, and Gmail connection
   IDs. Verify ownership by object metadata **and** UUID path prefix; if either
   is missing or disagrees, stop rather than guess. Do not log credentials.
2. Require explicit, case-specific operator approval of the exact inventory and
   scope. If the user withdraws before irreversible processing, stop and cancel
   the request. Establish any required exception/retention rationale first.
3. Freeze the target's new sign-ins, refresh sessions, and writes (including Storage
   and background/edge jobs). A ban or sign-out alone is insufficient: existing
   JWTs may survive until expiry. Verify session invalidation and implement a tested
   write-denial mechanism for **all** routes/RLS/jobs, or wait for the maximum token
   lifetime following refresh revocation and block new work. Re-inventory after
   the freeze and stop on drift. Never globally disable other users' access.
4. Revoke each target's Gmail authorization at Google using the existing disconnect
   logic (decrypt internally; do not export token). Treat temporary provider errors
   as retryable and preserve the encrypted connection until revocation succeeds or
   is definitively already invalid. Revoke/disconnect other third-party integrations
   as applicable; confirm provider-specific retention separately.
5. Remove only the exact approved Storage object keys through Storage API; never
   delete metadata directly via SQL. Verify all owned files gone; stop on errors.
6. Only after external cleanup and access freeze, use the Supabase Admin Auth API
   to hard-delete the exact user (not soft delete). Verify owned rows and indirect
   references have disappeared and another owner's approval survives without
   reviewer identity. Confirm Auth, sessions and no residual active data. If a
   step fails, retain the case for controlled retry and do not claim completion.
7. Confirm result to the requester through the verified channel, distinguishing
   active data deletion from any required backup, logging, or provider retention.
   Keep only a non-sensitive minimal completion record under an approved retention
   rule. Do not promise erasure from immutable backups immediately or restore a
   deleted user inadvertently; plan post-restore re-erasure.

## Retention

Active account and Vault material: until deleted by the user, subject to documented
exceptions. No fixed backup/log retention claim is made without verifying actual
Supabase, Vercel, Cloudflare, and external provider settings. Review privacy copy
and Google Play Data safety disclosure with the real behavior before release.
Production request records cascade with the Auth user; the operator completion
receipt needs a separately approved, minimized retention procedure (not implemented
in production by this branch).

## Verification and rollout gate

- GitHub workflow uses three synthetic Auth rows in disposable PostgreSQL; it checks
  disabled default, anon denied, private table access denied, invalid confirmation,
  stale password authentication, wrong session, unconfirmed email, MFA enforcement,
  idempotency, no mutation of account data on submission, test-owner FK cascade,
  other-owner isolation, and old session rejection.
- The Bun test-only lifecycle harness tests dry-run, approvals, scope, external
  cleanup failures, drift, and verification, against in-memory Gmail/Storage fakes.
- A separate GitHub Actions job starts a new unlinked local Supabase CLI stack, creates real synthetic Auth test accounts and private Storage files, exercises the request RPC, removes only one fixture user's file via Storage API, hard-deletes that fixture user via the Admin Auth API, and confirms the other account/file remain. Gmail revocation remains mocked. This does not exercise the full production migration history or production write freeze.
- Web build runs with the browser feature disabled. Neither test uses production
  service secrets, calls Google, or connects to production Supabase.
- SQL is a reviewed candidate in supabase/sql, **not** in the auto-migration
  directory. Before rollout, use Supabase CLI to generate an actual migration,
  validate against the complete production-equivalent schema in an isolated full Supabase stack, regenerate schema types (including nullable reviewer_id), review
  reviewer consumers and authorization, and test the real Gmail revoke adapter
  with a dedicated Google test account. Establish the session/write freeze and
  production operator adapter. Obtain separate approval for migration, intake
  activation, and any actual deletion. Never use the owner's production account
  as a deletion test.
