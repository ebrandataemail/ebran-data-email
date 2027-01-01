import { describe, expect, test } from "bun:test";
import {
  processIsolatedDeletion,
  TEST_OWNER,
  TEST_OTHER_OWNER,
  TEST_REQUEST,
  type Inventory,
  type IsolatedPorts,
} from "./lifecycle";

const target = { ownerId: TEST_OWNER, requestId: TEST_REQUEST };

function fixture() {
  let plan: Inventory = {
    ...target,
    verified: true,
    blockers: [],
    ownedRows: 4,
    files: [{ bucket: "client-files", name: TEST_OWNER + "/sample.pdf", ownerId: TEST_OWNER }],
    gmailConnections: [{ id: "mock-gmail", ownerId: TEST_OWNER }],
  };
  const events: string[] = [];
  const accounts = new Set([TEST_OWNER, TEST_OTHER_OWNER]);
  const ports: IsolatedPorts = {
    environment: "disposable-fixture",
    inventory: async () => structuredClone(plan),
    freezeAccess: async () => { events.push("freeze"); },
    revokeGmail: async () => {
      events.push("gmail");
      plan.gmailConnections = [];
    },
    removeStorage: async () => {
      events.push("storage");
      plan.files = [];
    },
    deleteAuth: async (id) => {
      events.push("auth");
      accounts.delete(id);
      plan.ownedRows = 0;
    },
    verifyErased: async () => {
      events.push("verify");
      return !accounts.has(TEST_OWNER) && plan.ownedRows === 0;
    },
  };
  const approve = async () => {
    const result = await processIsolatedDeletion(ports, target);
    if (result.status !== "dry-run") throw new Error("Expected dry-run");
    return result.approval;
  };
  return { ports, events, accounts, approve, plan };
}

describe("account deletion isolated lifecycle", () => {
  test("dry-run never mutates data", async () => {
    const f = fixture();
    await f.approve();
    expect(f.events).toEqual([]);
    expect(f.accounts.size).toBe(2);
  });
  test("cannot target a different user or execute without approval", async () => {
    const f = fixture();
    await expect(processIsolatedDeletion(f.ports, { ...target, ownerId: TEST_OTHER_OWNER })).rejects.toThrow();
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true })).rejects.toThrow();
    expect(f.events).toEqual([]);
  });
  test("does not touch the other user's data", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    expect(await processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan }))
      .toEqual({ status: "verified-erased" });
    expect(f.events).toEqual(["freeze", "gmail", "storage", "auth", "verify"]);
    expect(f.accounts.has(TEST_OTHER_OWNER)).toBe(true);
  });
  test("rejects foreign Storage objects", async () => {
    const f = fixture();
    f.plan.files.push({ bucket: "client-files", ownerId: TEST_OTHER_OWNER, name: TEST_OTHER_OWNER + "/other.pdf" });
    await expect(f.approve()).rejects.toThrow("Unsafe Storage scope");
    expect(f.events).toEqual([]);
  });
  test("rejects foreign Gmail connections", async () => {
    const f = fixture();
    f.plan.gmailConnections.push({ id: "other", ownerId: TEST_OTHER_OWNER });
    await expect(f.approve()).rejects.toThrow("Unsafe Gmail scope");
  });
  test("fails closed when access cannot be frozen", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.freezeAccess = async () => { throw new Error("cannot freeze"); };
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("cannot freeze");
    expect(f.events).toEqual([]);
  });
  test("fails closed on transient Gmail revocation error", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.revokeGmail = async () => { throw new Error("temporary provider failure"); };
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("temporary provider failure");
    expect(f.events).toEqual(["freeze"]);
    expect(f.accounts.has(TEST_OWNER)).toBe(true);
  });
  test("fails closed on Storage cleanup error", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.removeStorage = async () => { throw new Error("storage unavailable"); };
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("storage unavailable");
    expect(f.events).toEqual(["freeze", "gmail"]);
    expect(f.accounts.has(TEST_OWNER)).toBe(true);
  });
  test("rejects inventory drift after access freeze", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.freezeAccess = async () => { f.plan.ownedRows += 1; };
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("Inventory changed");
    expect(f.accounts.has(TEST_OWNER)).toBe(true);
  });
  test("rejects incomplete external cleanup", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.revokeGmail = async () => {};
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("External cleanup incomplete");
    expect(f.accounts.has(TEST_OWNER)).toBe(true);
  });
  test("never reports erased if verification fails", async () => {
    const f = fixture();
    const approvedPlan = await f.approve();
    f.ports.verifyErased = async () => false;
    await expect(processIsolatedDeletion(f.ports, { ...target, execute: true, approvedPlan })).rejects.toThrow("Residual data detected");
  });
});
