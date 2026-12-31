import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { VaultAccount } from "@/lib/api-schemas/vault";
import { listAccounts } from "@/lib/vault/vault.server";

const vaultHandlers = apiHandlers(
  apiGet({
    name: "listVaultAccounts",
    output: VaultAccount.array().transform((accounts) => ({ accounts })),
    handler: async ({ supabase }) => {
      const accounts = await listAccounts(supabase);
      return accounts.map((account) => ({
        id: account.id,
        email: account.email,
        provider: account.provider,
        hasPassword: account.hasPassword,
        hasAltPassword: account.hasAltPassword,
        lovableStatus: account.lovableStatus,
        usageTag: account.usageTag,
        note: account.note,
        projects: account.projects,
      }));
    },
  }),
);

const listVaultAccounts = vaultHandlers.GET;

export const Route = createFileRoute("/api/public/vault")({
  server: {
    handlers: {
      OPTIONS: vaultHandlers.OPTIONS,
      GET: async ({ request, params }) => {
        if (!listVaultAccounts) throw new Error("Vault list handler unavailable");
        const response = await listVaultAccounts({ request, params });
        const headers = new Headers(response.headers);
        headers.set("Cache-Control", "private, no-store");
        return new Response(response.body, { status: response.status, headers });
      },
    },
  },
});