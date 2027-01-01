/**
 * End-to-end Auth and Storage check against a brand-new disposable CLI stack only.
 * This is a test, never an account deletion utility for real projects.
 */
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const endpoint = new URL(process.env["DELETION_FIXTURE_API_URL"] ?? "");
assert(
  process.env["DELETION_FIXTURE_LOCAL_ONLY"] === "yes" &&
    endpoint.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(endpoint.hostname) &&
    endpoint.port === "54321" &&
    endpoint.pathname === "/" &&
    !endpoint.username &&
    !endpoint.password,
  "Refusing non-local Supabase target",
);
const anon = process.env["DELETION_FIXTURE_ANON_KEY"];
const service = process.env["DELETION_FIXTURE_SERVICE_KEY"];
const dbUrl = new URL(process.env["DELETION_FIXTURE_DB_URL"] ?? "");
assert(["127.0.0.1", "localhost"].includes(dbUrl.hostname) && dbUrl.port === "54322" && dbUrl.pathname === "/postgres", "Refusing non-local SQL target");
function sql(statement: string, params: Record<string, string> = {}, fail = false): string {
  const args = ["psql", "-X", "-At", "-v", "ON_ERROR_STOP=1", dbUrl.href];
  for (const [key, value] of Object.entries(params)) args.push("-v", key + "=" + value);
  const result = Bun.spawnSync(args, { stdin: Buffer.from(statement), stderr: "pipe" });
  assert.equal(result.exitCode === 0, !fail, "Unexpected isolated SQL result: " + new TextDecoder().decode(result.stderr).slice(0, 500));
  return new TextDecoder().decode(result.stdout).trim();
}
assert(anon && service, "Disposable CLI credentials required");
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(endpoint.origin, service, options);
const a = createClient(endpoint.origin, anon, options);
const b = createClient(endpoint.origin, anon, options);
const publicClient = createClient(endpoint.origin, anon, options);

async function syntheticAccount(client: SupabaseClient, label: string) {
  const email = "deletion-fixture-" + label + "-" + crypto.randomUUID() + "@example.invalid";
  const password = crypto.randomUUID() + "!Aa1";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert(!created.error && created.data.user, "Fixture user creation failed");
  const logged = await client.auth.signInWithPassword({ email, password });
  assert(!logged.error && logged.data.session, "Fixture login failed");
  assert.equal(logged.data.user?.id, created.data.user.id);
  return { id: created.data.user.id, token: logged.data.session.access_token };
}

const first = await syntheticAccount(a, "a");
const other = await syntheticAccount(b, "b");
assert.notEqual(first.id, other.id);
assert(!((await admin.storage.createBucket("client-files", { public: false })).error));
const pathA = first.id + "/test-a.txt";
const pathB = other.id + "/test-b.txt";
assert(!(await a.storage.from("client-files").upload(pathA, new Blob(["synthetic A"]))).error);
assert(!(await b.storage.from("client-files").upload(pathB, new Blob(["synthetic B"]))).error);
assert((await a.storage.from("client-files").upload(other.id + "/unsafe.txt", new Blob(["deny"]))).error);
assert(!(await admin.from("email_accounts").insert([{ user_id: first.id }, { user_id: other.id }])).error);
assert(!(await admin.from("task_brief_approvals").insert({ user_id: other.id, reviewer_id: first.id })).error);

const firstRequest = await a.rpc("request_account_deletion", { p_confirmation: "HAPUS AKUN" });
assert(!firstRequest.error && typeof firstRequest.data === "string", "Fresh real Auth request failed");
const repeated = await a.rpc("request_account_deletion", { p_confirmation: "HAPUS AKUN" });
assert(!repeated.error && repeated.data === firstRequest.data, "Duplicate request not idempotent");
const otherRequest = await b.rpc("request_account_deletion", { p_confirmation: "HAPUS AKUN" });
assert(!otherRequest.error && otherRequest.data !== firstRequest.data, "Second account isolation failed");
assert(!(await admin.auth.admin.getUserById(first.id)).error, "Request unexpectedly deleted Auth");
assert(!(await a.storage.from("client-files").download(pathA)).error, "Request unexpectedly removed file");

