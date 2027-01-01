export type GoogleRevocation = "revoked" | "already-invalid" | "network-error" | "unconfirmed";

/** Revoke only the caller-provided Google token. Never log it or response bodies. */
export async function revokeGoogleRefreshToken(
  refreshToken: string,
  fetcher: typeof fetch = fetch,
): Promise<GoogleRevocation> {
  if (!refreshToken.trim()) return "unconfirmed";
  try {
    const response = await fetcher("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 200) return "revoked";
    const responseBody = await response.json().catch(() => ({}));
    if (response.status === 400 && responseBody?.error === "invalid_token") return "already-invalid";
    return "unconfirmed";
  } catch {
    return "network-error";
  }
}
