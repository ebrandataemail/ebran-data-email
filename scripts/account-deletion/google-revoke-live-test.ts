/**
 * One-time real Google revoke smoke test. Requires the dedicated GitHub environment,
 * explicit test-only activation, isolated OAuth client and a separately verified test identity.
 * Never use production account or production OAuth credentials.
 */
import { revokeGoogleRefreshToken } from "../../supabase/functions/_shared/google-revoke";

async function main() {
  const expected = process.env["GMAIL_TEST_USER_EMAIL"]?.trim().toLowerCase();
  const clientId = process.env["GMAIL_TEST_CLIENT_ID"];
  const clientSecret = process.env["GMAIL_TEST_CLIENT_SECRET"];
  const refreshToken = process.env["GMAIL_TEST_REFRESH_TOKEN"];
  if (process.env["GMAIL_TEST_ONLY"] !== "yes" || !expected || !clientId || !clientSecret || !refreshToken)
    throw new Error("Dedicated test environment inputs are missing");
  if (expected === "greygandaw@gmail.com" || !expected.includes("@"))
    throw new Error("Refusing known production privacy contact or invalid identity");

  async function refresh() {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId!, client_secret: clientSecret!, refresh_token: refreshToken!,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, access: data.access_token, error: data.error };
  }

  const before = await refresh();
  if (!before.ok || typeof before.access !== "string") throw new Error("Test refresh failed before revocation");
  const profile = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + before.access },
    signal: AbortSignal.timeout(15_000),
  });
  const identity = await profile.json().catch(() => ({}));
  if (!profile.ok || identity.email_verified !== true || identity.email?.toLowerCase() !== expected)
    throw new Error("Verified Google identity does not match the dedicated test account; no revoke performed");
  // Also confirm this is a Gmail-authorized token. Do not retrieve messages or expose account details.
  const gmailProfile = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: "Bearer " + before.access },
    signal: AbortSignal.timeout(15_000),
  });
  const mailbox = await gmailProfile.json().catch(() => ({}));
  if (!gmailProfile.ok || mailbox.emailAddress?.toLowerCase() !== expected)
    throw new Error("Gmail account mismatch; no revoke performed");
  console.log("Verified isolated Google identity and Gmail authorization.");
  const result = await revokeGoogleRefreshToken(refreshToken);
  if (result !== "revoked" && result !== "already-invalid")
    throw new Error("Google did not confirm revocation; do not claim completion");
  // Revocation propagates asynchronously. Confirm the same refresh token cannot mint access.
  for (let attempt = 0; attempt < 5; attempt++) {
    await Bun.sleep(2000 * (attempt + 1));
    const after = await refresh();
    if (!after.ok && after.status === 400 && after.error === "invalid_grant") {
      console.log("PASS: real Google refresh token revoked and refresh rejected with invalid_grant.");
      return;
    }
    if (!after.ok) throw new Error("Revocation verification was inconclusive");
  }
  throw new Error("Revocation propagation not confirmed in the verification window");
}
main().catch(() => {
  // Do not emit provider error bodies, credentials, identities or access/refresh tokens.
  console.error("Gmail smoke test did not complete; check test authorization and case gate. Do not use a production token.");
  process.exitCode = 1;
});