// Use operator SQL against the local stack only. No production adapter is installed.
const caseParams = { case_id: firstRequest.data, owner_id: first.id };
const inventory = () => JSON.parse(sql("select account_lifecycle.inventory_case(:'case_id'::uuid,:'owner_id'::uuid);", caseParams));
const freezeSql = "select account_lifecycle.freeze_case(:'case_id'::uuid,:'owner_id'::uuid,:'digest');";
const cleanupSql = "select account_lifecycle.authorize_cleanup(:'case_id'::uuid,:'owner_id'::uuid,:'digest');";

assert.equal((await a.rpc("account_lifecycle_session_allowed")).data, true);
assert.equal((await b.rpc("account_lifecycle_session_allowed")).data, true);
assert((await a.rpc("account_lifecycle_owner_active", { p_owner_id: other.id })).error);
assert.equal((await admin.rpc("account_lifecycle_owner_active", { p_owner_id: first.id })).data, true);
sql("insert into vault_private.ai_gateway_rate_limits(user_id) values(:'owner_id'::uuid);", caseParams);
const ownedAccount = await admin.from("email_accounts").select("id").eq("user_id", first.id).single();
assert(!ownedAccount.error && ownedAccount.data);
const badProject = await admin.from("lovable_projects").insert({
  user_id: other.id, account_id: ownedAccount.data.id,
}).select("id").single();
assert(!badProject.error && badProject.data);
assert(inventory().blockers.some((reason: string) => reason.includes("Cross-owner relation: public.lovable_projects")));
assert(!(await admin.from("lovable_projects").delete().eq("id", badProject.data.id)).error);
const brief = await admin.from("task_briefs").insert({ user_id: first.id, title: "Synthetic public share" }).select("id").single();
assert(!brief.error && brief.data);
assert(!(await admin.from("task_brief_versions").insert({ user_id: first.id, brief_id: brief.data.id, version_number: 1, snapshot: { title: "Synthetic public share" } })).error);
const shareHash = "a".repeat(64);
const share = await admin.from("task_brief_shares").insert({ user_id: first.id, brief_id: brief.data.id, version_number: 1, token_hash: shareHash }).select("id").single();
assert(!share.error && share.data);
assert((await publicClient.rpc("get_shared_task_brief", { p_token_hash: shareHash })).data, "Public share fixture unavailable");
assert(!(await a.rpc("get_or_create_my_ntfy_topic")).error);
const plan = inventory();
assert.deepEqual(plan.blockers, []);
assert.equal(plan.rows["vault_private.ai_gateway_rate_limits"], 1);
assert.equal(plan.files.length, 1);
assert.equal(plan.restrictive_refs["public.task_brief_shares.task_brief_shares_version_fkey"], 1);
const approved = { ...caseParams, digest: plan.digest };
sql(freezeSql, approved, true); // default-off operator gate
sql("update account_lifecycle.settings set freeze_enabled=true where singleton;");
sql(freezeSql, { ...approved, digest: "0".repeat(64) }, true);
sql(freezeSql, approved);
assert.equal((await a.rpc("account_lifecycle_session_allowed")).data, false);
assert.equal((await admin.rpc("account_lifecycle_owner_active", { p_owner_id: first.id })).data, false);
assert.equal((await b.rpc("account_lifecycle_session_allowed")).data, true);
assert.equal((await publicClient.rpc("get_shared_task_brief", { p_token_hash: shareHash })).data, null, "Frozen public share leaked");
const feedback = await publicClient.rpc("submit_shared_task_brief_feedback", { p_token_hash: shareHash, p_client_name: "Test", p_comment: "blocked", p_decision: null });
assert(!feedback.error && feedback.data === false, "Frozen public share received feedback");
assert((await a.rpc("get_or_create_my_ntfy_topic")).error, "Frozen ntfy topic access permitted");
assert((await a.rpc("set_my_ntfy_enabled", { p_enabled: true })).error, "Frozen ntfy mutation permitted");
assert(!(await b.rpc("get_or_create_my_ntfy_topic")).error, "Other owner's notification access lost");
assert.equal((await a.from("email_accounts").select("id")).data?.length, 0);
assert.equal((await b.from("email_accounts").select("id")).data?.length, 1);
assert((await a.from("email_accounts").insert({ user_id: first.id })).error, "Frozen user insert was allowed");
assert((await admin.from("email_accounts").insert({ user_id: first.id })).error, "Service role insert bypassed freeze");
assert((await admin.from("email_accounts").update({ user_id: first.id }).eq("user_id", first.id)).error, "Service role update bypassed freeze");
assert((await admin.from("email_accounts").delete().eq("user_id", first.id)).error, "Premature service role deletion was allowed");
assert((await a.storage.from("client-files").upload(first.id + "/blocked.txt", new Blob(["deny"]))).error);
assert((await a.storage.from("client-files").download(pathA)).error, "Frozen Storage read succeeded");
assert(!(await b.storage.from("client-files").download(pathB)).error);
assert.equal(inventory().digest, approved.digest);
sql("update account_lifecycle.settings set freeze_enabled=false where singleton;");
assert.equal((await a.rpc("account_lifecycle_session_allowed")).data, false, "Switch disabled existing freeze");
sql(cleanupSql, approved, true);
sql("update account_lifecycle.settings set freeze_enabled=true where singleton;");
sql(cleanupSql, { ...approved, digest: "0".repeat(64) }, true);
// B created a notification row only for itself; target inventory remains unchanged.
sql(cleanupSql, approved);
assert(!(await admin.from("task_brief_shares").delete().eq("id", share.data.id).eq("user_id", first.id)).error, "Approved child-first cleanup failed");
console.log("Isolated operator freeze, private inventory, RLS/Storage and service-role mutation guards passed.");

