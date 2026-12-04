import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { toAiError } from "@/lib/ai/provider.server";
import type { ClientAiCard, ClientAiField, ClientAiMode, SocialPlatform } from "./client-ai-shared";
import {
  buildClientProfile,
  generateClientCard,
  generateClientField,
  loadClientBrief,
  loadClientSourceFiles,
  importClientBrandSource,
  saveClientProfile,
} from "./client-ai.server";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "text/markdown",
  "text/csv",
];
const MODES: ClientAiMode[] = ["file", "url", "social", "prompt"];
const CARDS: ClientAiCard[] = ["brand", "about", "rules", "notes"];
const PLATFORMS: SocialPlatform[] = ["instagram", "tiktok", "facebook"];

const uuidOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const id = String(value);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("ID client tidak valid.");
  return id;
};

/** Run an AI step and turn provider/network failures into a safe Indonesian message. */
async function safely<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (error) {
    throw new Error(toAiError(error).message);
  }
}

/**
 * AI Profile Builder. With a clientId the result is saved directly to that client;
 * without one (the "Tambah Client" form) it is only returned to fill the form.
 */
export const aiClientProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      clientId?: string | null;
      mode: ClientAiMode;
      text?: string;
      platform?: SocialPlatform;
      file?: { fileName: string; mediaType: string; base64: string } | null;
    }) => {
      const mode = MODES.includes(input?.mode) ? input.mode : "prompt";
      const platform = PLATFORMS.includes(input?.platform as SocialPlatform)
        ? (input.platform as SocialPlatform)
        : "instagram";
      let file: { fileName: string; mediaType: string; base64: string } | null = null;
      if (mode === "file") {
        const mediaType = String(input?.file?.mediaType ?? "");
        const base64 = String(input?.file?.base64 ?? "");
        if (!FILE_TYPES.includes(mediaType))
          throw new Error("Format file belum didukung. Gunakan PDF, JPG, PNG, atau TXT.");
        if (!base64) throw new Error("File kosong.");
        if (base64.length * 0.75 > MAX_FILE_BYTES) throw new Error("File terlalu besar (maks. 8 MB).");
        file = { fileName: String(input?.file?.fileName ?? "dokumen").slice(0, 200), mediaType, base64 };
      }
      return {
        clientId: uuidOrNull(input?.clientId),
        mode,
        platform,
        text: String(input?.text ?? "").slice(0, 3000),
        file,
      };
    },
  )
  .handler(async ({ data, context }) =>
    safely(async () => {
      const brief = data.clientId
        ? await loadClientBrief(context.supabase, context.userId, data.clientId)
        : null;
      if (data.clientId && !brief) throw new Error("Client tidak ditemukan.");
      const saved = data.clientId
        ? await loadClientSourceFiles(context.supabase, context.userId, data.clientId)
        : { files: [], ocrSources: [], warnings: [] };
      const result = await buildClientProfile({ ...data, brief, savedFiles: saved.files, savedOcrSources: saved.ocrSources });
      result.warnings.push(...saved.warnings);
      if (data.clientId) {
        await saveClientProfile(context.supabase, context.userId, data.clientId, result.profile, true);
      }
      return { ...result, saved: Boolean(data.clientId) };
    }),
  );


/** Generate a company-profile draft from the authenticated client's saved data and private source files.
 * The result is returned to the form for review; persistence happens only when the user saves the profile.
 */
export const aiClientProfileDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { clientId: string; mode?: ClientAiMode; text?: string }) => {
    const clientId = uuidOrNull(input?.clientId);
    if (!clientId) throw new Error("ID client tidak valid.");
    const mode: ClientAiMode = "prompt";
    return {
      clientId,
      mode,
      text: String(input?.text ?? "").slice(0, 3000),
    };
  })
  .handler(async ({ data, context }) =>
    safely(async () => {
      const brief = await loadClientBrief(context.supabase, context.userId, data.clientId);
      if (!brief) throw new Error("Client tidak ditemukan.");
      const saved = await loadClientSourceFiles(context.supabase, context.userId, data.clientId);
      const result = await buildClientProfile({
        mode: data.mode,
        text: data.text,
        platform: "instagram",
        file: null,
        brief,
        savedFiles: saved.files,
        savedOcrSources: saved.ocrSources,
      });
      return { ...result, warnings: [...result.warnings, ...saved.warnings] };
    }),
  );

/** One AI button on a profile card: generate that card's fields and save them directly. */
export const aiClientCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { clientId: string; card: ClientAiCard }) => {
    const clientId = uuidOrNull(input?.clientId);
    if (!clientId) throw new Error("ID client tidak valid.");
    if (!CARDS.includes(input?.card)) throw new Error("Kartu tidak dikenal.");
    return { clientId, card: input.card };
  })
  .handler(async ({ data, context }) =>
    safely(async () => {
      const brief = await loadClientBrief(context.supabase, context.userId, data.clientId);
      if (!brief) throw new Error("Client tidak ditemukan.");
      const result = await generateClientCard(data.card, brief);
      await saveClientProfile(context.supabase, context.userId, data.clientId, result.fields, false);
      return { card: data.card, sources: result.sources };
    }),
  );


const CLIENT_FIELDS: ClientAiField[] = [
  "company_overview", "tone_of_voice", "pain_points", "agency_goals",
  "do_rules", "dont_rules", "important_notes", "vault_notes",
  "primary_color", "secondary_color", "tags",
];

/** Import a saved public website/social source and persist its extracted page facts. */
export const aiImportBrandSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { clientId: string; assetId: string }) => {
    const clientId = uuidOrNull(input?.clientId);
    const assetId = uuidOrNull(input?.assetId);
    if (!clientId || !assetId) throw new Error("ID sumber atau client tidak valid.");
    return { clientId, assetId };
  })
  .handler(async ({ data, context }) =>
    safely(() => importClientBrandSource(context.supabase, context.userId, data.clientId, data.assetId)),
  );

/** Generate one Brand Profile field and return it for review before saving. */
export const aiClientField = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { clientId: string; field: ClientAiField }) => {
    const clientId = uuidOrNull(input?.clientId);
    if (!clientId) throw new Error("ID client tidak valid.");
    if (!CLIENT_FIELDS.includes(input?.field)) throw new Error("Kolom profil tidak dikenal.");
    return { clientId, field: input.field };
  })
  .handler(async ({ data, context }) =>
    safely(async () => {
      const brief = await loadClientBrief(context.supabase, context.userId, data.clientId);
      if (!brief) throw new Error("Client tidak ditemukan.");
      return { field: data.field, ...(await generateClientField(data.field, brief)) };
    }),
  );
