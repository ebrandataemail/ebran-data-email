import { createFileRoute } from "@tanstack/react-router";
import { setResponseHeader } from "@tanstack/react-start/server";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { VaultAccountList } from "@/lib/api-schemas/vault";
import { listAccounts } from "@/lib/vault/vault.server";

export const Route = createFileRoute("/api/public/vault")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listVaultAccounts",
        output: VaultAccountList,
        handler: async ({ supabase }) => {
          setResponseHeader("Cache-Control", "private, no-store");
          const accounts = await listAccounts(supabase);
          return {
            accounts: accounts.map((account) => ({
              id: account.id,
              email: account.email,
              provider: account.provider,
              hasPassword: account.hasPassword,
              hasAltPassword: account.hasAltPassword,
              lovableStatus: account.lovableStatus,
              usageTag: account.usageTag,
              note: account.note,
              projects: account.projects,
            })),
          };
        },
      }),
    ),
  },
});