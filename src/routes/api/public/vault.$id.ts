import { createFileRoute } from "@tanstack/react-router";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { VaultAccount, VaultPassword } from "@/lib/api-schemas/vault";
import { verifiedVaultOwner } from "@/lib/vault/verified-owner";
import { accountSessionAllowed } from "@/lib/account-lifecycle/session-guard.server";
import { listAccounts, revealPassword } from "@/lib/vault/vault.server";

export const Route = createFileRoute("/api/public/vault/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getVaultAccount",
        input: z.object({ id: z.uuid() }),
        output: VaultAccount,
        handler: async ({ input, supabase, userId, getUser }) => {
          setResponseHeader("Cache-Control", "private, no-store");
          const owner = await verifiedVaultOwner(userId, getUser);
          if (!owner || !(await accountSessionAllowed(supabase))) {
            throw apiError(401, "Sign-in required");
          }
          const account = (await listAccounts(supabase, owner)).find((candidate) => candidate.id === input.id);
          if (!account) throw apiError(404, "Vault account not found");
          return {
            id: account.id,
            email: account.email,
            provider: account.provider,
            hasPassword: account.hasPassword,
            hasAltPassword: account.hasAltPassword,
            lovableStatus: account.lovableStatus,
            usageTag: account.usageTag,
            note: account.note,
            projects: account.projects,
          };
        },
      }),
      apiPost({
        name: "revealVaultPassword",
        input: z.object({ id: z.uuid() }),
        output: VaultPassword,
        summary: "Reveal one password only after an explicit user action",
        handler: async ({ input, supabase, userId, getUser }) => {
          setResponseHeader("Cache-Control", "private, no-store");
          const owner = await verifiedVaultOwner(userId, getUser);
          if (!owner || !(await accountSessionAllowed(supabase))) {
            throw apiError(401, "Sign-in required");
          }
          return revealPassword(supabase, input.id, owner);
        },
      }),
    ),
  },
});