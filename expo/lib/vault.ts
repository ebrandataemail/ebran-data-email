// Pure Vault rules shared by the phone screens; no react-native imports so `bun test` can run them.

/** A revealed password leaves the screen after this many seconds. */
export const REVEAL_SECONDS = 20;

type Searchable = {
  email: string;
  provider: string;
  usageTag: string | null;
  note: string | null;
  projects: { name: string }[];
};

/** Accounts whose email, provider, tag, note or project names contain the query, ignoring case and outer spaces. */
export function filterAccounts<T extends Searchable>(accounts: readonly T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...accounts];
  return accounts.filter((account) =>
    [account.email, account.provider, account.usageTag ?? "", account.note ?? "", ...account.projects.map((p) => p.name)]
      .join("\n")
      .toLowerCase()
      .includes(needle),
  );
}

/** The link when it is plain http(s) without embedded credentials, otherwise null: nothing else may be opened. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(https?):\/\/([^/?#\s]+)(\S*)$/i.exec(value.trim());
  if (!match) return null;
  if (match[2].includes("@")) return null;
  return value.trim();
}

/** Whole seconds left before a reveal expires, never below zero. */
export function secondsLeft(expiresAt: number, now: number): number {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}
