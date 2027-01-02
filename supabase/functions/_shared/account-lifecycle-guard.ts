type GuardClient = {
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
};

export async function lifecycleSessionAllowed(client: unknown): Promise<boolean> {
  if (Deno.env.get("ACCOUNT_LIFECYCLE_SESSION_GUARD_ENABLED") !== "true") return true;
  try {
    const { data, error } = await (client as GuardClient).rpc("account_lifecycle_session_allowed");
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function lifecycleOwnerActive(admin: unknown, ownerId: string): Promise<boolean> {
  if (Deno.env.get("ACCOUNT_LIFECYCLE_SESSION_GUARD_ENABLED") !== "true") return true;
  try {
    const { data, error } = await (admin as GuardClient).rpc("account_lifecycle_owner_active", { p_owner_id: ownerId });
    return !error && data === true;
  } catch {
    return false;
  }
}
