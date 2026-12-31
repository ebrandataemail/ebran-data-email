import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { VaultAccount, VaultPassword } from "@/lib/api-schemas/vault";
import { listAccounts, revealPassword } from "@/lib/vault/vault.server";

const vaultAccountHandlers = apiHandlers(
  apiGet({
    name: "getVaultAccount",
    input: z.object({ id: z.uuid() }),
    output: VaultAccount,
    handler: async ({ input, supabase }) => {
      const account = (await listAccounts(supabase)).find((candidate) => candidate.id === input.id);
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
    handler: async ({ input, supabase }) => revealPassword(supabase, input.id),
  }),
);

const getVaultAccount = vaultAccountHandlers.GET;
const revealVaultPassword = vaultAccountHandlers.POST;

async function privateNoStore(
  handler: NonNullable<typeof vaultAccountHandlers.GET>,
  request: Request,
  params?: unknown,
) {
  const response = await handler({ request, params });
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, headers });
}

export const Route = createFileRoute("/api/public/vault/$id")({
  server: {
    handlers: {
      OPTIONS: vaultAccountHandlers.OPTIONS,
      GET: async ({ request, params }) => {
        if (!getVaultAccount) throw new Error("Vault detail handler unavailable");
        return privateNoStore(getVaultAccount, request, params);
      },
      POST: async ({ request, params }) => {
        if (!revealVaultPassword) throw new Error("Vault reveal handler unavailable");
        return privateNoStore(revealVaultPassword, request, params);
      },
    },
  },
});