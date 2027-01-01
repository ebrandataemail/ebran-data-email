import { expect, test } from "bun:test";
import { VaultAccessGate, canAcceptVaultResult } from "./vault-access";
import { finishLocalLogout } from "./logout-result";

test("a focused foreground lease accepts only its current request", () => {
  const gate = new VaultAccessGate();
  const lease = gate.open("user/account");
  expect(canAcceptVaultResult(gate, lease, 1, 1, true)).toBe(true);
  expect(canAcceptVaultResult(gate, lease, 1, 2, true)).toBe(false);
  expect(canAcceptVaultResult(gate, lease, 1, 1, false)).toBe(false);
});

test("a response arriving after blur or background cannot reopen a secret", () => {
  const gate = new VaultAccessGate();
  const stale = gate.open("user/account");
  gate.close();
  expect(canAcceptVaultResult(gate, stale, 1, 1, true)).toBe(false);
  const fresh = gate.open("user/account");
  expect(canAcceptVaultResult(gate, stale, 1, 1, true)).toBe(false);
  expect(canAcceptVaultResult(gate, fresh, 2, 2, true)).toBe(true);
});

test("switching accounts or login identity invalidates an old lease", () => {
  const gate = new VaultAccessGate();
  const first = gate.open("user/first");
  const second = gate.open("user/second");
  const otherUser = gate.open("other-user/second");
  expect(gate.isCurrent(first)).toBe(false);
  expect(gate.isCurrent(second)).toBe(false);
  expect(gate.isCurrent(otherUser)).toBe(true);
});

test("logout confirms local and remote outcomes separately", async () => {
  expect(await finishLocalLogout(
    async () => ({ error: null }),
    async () => ({ sessionPresent: false, error: null }),
  )).toEqual({ localCleared: true, remoteConfirmed: true });
  expect(await finishLocalLogout(
    async () => ({ error: new Error("network") }),
    async () => ({ sessionPresent: false, error: null }),
  )).toEqual({ localCleared: true, remoteConfirmed: false });
});

test("logout does not claim success if the session remains or cannot be checked", async () => {
  expect(await finishLocalLogout(
    async () => ({ error: new Error("network") }),
    async () => ({ sessionPresent: true, error: null }),
  )).toEqual({ localCleared: false, remoteConfirmed: false });
  expect(await finishLocalLogout(
    async () => ({ error: null }),
    async () => { throw new Error("storage"); },
  )).toEqual({ localCleared: false, remoteConfirmed: true });
});