// Only synthetic user A created above. No other test user or provider account is touched.
// Sign out and ban the fixture before final deletion. No concurrent production jobs.
assert(!(await a.auth.signOut({ scope: "global" })).error);
assert(!(await admin.auth.admin.updateUserById(first.id, { ban_duration: "1h" })).error);
const removed = await admin.storage.from("client-files").remove([pathA]);
assert(!removed.error, "Fixture Storage removal failed");
assert.equal((await admin.storage.from("client-files").list(first.id)).data?.length, 0);
assert(!(await admin.storage.from("client-files").download(pathB)).error, "Other user's file was lost");

assert(!(await admin.auth.admin.deleteUser(first.id, false)).error, "Fixture Auth hard deletion failed");
assert((await admin.auth.admin.getUserById(first.id)).error, "Fixture Auth user remains");
assert(!(await admin.auth.admin.getUserById(other.id)).error, "Other Auth user lost");
const rows = await admin.from("email_accounts").select("user_id");
assert(!rows.error && rows.data?.length === 1 && rows.data[0].user_id === other.id, "Owner cascade failed");
const approvals = await admin.from("task_brief_approvals").select("user_id,reviewer_id");
assert(!approvals.error && approvals.data?.length === 1 && approvals.data[0].user_id === other.id && approvals.data[0].reviewer_id === null, "Cross-owner approval not preserved");

const stale = createClient(endpoint.origin, anon, {
  ...options,
  global: { headers: { Authorization: "Bearer " + first.token } },
});
assert((await stale.rpc("request_account_deletion", { p_confirmation: "HAPUS AKUN" })).error, "Deleted session accepted");
assert.equal((await stale.rpc("account_lifecycle_session_allowed")).data, false);
assert.equal(sql("select count(*) from vault_private.ai_gateway_rate_limits where user_id=:'owner_id'::uuid;", caseParams), "0");
assert(!(await b.storage.from("client-files").download(pathB)).error, "Other file not accessible");
console.log("Real isolated Supabase Auth, request RPC, owner Storage and cascade checks passed.");
