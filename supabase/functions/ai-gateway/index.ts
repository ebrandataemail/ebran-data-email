import { lifecycleSessionAllowed } from "../_shared/account-lifecycle-guard.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const MAX_BODY_BYTES = 1_500_000;
const RATE_LIMIT = 20;
const ALLOWED_MODELS = new Set(["gpt-4.1"]);

function json(status: number, error: string, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function getPublishableKey() {
  const map = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
  return map.default || Deno.env.get("SUPABASE_ANON_KEY") || "";
}

async function readJsonWithLimit(req: Request): Promise<Record<string, unknown>> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength < 0) {
      throw new Error("INVALID_CONTENT_LENGTH");
    }
    if (contentLength > MAX_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
  }

  if (!req.body) throw new Error("EMPTY_BODY");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel("Request body exceeds limit").catch(() => {});
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("INVALID_JSON_OBJECT");
  }
  return parsed as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, "Method not allowed");

  const authorization = req.headers.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  const openAiKey = Deno.env.get("OPENAI_API_KEY") || Deno.env.get("AI_API_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !publishableKey) return json(503, "Supabase Auth belum dikonfigurasi pada AI gateway.");
  if (!token) return json(401, "Sesi login diperlukan.");
  if (!openAiKey) return json(503, "OPENAI_API_KEY atau AI_API_KEY belum tersedia pada Supabase Edge Functions Secrets.");
  if (!serviceRoleKey) return json(503, "Rate limit service belum dikonfigurasi.");

  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user || !(await lifecycleSessionAllowed(authClient))) return json(401, "Sesi login tidak valid atau sudah berakhir.");

  // The user identity is taken only from the verified Supabase session.
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: limitRows, error: limitError } = await adminClient.rpc(
    "consume_ai_gateway_rate_limit",
    { p_user_id: authData.user.id, p_limit: RATE_LIMIT },
  );

  if (limitError || !Array.isArray(limitRows) || !limitRows[0]) {
    console.error("[ai-gateway] rate limit check failed", limitError?.message || "empty result");
    return json(503, "Pemeriksaan batas penggunaan AI sementara tidak tersedia.");
  }

  const limit = limitRows[0] as { allowed: boolean; remaining: number; reset_at: string };
  const resetAt = new Date(limit.reset_at);
  const retryAfter = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT),
    "X-RateLimit-Remaining": String(Math.max(0, limit.remaining)),
    "X-RateLimit-Reset": String(Math.ceil(resetAt.getTime() / 1000)),
  };
  if (!limit.allowed) {
    return json(429, "Batas penggunaan AI tercapai. Coba lagi setelah jendela 60 detik berakhir.", {
      ...rateHeaders,
      "Retry-After": String(retryAfter),
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await readJsonWithLimit(req);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "BODY_TOO_LARGE") return json(413, "Permintaan AI terlalu besar. Maksimum 1,5 MB.");
    if (reason === "INVALID_CONTENT_LENGTH") return json(400, "Content-Length tidak valid.");
    if (reason === "INVALID_JSON_OBJECT") return json(400, "JSON object required.");
    return json(400, "JSON tidak valid atau body kosong.");
  }

  const configuredModel = Deno.env.get("AI_MODEL")?.trim() || "gpt-4.1";
  const model = String(payload.model || configuredModel);
  if (!ALLOWED_MODELS.has(configuredModel) || !ALLOWED_MODELS.has(model)) {
    return json(400, "Model AI tidak diizinkan oleh konfigurasi gateway.");
  }
  if (!Array.isArray(payload.messages) || payload.messages.length === 0 || payload.messages.length > 100) {
    return json(400, "Format percakapan AI tidak valid.");
  }

  const upstreamPayload = { ...payload, model, stream: true };
  const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${openAiKey}`,
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
    },
    body: JSON.stringify(upstreamPayload),
    signal: req.signal,
  }).catch((error) => {
    console.error("[ai-gateway] upstream connection failed", error);
    return null;
  });

  if (!upstream) return json(502, "Tidak dapat terhubung ke provider AI.");
  if (!upstream.ok) {
    const status = upstream.status;
    const detail = await upstream.text().catch(() => "");
    console.error("[ai-gateway] OpenAI rejected request", { status, detail: detail.slice(0, 1200) });
    const mapped = status === 401 ? 401 : status === 402 ? 402 : status === 403 ? 403 :
      status === 404 ? 503 : status === 429 ? 429 : status >= 500 ? 502 : 400;
    const message = status === 401 ? "Kredensial OpenAI tidak valid." :
      status === 402 ? "Kredit atau billing OpenAI tidak mencukupi." :
      status === 403 ? "OpenAI menolak akses untuk project atau model ini." :
      status === 404 ? "Model OpenAI yang dikonfigurasi tidak tersedia." :
      status === 429 ? "Batas penggunaan OpenAI tercapai. Coba lagi sebentar." :
      "OpenAI gagal memproses permintaan.";
    return json(mapped, message);
  }

  const headers = new Headers(corsHeaders);
  headers.set("Content-Type", upstream.headers.get("Content-Type") || "text/event-stream; charset=utf-8");
  headers.set("Cache-Control", "no-cache, no-transform");
  headers.set("Connection", "keep-alive");
  headers.set("X-RateLimit-Limit", String(RATE_LIMIT));
  headers.set("X-RateLimit-Remaining", String(Math.max(0, limit.remaining)));
  headers.set("X-RateLimit-Reset", String(Math.ceil(resetAt.getTime() / 1000)));
  return new Response(upstream.body, { status: 200, headers });
});
