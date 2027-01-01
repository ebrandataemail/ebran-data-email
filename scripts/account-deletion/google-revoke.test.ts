import { expect, test } from "bun:test";
import { revokeGoogleRefreshToken } from "../../supabase/functions/_shared/google-revoke";

test("only exact Google success or definitive invalid token confirms revocation", async () => {
  const simulated = (status: number, body = {}) => (async () =>
    new Response(JSON.stringify(body), { status })) as typeof fetch;
  expect(await revokeGoogleRefreshToken("synthetic", simulated(200))).toBe("revoked");
  expect(await revokeGoogleRefreshToken("synthetic", simulated(400, { error: "invalid_token" }))).toBe("already-invalid");
  for (const [status, body] of [[400, { error: "invalid_request" }], [429, {}], [500, {}], [202, {}]] as const) {
    expect(await revokeGoogleRefreshToken("synthetic", simulated(status, body))).toBe("unconfirmed");
  }
});

test("network failure and empty token never indicate successful revocation", async () => {
  const failing = (async () => { throw new Error("network"); }) as typeof fetch;
  expect(await revokeGoogleRefreshToken("synthetic", failing)).toBe("network-error");
  expect(await revokeGoogleRefreshToken("", failing)).toBe("unconfirmed");
});
