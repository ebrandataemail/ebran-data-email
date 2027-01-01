import { lifecycleSessionAllowed } from "../_shared/account-lifecycle-guard.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function publishableKey() {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    if (keys.default) return keys.default as string;
  } catch { /* legacy env fallback below */ }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}

function firstMatch(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim().replace(/[;,]+$/, "");
  }
  return null;
}

function normalizeOcrText(text: string) {
  const clean = text
    .replace(/\r/g, "\n")
    .replace(/[\t\u00a0]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n[ ]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const lines = clean.split("\n").map((line) => line.trim()).filter(Boolean);
  const emails = [...new Set(clean.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])];
  const websites = [...new Set(clean.match(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[\w./?%&=-]*)?/gi) || [])]
    .filter((value) => !value.includes("@"));
  const phones = [...new Set(clean.match(/(?:\+?\d[\d ()-]{7,}\d)/g) || [])]
    .map((value) => value.replace(/\s+/g, " ").trim())
    .slice(0, 20);
  const labelled = (labels: string) => firstMatch(clean, [
    new RegExp("(?:^|\\n)\\s*(?:" + labels + ")\\s*[:：-]\\s*([^\\n]{2,180})", "i"),
  ]);
  return {
    company_name: labelled("nama perusahaan|company name|nama usaha|business name"),
    legal_name: labelled("nama legal|legal name|nama badan usaha"),
    industry: labelled("industri|industry|bidang usaha|business sector"),
    address: labelled("alamat kantor|alamat|address|office address"),
    city: labelled("kota|city|kabupaten"),
    contact_name: labelled("nama pic|pic|contact person|narahubung"),
    contact_email: emails[0] || null,
    contact_phone: phones[0] || null,
    website: websites[0] || null,
    emails,
    phones,
    websites,
    lines: lines.slice(0, 500),
    text_length: clean.length,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const apiKey = Deno.env.get("OCR_SPACE_API_KEY") || "";
  const pubKey = publishableKey();
  if (!supabaseUrl || !pubKey) return json(503, { error: "Supabase Auth belum dikonfigurasi." });
  if (!token) return json(401, { error: "Sesi login diperlukan." });
  if (!apiKey) return json(503, { error: "OCR_SPACE_API_KEY belum dikonfigurasi di Supabase Edge Function Secrets." });

  const supabase = createClient(supabaseUrl, pubKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user || !(await lifecycleSessionAllowed(supabase))) return json(401, { error: "Sesi login tidak valid atau sudah berakhir." });

  let assetId = "";
  try {
    const payload = await req.json();
    assetId = typeof payload?.assetId === "string" ? payload.assetId : "";
  } catch {
    return json(400, { error: "Body JSON tidak valid." });
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) {
    return json(400, { error: "ID sumber file tidak valid." });
  }

  const { data: asset, error: assetError } = await supabase
    .from("client_brand_assets")
    .select("id,client_id,name,file_path,notes")
    .eq("id", assetId)
    .maybeSingle();
  if (assetError || !asset || !asset.file_path) return json(404, { error: "File sumber tidak ditemukan atau tidak memiliki akses." });

  const mime = String(asset.notes || "").match(/mime_type=([^;]+)/)?.[1] || "application/octet-stream";
  const allowed = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif", "image/tiff", "image/bmp"]);
  if (!allowed.has(mime.toLowerCase())) {
    return json(415, { error: "Format ini belum didukung OCR.space. Gunakan PDF atau gambar PNG/JPG/WebP/GIF/TIFF/BMP." });
  }

  const { data: downloaded, error: downloadError } = await supabase.storage.from("client-files").download(asset.file_path);
  if (downloadError || !downloaded) return json(404, { error: "File tidak dapat diambil dari penyimpanan privat." });
  if (downloaded.size > 20 * 1024 * 1024) return json(413, { error: "Ukuran file melebihi batas upload 20 MB." });

  const { data: extraction, error: insertError } = await supabase
    .from("client_source_extractions")
    .insert({
      user_id: authData.user.id,
      client_id: asset.client_id,
      asset_id: asset.id,
      status: "processing",
      file_name: asset.name,
      mime_type: mime,
      processing_started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (insertError || !extraction) return json(500, { error: "Gagal membuat catatan proses OCR." });

  try {
    const form = new FormData();
    const ext = asset.name.split(".").pop()?.toLowerCase() || "";
    const file = new File([downloaded], asset.name || "client-source", { type: mime });
    form.append("file", file, asset.name || "client-source");
    form.append("language", "auto");
    form.append("isOverlayRequired", "false");
    form.append("OCREngine", "2");
    if (ext === "pdf" || mime === "application/pdf") form.append("filetype", "PDF");

    const upstream = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: { apikey: apiKey, Accept: "application/json" },
      body: form,
      signal: AbortSignal.timeout(110_000),
    });
    if (!upstream.ok) throw new Error("OCR.space mengembalikan HTTP " + upstream.status);
    const result = await upstream.json();
    if (result.IsErroredOnProcessing || !Array.isArray(result.ParsedResults)) {
      const detail = Array.isArray(result.ErrorMessage) ? result.ErrorMessage.join("; ") : String(result.ErrorMessage || "Dokumen tidak dapat diproses.");
      throw new Error(detail.slice(0, 500));
    }
    const extractedText = result.ParsedResults.map((page: { ParsedText?: string }) => page.ParsedText || "").join("\n\n").trim();
    if (!extractedText) throw new Error("OCR selesai tetapi tidak menemukan teks yang dapat dibaca.");
    const normalized = normalizeOcrText(extractedText);
    const quality = {
      status: extractedText.length < 80 ? "low_text" : "review_required",
      text_length: extractedText.length,
      page_count: result.ParsedResults.length,
      missing_fields: Object.entries(normalized)
        .filter(([key, value]) => ["company_name","legal_name","industry","address","city","contact_name","contact_email","contact_phone","website"].includes(key) && !value)
        .map(([key]) => key),
      note: "Hasil OCR adalah ekstraksi awal; verifikasi terhadap dokumen asli sebelum digunakan sebagai fakta profil.",
    };
    const { error: updateError } = await supabase
      .from("client_source_extractions")
      .update({
        status: "completed",
        page_count: result.ParsedResults.length,
        extracted_text: extractedText.slice(0, 200_000),
        normalized_data: normalized,
        quality_report: quality,
        processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", extraction.id);
    if (updateError) throw new Error("OCR selesai tetapi hasil gagal disimpan.");
    return json(200, { success: true, extractionId: extraction.id, status: "completed", pageCount: result.ParsedResults.length, normalizedData: normalized, qualityReport: quality });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OCR gagal diproses.";
    await supabase.from("client_source_extractions").update({
      status: "failed",
      error_message: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    }).eq("id", extraction.id);
    return json(502, { error: message });
  }
});
