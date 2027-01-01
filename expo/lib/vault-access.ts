// A lease is valid only while the same account/session screen stays foregrounded.
export type VaultLease = Readonly<{ scope: string; generation: number }>;

export class VaultAccessGate {
  private generation = 0;
  private lease: VaultLease | null = null;

  open(scope: string): VaultLease {
    if (this.lease?.scope === scope) return this.lease;
    this.lease = { scope, generation: ++this.generation };
    return this.lease;
  }

  close(): void {
    this.lease = null;
  }

  isCurrent(lease: VaultLease | null): lease is VaultLease {
    return lease !== null && this.lease === lease;
  }
}

/** A request must still belong to the current focused lease and latest request. */
export function canAcceptVaultResult(
  gate: VaultAccessGate,
  lease: VaultLease | null,
  request: number,
  latest: number,
  foreground: boolean,
): boolean {
  return foreground && request === latest && gate.isCurrent(lease);
}
