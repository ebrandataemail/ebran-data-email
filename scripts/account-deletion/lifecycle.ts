/**
 * Isolated test harness for the operator lifecycle. No production adapter,
 * credentials, storage API, or remotely callable deletion endpoint exists here.
 */
export const TEST_OWNER = "00000000-0000-4000-8000-000000000001";
export const TEST_OTHER_OWNER = "00000000-0000-4000-8000-000000000002";
export const TEST_REQUEST = "50000000-0000-4000-8000-000000000001";

export type Inventory = {
  ownerId: string;
  requestId: string;
  verified: boolean;
  blockers: string[];
  ownedRows: number;
  files: { bucket: string; name: string; ownerId: string }[];
  gmailConnections: { id: string; ownerId: string }[];
};

export type IsolatedPorts = {
  environment: "disposable-fixture";
  inventory(ownerId: string, requestId: string): Promise<Inventory>;
  freezeAccess(ownerId: string): Promise<void>;
  revokeGmail(ownerId: string, connectionId: string): Promise<void>;
  removeStorage(ownerId: string, bucket: string, name: string): Promise<void>;
  deleteAuth(ownerId: string): Promise<void>;
  verifyErased(ownerId: string): Promise<boolean>;
};

function validateInventory(plan: Inventory, ownerId: string, requestId: string) {
  if (plan.ownerId !== ownerId || plan.requestId !== requestId || !plan.verified) {
    throw new Error("Unverified request or owner mismatch");
  }
  if (plan.blockers.length) throw new Error("Unresolved lifecycle blockers");
  if (!Number.isSafeInteger(plan.ownedRows) || plan.ownedRows < 0) {
    throw new Error("Invalid inventory");
  }
  for (const file of plan.files) {
    if (
      file.bucket !== "client-files" ||
      file.ownerId !== ownerId ||
      !file.name.startsWith(ownerId + "/") ||
      file.name.split("/").some((part) => !part || part === "." || part === "..")
    ) {
      throw new Error("Unsafe Storage scope");
    }
  }
  for (const connection of plan.gmailConnections) {
    if (connection.ownerId !== ownerId || !connection.id) {
      throw new Error("Unsafe Gmail scope");
    }
  }
}

function planKey(plan: Inventory) {
  return JSON.stringify({
    ownerId: plan.ownerId,
    requestId: plan.requestId,
    ownedRows: plan.ownedRows,
    files: plan.files.map((f) => [f.bucket, f.name]).sort(),
    gmail: plan.gmailConnections.map((c) => c.id).sort(),
  });
}

export async function processIsolatedDeletion(
  ports: IsolatedPorts,
  input: { ownerId: string; requestId: string; execute?: boolean; approvedPlan?: string },
) {
  const { ownerId, requestId } = input;
  if (
    ports.environment !== "disposable-fixture" ||
    ownerId !== TEST_OWNER ||
    requestId !== TEST_REQUEST
  ) {
    throw new Error("Only the explicitly allowlisted synthetic test account is permitted");
  }
  const plan = await ports.inventory(ownerId, requestId);
  validateInventory(plan, ownerId, requestId);
  const approval = planKey(plan);
  if (!input.execute) return { status: "dry-run" as const, approval };
  if (input.approvedPlan !== approval) throw new Error("Dry-run approval is required");

  // Freeze sign-in/writes first; do not start destructive work if access cannot be frozen.
  await ports.freezeAccess(ownerId);
  const frozenPlan = await ports.inventory(ownerId, requestId);
  validateInventory(frozenPlan, ownerId, requestId);
  if (planKey(frozenPlan) !== approval) throw new Error("Inventory changed after approval");

  // Revocation precedes removal of encrypted credentials. A transient failure must stop the flow.
  for (const connection of frozenPlan.gmailConnections) {
    await ports.revokeGmail(ownerId, connection.id);
  }
  // Remove through a Storage API adapter, never by deleting storage.objects SQL rows.
  for (const file of frozenPlan.files) {
    await ports.removeStorage(ownerId, file.bucket, file.name);
  }
  const remaining = await ports.inventory(ownerId, requestId);
  validateInventory(remaining, ownerId, requestId);
  if (remaining.files.length || remaining.gmailConnections.length) {
    throw new Error("External cleanup incomplete");
  }
  // Supabase Auth hard deletion is last; database rows owned by this user cascade.
  await ports.deleteAuth(ownerId);
  if (!(await ports.verifyErased(ownerId))) throw new Error("Residual data detected");
  return { status: "verified-erased" as const };
}
