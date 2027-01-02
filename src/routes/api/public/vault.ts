import { createFileRoute } from "@tanstack/react-router";
import { setResponseHeader } from "@tanstack/react-start/server";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { VaultAccountList } from "@/lib/api-schemas/vault";
import { verifiedVaultOwner } from "@/lib/vault/verified-owner";
import { accountSessionAllowed } from "@/lib/account-lifecycle/session-guard.server";
import { listAccounts } from "@/lib/vault/vault.server";

export const Route = createFileRoute("/api/public/vault")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listVaultAccounts",
        output: VaultAccountList,
        handler: async ({ supabase, userId, getUser }) => {
          setResponseHeader("Cache-Control", "private, no-store");
          const owner = await verifiedVaultOwner(userId, getUser);
          if (!owner || !(await accountSessionAllowed(supabase))) {
            throw apiError(401, "Sign-in required");
          }
          const accounts = await listAccounts(supabase, owner);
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