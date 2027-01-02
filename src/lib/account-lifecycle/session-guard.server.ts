// Deploy with the reviewed database candidate before enabling this independent switch.
type GuardClient = {
  rpc(name: string): PromiseLike<{ data: unknown; error: unknown }>;
};

export async function accountSessionAllowed(client: unknown): Promise<boolean> {
  if (process.env["ACCOUNT_LIFECYCLE_SESSION_GUARD_ENABLED"] !== "true") return true;
  try {
    const { data, error } = await (client as GuardClient).rpc("account_lifecycle_session_allowed");
    return !error && data === true;
  } catch {
    return false;
  }
}
