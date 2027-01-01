import { describe, expect, it, vi } from "vitest";
import { verifiedVaultOwner } from "../lib/vault/verified-owner";

describe("live Vault identity", () => {
  it("accepts only a matching live Auth user", async () => {
    const getUser = vi.fn(async () => ({ id: "owner" }));
    await expect(verifiedVaultOwner("owner", getUser)).resolves.toBe("owner");
    expect(getUser).toHaveBeenCalledOnce();
  });

  it("refuses a missing or mismatched user", async () => {
    await expect(verifiedVaultOwner("owner", async () => null)).resolves.toBeNull();
    await expect(verifiedVaultOwner("owner", async () => ({ id: "other" }))).resolves.toBeNull();
  });

  it("fails closed on an Auth service error", async () => {
    await expect(verifiedVaultOwner("owner", async () => { throw new Error("unavailable"); })).rejects.toThrow("unavailable");
  });
});
