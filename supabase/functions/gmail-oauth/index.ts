import { revokeGoogleRefreshToken } from "../_shared/google-revoke.ts";
import {
  lifecycleSessionAllowed,
  lifecycleOwnerActive,
} from "../_shared/account-lifecycle-guard.ts";
/* eslint-disable @typescript-eslint/no-explicit-any -- Gmail API payloads are provider-defined dynamic JSON. */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const appUrl = Deno.env.get("APP_URL") || "";
const appOrigin = appUrl ? new URL(appUrl).origin : "";
const cors = {
  ...(appOrigin ? { "Access-Control-Allow-Origin": appOrigin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
const redirect = (url: string) =>
  new Response(null, { status: 302, headers: { ...cors, Location: url } });
const enc = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const b64url = (bytes: Uint8Array) =>
  b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const unb64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, "0")).join("");
};
type GmailTokenKeyring = {
  activeKeyId: string;
  keys: Record<string, string>;
};

const importEncryptionKey = async (raw: string, label: string) => {
  let bytes: Uint8Array;
  try {
    bytes = unb64(raw);
  } catch {
    throw new Error(label + " harus berupa Base64 yang valid.");
  }
  if (bytes.length !== 32) throw new Error(label + " harus Base64 dari 32 byte.");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
};

const loadKeyring = (): GmailTokenKeyring | null => {
  const raw = Deno.env.get("GMAIL_TOKEN_ENCRYPTION_KEYRING");
  if (!raw) return null;
  let parsed: GmailTokenKeyring;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("GMAIL_TOKEN_ENCRYPTION_KEYRING bukan JSON yang valid.");
  }
  if (
    !parsed ||
    typeof parsed.activeKeyId !== "string" ||
    !/^[A-Za-z0-9_-]{1,32}$/.test(parsed.activeKeyId) ||
    !parsed.keys ||
    typeof parsed.keys !== "object" ||
    Array.isArray(parsed.keys) ||
    !parsed.keys[parsed.activeKeyId]
  ) {
    throw new Error("GMAIL_TOKEN_ENCRYPTION_KEYRING harus berisi activeKeyId dan keys yang valid.");
  }
  for (const [keyId, encodedKey] of Object.entries(parsed.keys)) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(keyId) || typeof encodedKey !== "string") {
      throw new Error(
        "Identitas atau nilai kunci pada GMAIL_TOKEN_ENCRYPTION_KEYRING tidak valid.",
      );
    }
  }
  return parsed;
};

const legacyEncryptionKey = async () => {
  const raw = Deno.env.get("GMAIL_TOKEN_ENCRYPTION_KEY");
  if (!raw) throw new Error("GMAIL_TOKEN_ENCRYPTION_KEY belum disetel.");
  return importEncryptionKey(raw, "GMAIL_TOKEN_ENCRYPTION_KEY");
};

const keyForEncryption = async () => {
  const keyring = loadKeyring();
  if (!keyring) return { key: await legacyEncryptionKey(), keyId: null as string | null };
  return {
    key: await importEncryptionKey(
      keyring.keys[keyring.activeKeyId],
      "Kunci aktif " + keyring.activeKeyId,
    ),
    keyId: keyring.activeKeyId,
  };
};

const keyForDecryption = async (version: string, keyId?: string) => {
  const keyring = loadKeyring();
  if (version === "v1") {
    const legacyValue = keyring?.keys.legacy || Deno.env.get("GMAIL_TOKEN_ENCRYPTION_KEY");
    if (!legacyValue)
      throw new Error("Kunci legacy Gmail tidak tersedia untuk membaca ciphertext v1.");
    return importEncryptionKey(legacyValue, "Kunci legacy Gmail");
  }
  if (version === "v2" && keyId && keyring?.keys[keyId]) {
    return importEncryptionKey(keyring.keys[keyId], "Kunci Gmail " + keyId);
  }
  throw new Error("Versi atau identitas kunci token Gmail tidak didukung atau tidak tersedia.");
};

const encrypt = async (plain: string) => {
  const { key, keyId } = await keyForEncryption();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain));
  const encoded = `${b64(iv)}.${b64(new Uint8Array(cipher))}`;
  return keyId ? `v2.${keyId}.${encoded}` : `v1.${encoded}`;
};

const decrypt = async (value: string) => {
  const parts = value.split(".");
  let version: string;
  let keyId: string | undefined;
  let iv: string;
  let cipher: string;
  if (parts[0] === "v1" && parts.length === 3) {
    [version, iv, cipher] = [parts[0], parts[1], parts[2]];
  } else if (parts[0] === "v2" && parts.length === 4) {
    [version, keyId, iv, cipher] = parts;
  } else {
    throw new Error("Format token tersimpan tidak valid.");
  }
  if (!iv || !cipher) throw new Error("Format token tersimpan tidak valid.");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(iv) },
    await keyForDecryption(version, keyId),
    unb64(cipher),
  );
  return new TextDecoder().decode(plain);
};

const decryptForUse = async (value: string) => {
  const plain = await decrypt(value);
  const keyring = loadKeyring();
  const parts = value.split(".");
  const needsRotation = Boolean(
    keyring && (parts[0] === "v1" || (parts[0] === "v2" && parts[1] !== keyring.activeKeyId)),
  );
  return {
    plain,
    rotatedCiphertext: needsRotation ? await encrypt(plain) : null,
  };
};
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const anonKey = publishableKeys.default || Deno.env.get("SUPABASE_ANON_KEY") || "";
const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const clientId = Deno.env.get("GOOGLE_CLIENT_ID") || "";
const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") || "";
const redirectUri =
  Deno.env.get("GOOGLE_REDIRECT_URI") || `${supabaseUrl}/functions/v1/gmail-oauth`;
const scope =
  "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email openid";
const accountUrl = (status?: string) => {
  const target = new URL("/accounts", appOrigin || supabaseUrl);
  if (status) target.searchParams.set("gmail", status);
  return target.toString();
};
const withGmailStatus = (base: string, status: string) => {
  const target = new URL(base);
  target.searchParams.set("gmail", status);
  return target.toString();
};

async function requireUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !anonKey) throw new Error("Sesi login tidak ditemukan.");
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user || !(await lifecycleSessionAllowed(authClient)))
    throw new Error("Sesi login tidak valid atau sudah berakhir.");
  return data.user;
}
function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return new TextDecoder().decode(
    Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")), (c) =>
      c.charCodeAt(0),
    ),
  );
}
function findText(payload: any): string {
  if (!payload) return "";
  let result = "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    try {
      result += decodeBase64Url(payload.body.data) + "\n";
    } catch {
      /* ignore malformed MIME part */
    }
  } else if (payload.mimeType === "text/html" && payload.body?.data) {
    try {
      const html = decodeBase64Url(payload.body.data);
      const plain = html
        .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&#39;/gi, "'")
        .replace(/&quot;/gi, '"');
      result += plain + "\n";
    } catch {
      /* ignore malformed HTML part */
    }
  }
  for (const part of payload.parts || []) result += findText(part);
  return result.slice(0, 30000);
}
function detectCode(text: string): string | null {
  const labeled = text.match(
    /(?:verification|verify|security|one[- ]time|otp|code|kode|passcode)[^\d]{0,32}(\d{4,8})/i,
  );
  if (labeled) return labeled[1];
  const generic = text.match(/(?:^|\D)(\d{6})(?:\D|$)/);
  return generic?.[1] || null;
}
type RefreshFailureKind = "revoked" | "temporary" | "configuration";

class GmailRefreshError extends Error {
  constructor(
    readonly kind: RefreshFailureKind,
    message: string,
  ) {
    super(message);
    this.name = "GmailRefreshError";
  }
}

function refreshFailureKind(error: unknown): RefreshFailureKind | "encryption" {
  if (error instanceof GmailRefreshError) return error.kind;
  return "encryption";
}

async function refreshAccessToken(refreshToken: string) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  let response: Response;
  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new GmailRefreshError("temporary", "Google OAuth tidak dapat dijangkau atau timeout.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (data?.error === "invalid_grant") {
      throw new GmailRefreshError(
        "revoked",
        "Refresh token Gmail sudah tidak berlaku atau dicabut.",
      );
    }
    if (response.status === 429 || response.status >= 500) {
      throw new GmailRefreshError("temporary", "Google OAuth sedang mengalami gangguan sementara.");
    }
    if (
      data?.error === "invalid_client" ||
      data?.error === "unauthorized_client" ||
      data?.error === "invalid_request" ||
      response.status === 401 ||
      response.status === 403
    ) {
      throw new GmailRefreshError("configuration", "Konfigurasi OAuth Google perlu diperiksa.");
    }
    throw new GmailRefreshError("temporary", "Google OAuth gagal merespons refresh token.");
  }
  if (!data?.access_token) {
    throw new GmailRefreshError("temporary", "Respons refresh Google tidak memuat access token.");
  }
  return data.access_token as string;
}

async function syncGmailAutomationRules(userId: string | null, requestedAccountId = "") {
  const query = admin
    .from("task_automation_rules")
    .select("id,name,user_id,trigger_config,last_checked_at")
    .eq("source_type", "gmail")
    .eq("enabled", true);
  if (userId) query.eq("user_id", userId);
  const { data: rules, error: rulesError } = await query;
  if (rulesError) throw rulesError;
  const matchingRules = (rules || []).filter(
    (rule: any) =>
      !requestedAccountId || rule.trigger_config?.emailAccountId === requestedAccountId,
  );
  const accountKeys = [
    ...new Set(
      matchingRules
        .map(
          (rule: any) =>
            String(rule.user_id) + ":" + String(rule.trigger_config?.emailAccountId || ""),
        )
        .filter((key: string) => !key.endsWith(":")),
    ),
  ];
  let scanned = 0,
    imported = 0,
    ignored = 0,
    duplicates = 0,
    reauthRequired = 0,
    refreshTemporarilyUnavailable = 0,
    refreshConfigurationErrors = 0,
    tokenDecryptionErrors = 0;
  const now = new Date();
  for (const accountKey of accountKeys) {
    const [ownerId, accountId] = accountKey.split(":");
    if (!(await lifecycleOwnerActive(admin, ownerId))) continue;
    const { data: account } = await admin
      .from("email_accounts")
      .select("id,email")
      .eq("id", accountId)
      .eq("user_id", ownerId)
      .maybeSingle();
    if (!account) continue;
    const { data: connection } = await admin
      .from("gmail_mailbox_connections")
      .select("google_email,refresh_token_ciphertext,status")
      .eq("email_account_id", accountId)
      .eq("user_id", ownerId)
      .maybeSingle();
    if (!connection || connection.status !== "connected") continue;
    let accessToken: string;
    try {
      const decryptedToken = await decryptForUse(connection.refresh_token_ciphertext);
      accessToken = await refreshAccessToken(decryptedToken.plain);
      if (decryptedToken.rotatedCiphertext) {
        await admin
          .from("gmail_mailbox_connections")
          .update({
            refresh_token_ciphertext: decryptedToken.rotatedCiphertext,
            updated_at: new Date().toISOString(),
          })
          .eq("email_account_id", accountId)
          .eq("user_id", ownerId);
      }
    } catch (error) {
      const failure = refreshFailureKind(error);
      if (failure === "revoked") {
        await admin
          .from("gmail_mailbox_connections")
          .update({ status: "reauth_required", updated_at: now.toISOString() })
          .eq("email_account_id", accountId)
          .eq("user_id", ownerId);
        reauthRequired++;
      } else if (failure === "temporary") {
        refreshTemporarilyUnavailable++;
      } else if (failure === "configuration") {
        refreshConfigurationErrors++;
      } else {
        tokenDecryptionErrors++;
      }
      continue;
    }
    for (const rule of matchingRules.filter(
      (item: any) => item.user_id === ownerId && item.trigger_config?.emailAccountId === accountId,
    )) {
      const config = rule.trigger_config || {};
      const cursor = rule.last_checked_at
        ? new Date(rule.last_checked_at).getTime()
        : now.getTime() - 10 * 60_000;
      const afterSeconds = Math.max(0, Math.floor((cursor - 60_000) / 1000));
      const listResponse = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=50&labelIds=INBOX&q=after:" +
          afterSeconds,
        {
          headers: { Authorization: "Bearer " + accessToken },
        },
      );
      const list = await listResponse.json();
      if (!listResponse.ok)
        throw new Error("Gagal memeriksa inbox Gmail untuk aturan " + rule.name + ".");
      let ruleImported = 0;
      for (const listed of list.messages || []) {
        scanned++;
        const messageResponse = await fetch(
          "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + listed.id + "?format=full",
          {
            headers: { Authorization: "Bearer " + accessToken },
          },
        );
        const message = await messageResponse.json();
        if (!messageResponse.ok) continue;
        const headers = message.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";
        const from = String(getHeader("From"));
        const subject = String(getHeader("Subject") || "(Tanpa subjek)");
        const bodyText = [message.snippet || "", findText(message.payload)]
          .filter(Boolean)
          .join("\n")
          .slice(0, 24000);
        const haystacks = {
          subject: subject.toLowerCase(),
          sender: from.toLowerCase(),
          body: bodyText.toLowerCase(),
        };
        const positive = [
          ...(Array.isArray(config.subjectIncludes)
            ? config.subjectIncludes.map((v: string) => [
                haystacks.subject,
                String(v).toLowerCase(),
              ])
            : []),
          ...(Array.isArray(config.senderIncludes)
            ? config.senderIncludes.map((v: string) => [haystacks.sender, String(v).toLowerCase()])
            : []),
          ...(Array.isArray(config.bodyIncludes)
            ? config.bodyIncludes.map((v: string) => [haystacks.body, String(v).toLowerCase()])
            : []),
        ].filter((pair: string[]) => pair[1].trim());
        const negative = [
          ...(Array.isArray(config.subjectExcludes)
            ? config.subjectExcludes.map((v: string) => [
                haystacks.subject,
                String(v).toLowerCase(),
              ])
            : []),
          ...(Array.isArray(config.senderExcludes)
            ? config.senderExcludes.map((v: string) => [haystacks.sender, String(v).toLowerCase()])
            : []),
          ...(Array.isArray(config.bodyExcludes)
            ? config.bodyExcludes.map((v: string) => [haystacks.body, String(v).toLowerCase()])
            : []),
        ].filter((pair: string[]) => pair[1].trim());
        const positiveMatch =
          config.matchMode === "all"
            ? positive.length > 0 &&
              positive.every((pair: string[]) => pair[0].includes(pair[1].trim()))
            : positive.some((pair: string[]) => pair[0].includes(pair[1].trim()));
        if (!positiveMatch || negative.some((pair: string[]) => pair[0].includes(pair[1].trim()))) {
          ignored++;
          continue;
        }

        const { data: existingSource } = await admin
          .from("task_intake_sources")
          .select("id")
          .eq("user_id", ownerId)
          .contains("metadata", { gmail_message_id: message.id, email_account_id: accountId })
          .maybeSingle();
        if (existingSource) {
          duplicates++;
          continue;
        }
        const clientId = String(config.clientId || "");
        const projectId = config.projectId ? String(config.projectId) : null;
        if (!clientId) continue;
        const receivedAt = message.internalDate
          ? new Date(Number(message.internalDate)).toISOString()
          : null;
        const { data: source, error: sourceError } = await admin
          .from("task_intake_sources")
          .insert({
            user_id: ownerId,
            client_id: clientId,
            project_id: projectId,
            source_type: "email",
            source_label: "Gmail Otomatis · " + from + " · " + subject,
            source_uri: "https://mail.google.com/mail/u/0/#all/" + message.id,
            extracted_text: [
              "Email masuk (aturan otomatis: " + rule.name + ")",
              "Dari: " + from,
              "Subjek: " + subject,
              "Tanggal: " + (receivedAt || "Tidak diketahui"),
              "",
              bodyText,
            ].join("\n"),
            metadata: {
              integration_source: "gmail",
              gmail_message_id: message.id,
              gmail_thread_id: message.threadId || null,
              email_account_id: accountId,
              automation_rule_id: rule.id,
              automation_rule_name: rule.name,
            },
            status: "received",
          })
          .select("id")
          .single();
        if (sourceError || !source) {
          if (sourceError?.code === "23505") duplicates++;
          continue;
        }
        const { error: runError } = await admin.from("task_generation_runs").insert({
          user_id: ownerId,
          source_id: source.id,
          status: "queued",
          prompt_version: "task-generator-v1",
        });
        if (runError) {
          await admin.from("task_intake_sources").update({ status: "failed" }).eq("id", source.id);
          continue;
        }
        imported++;
        ruleImported++;
      }
      await admin
        .from("task_automation_rules")
        .update({
          last_checked_at: now.toISOString(),
          ...(ruleImported ? { last_triggered_at: now.toISOString() } : {}),
        })
        .eq("id", rule.id)
        .eq("user_id", ownerId);
    }
    await admin
      .from("gmail_mailbox_connections")
      .update({ last_checked_at: now.toISOString(), updated_at: now.toISOString() })
      .eq("email_account_id", accountId)
      .eq("user_id", ownerId);
  }
  return {
    ok: true,
    scanned,
    imported,
    ignored,
    duplicates,
    reauthRequired,
    refreshTemporarilyUnavailable,
    refreshConfigurationErrors,
    tokenDecryptionErrors,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const isCallback =
    req.method === "GET" &&
    (url.searchParams.has("code") ||
      url.searchParams.has("error") ||
      url.searchParams.has("state"));
  try {
    if (isCallback) {
      const state = url.searchParams.get("state") || "";
      if (!state) return redirect(accountUrl("oauth_error"));
      const stateHash = await sha256(state);
      const { data: pending, error: stateError } = await admin
        .from("gmail_oauth_states")
        .select("*")
        .eq("state_hash", stateHash)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (stateError || !pending) return redirect(accountUrl("state_expired"));
      if (!(await lifecycleOwnerActive(admin, pending.user_id)))
        return redirect(accountUrl("oauth_error"));
      let returnTo = accountUrl();
      try {
        const savedReturnTo = new URL(pending.redirect_after);
        if (appOrigin && savedReturnTo.origin === appOrigin) returnTo = savedReturnTo.toString();
      } catch {
        // Ignore malformed or legacy redirect destinations.
      }
      await admin.from("gmail_oauth_states").delete().eq("state_hash", stateHash);
      if (url.searchParams.get("error")) return redirect(withGmailStatus(returnTo, "denied"));
      if (!pending.code_verifier) return redirect(withGmailStatus(returnTo, "state_expired"));
      const code = url.searchParams.get("code");
      if (!code) return redirect(withGmailStatus(returnTo, "oauth_error"));
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: pending.code_verifier,
        }),
      });
      const tokens = await tokenResponse.json();
      if (!tokenResponse.ok || !tokens.access_token)
        return redirect(withGmailStatus(returnTo, "token_error"));
      const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      const profile = await profileResponse.json();
      const { data: account } = await admin
        .from("email_accounts")
        .select("id,email,user_id")
        .eq("id", pending.email_account_id)
        .eq("user_id", pending.user_id)
        .maybeSingle();
      if (
        !account ||
        String(account.email).toLowerCase() !== String(profile.email || "").toLowerCase()
      ) {
        return redirect(withGmailStatus(returnTo, "email_mismatch"));
      }
      let refreshCipher = "";
      if (tokens.refresh_token) refreshCipher = await encrypt(tokens.refresh_token);
      else {
        const { data: previous } = await admin
          .from("gmail_mailbox_connections")
          .select("refresh_token_ciphertext")
          .eq("email_account_id", account.id)
          .eq("user_id", account.user_id)
          .maybeSingle();
        if (!previous?.refresh_token_ciphertext)
          return redirect(withGmailStatus(returnTo, "reauth_required"));
        refreshCipher = previous.refresh_token_ciphertext;
      }
      const { error: saveError } = await admin.from("gmail_mailbox_connections").upsert(
        {
          user_id: account.user_id,
          email_account_id: account.id,
          google_email: profile.email,
          google_subject: profile.sub || null,
          refresh_token_ciphertext: refreshCipher,
          scopes: String(tokens.scope || scope).split(" "),
          status: "connected",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email_account_id" },
      );
      if (saveError) return redirect(withGmailStatus(returnTo, "save_error"));
      return redirect(withGmailStatus(returnTo, "connected"));
    }

    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    if (action === "scheduled-task-auto-sync") {
      const supplied =
        req.headers.get("apikey") ||
        req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ||
        "";
      if (!serviceKey || supplied !== serviceKey)
        return json({ error: "Unauthorized scheduled Gmail sync." }, 401);
      return json(await syncGmailAutomationRules(null));
    }
    const user = await requireUser(req);

    if (action === "connect") {
      if (!appOrigin)
        return json({ error: "APP_URL belum dikonfigurasi ke domain aplikasi produksi." }, 503);
      if (!clientId || !clientSecret)
        return json({ error: "Google OAuth belum dikonfigurasi." }, 503);
      const accountId = String(body.emailAccountId || "");
      const { data: account } = await admin
        .from("email_accounts")
        .select("id,email,user_id,provider")
        .eq("id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!account)
        return json({ error: "Akun email tidak ditemukan atau bukan milik Anda." }, 404);
      const state = b64url(crypto.getRandomValues(new Uint8Array(32)));
      const codeVerifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
      const challengeDigest = await crypto.subtle.digest("SHA-256", enc.encode(codeVerifier));
      const codeChallenge = b64url(new Uint8Array(challengeDigest));
      const redirectAfter = accountUrl();
      const { error } = await admin.from("gmail_oauth_states").insert({
        state_hash: await sha256(state),
        code_verifier: codeVerifier,
        user_id: user.id,
        email_account_id: account.id,
        redirect_after: redirectAfter,
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      });
      if (error) return json({ error: "Tidak dapat memulai koneksi Gmail." }, 500);
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope,
        access_type: "offline",
        prompt: "select_account consent",
        include_granted_scopes: "true",
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        login_hint: account.email,
      }).toString();
      return json({ authorizationUrl: authUrl.toString() });
    }

    if (action === "status") {
      const accountId = String(body.emailAccountId || "");
      const { data: account } = await admin
        .from("email_accounts")
        .select("id")
        .eq("id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!account) return json({ error: "Akun email tidak ditemukan." }, 404);
      const { data: connection } = await admin
        .from("gmail_mailbox_connections")
        .select("google_email,status,last_checked_at")
        .eq("email_account_id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      return json({
        connected: connection?.status === "connected",
        status: connection?.status || "disconnected",
        googleEmail: connection?.google_email || null,
        lastCheckedAt: connection?.last_checked_at || null,
      });
    }

    if (action === "latest") {
      const accountId = String(body.emailAccountId || "");
      const { data: account } = await admin
        .from("email_accounts")
        .select("id,email,user_id")
        .eq("id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!account) return json({ error: "Akun email tidak ditemukan." }, 404);
      const { data: connection } = await admin
        .from("gmail_mailbox_connections")
        .select("google_email,refresh_token_ciphertext,status")
        .eq("email_account_id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!connection || connection.status !== "connected")
        return json({ error: "Gmail belum terhubung." }, 409);
      let accessToken: string;
      try {
        const decryptedToken = await decryptForUse(connection.refresh_token_ciphertext);
        accessToken = await refreshAccessToken(decryptedToken.plain);
        if (decryptedToken.rotatedCiphertext) {
          await admin
            .from("gmail_mailbox_connections")
            .update({
              refresh_token_ciphertext: decryptedToken.rotatedCiphertext,
              updated_at: new Date().toISOString(),
            })
            .eq("email_account_id", accountId)
            .eq("user_id", user.id);
        }
      } catch (error) {
        const failure = refreshFailureKind(error);
        if (failure === "revoked") {
          await admin
            .from("gmail_mailbox_connections")
            .update({ status: "reauth_required", updated_at: new Date().toISOString() })
            .eq("email_account_id", accountId)
            .eq("user_id", user.id);
          return json(
            {
              error:
                "Refresh token Gmail sudah dicabut atau tidak berlaku. Hubungkan ulang akun Gmail ini.",
            },
            409,
          );
        }
        if (failure === "temporary") {
          return json(
            {
              error:
                "Google sedang mengalami gangguan sementara. Koneksi Gmail tetap dipertahankan; coba lagi nanti.",
            },
            503,
          );
        }
        if (failure === "configuration") {
          return json(
            {
              error:
                "Refresh Gmail gagal karena konfigurasi OAuth. Koneksi tetap dipertahankan; administrator perlu memeriksa konfigurasi.",
            },
            502,
          );
        }
        return json(
          {
            error:
              "Token Gmail tersimpan tidak dapat didekripsi. Koneksi dipertahankan; periksa konfigurasi kunci enkripsi.",
          },
          500,
        );
      }
      const listResponse = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=1&labelIds=INBOX",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      const list = await listResponse.json();
      if (!listResponse.ok) throw new Error("Gagal mengambil email terbaru dari Gmail.");
      if (!list.messages?.length)
        return json({ message: null, connectedEmail: connection.google_email });
      const messageResponse = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${list.messages[0].id}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      const message = await messageResponse.json();
      if (!messageResponse.ok) throw new Error("Gagal membaca metadata email terbaru.");
      const headers = message.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";
      const text = [message.snippet || "", findText(message.payload)].join("\n");
      const code = detectCode(text);
      await admin
        .from("gmail_mailbox_connections")
        .update({ last_checked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("email_account_id", accountId)
        .eq("user_id", user.id);
      return json({
        connectedEmail: connection.google_email,
        message: {
          id: message.id,
          from: getHeader("From"),
          subject: getHeader("Subject"),
          receivedAt: message.internalDate
            ? new Date(Number(message.internalDate)).toISOString()
            : null,
          verificationCode: code,
          codeDetected: Boolean(code),
        },
      });
    }

    if (action === "task-intake") {
      const accountId = String(body.emailAccountId || "");
      const clientId = String(body.clientId || "");
      const projectId = body.projectId ? String(body.projectId) : null;
      const { data: account } = await admin
        .from("email_accounts")
        .select("id,email,user_id")
        .eq("id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!account) return json({ error: "Akun email tidak ditemukan." }, 404);
      const { data: client } = await admin
        .from("clients")
        .select("id")
        .eq("id", clientId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!client) return json({ error: "Client tidak ditemukan atau akses ditolak." }, 404);
      if (projectId) {
        const { data: project } = await admin
          .from("projects")
          .select("id")
          .eq("id", projectId)
          .eq("client_id", clientId)
          .eq("user_id", user.id)
          .maybeSingle();
        if (!project) return json({ error: "Project tidak termasuk client yang dipilih." }, 400);
      }
      const { data: connection } = await admin
        .from("gmail_mailbox_connections")
        .select("google_email,refresh_token_ciphertext,status")
        .eq("email_account_id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!connection || connection.status !== "connected")
        return json({ error: "Gmail belum terhubung. Hubungkan akun terlebih dahulu." }, 409);
      let accessToken: string;
      try {
        const decryptedToken = await decryptForUse(connection.refresh_token_ciphertext);
        accessToken = await refreshAccessToken(decryptedToken.plain);
        if (decryptedToken.rotatedCiphertext) {
          await admin
            .from("gmail_mailbox_connections")
            .update({
              refresh_token_ciphertext: decryptedToken.rotatedCiphertext,
              updated_at: new Date().toISOString(),
            })
            .eq("email_account_id", accountId)
            .eq("user_id", user.id);
        }
      } catch (error) {
        const failure = refreshFailureKind(error);
        if (failure === "revoked") {
          await admin
            .from("gmail_mailbox_connections")
            .update({ status: "reauth_required", updated_at: new Date().toISOString() })
            .eq("email_account_id", accountId)
            .eq("user_id", user.id);
          return json(
            {
              error:
                "Refresh token Gmail sudah dicabut atau tidak berlaku. Hubungkan ulang akun Gmail ini.",
            },
            409,
          );
        }
        if (failure === "temporary") {
          return json(
            {
              error:
                "Google sedang mengalami gangguan sementara. Koneksi Gmail tetap dipertahankan; coba lagi nanti.",
            },
            503,
          );
        }
        if (failure === "configuration") {
          return json(
            {
              error:
                "Refresh Gmail gagal karena konfigurasi OAuth. Koneksi tetap dipertahankan; administrator perlu memeriksa konfigurasi.",
            },
            502,
          );
        }
        return json(
          {
            error:
              "Token Gmail tersimpan tidak dapat didekripsi. Koneksi dipertahankan; periksa konfigurasi kunci enkripsi.",
          },
          500,
        );
      }
      const listResponse = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&labelIds=INBOX&q=newer_than:14d",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      const list = await listResponse.json();
      if (!listResponse.ok) throw new Error("Gagal mengambil daftar email Gmail.");
      let queued = 0;
      let skipped = 0;
      for (const listed of list.messages || []) {
        const messageResponse = await fetch(
          "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + listed.id + "?format=full",
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const message = await messageResponse.json();
        if (!messageResponse.ok) continue;
        const { data: duplicate } = await admin
          .from("task_intake_sources")
          .select("id")
          .eq("user_id", user.id)
          .contains("metadata", { gmail_message_id: message.id })
          .maybeSingle();
        if (duplicate) {
          skipped++;
          continue;
        }
        const headers = message.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";
        const from = getHeader("From");
        const subject = getHeader("Subject") || "(Tanpa subjek)";
        const bodyText = [message.snippet || "", findText(message.payload)]
          .filter(Boolean)
          .join("\n")
          .slice(0, 24000);
        const receivedAt = message.internalDate
          ? new Date(Number(message.internalDate)).toISOString()
          : null;
        const { data: source, error: sourceError } = await admin
          .from("task_intake_sources")
          .insert({
            user_id: user.id,
            client_id: clientId,
            project_id: projectId,
            source_type: "email",
            source_label: "Gmail · " + from + " · " + subject,
            source_uri: "https://mail.google.com/mail/u/0/#all/" + message.id,
            extracted_text: [
              "Email masuk",
              "Dari: " + from,
              "Subjek: " + subject,
              "Tanggal: " + (receivedAt || "Tidak diketahui"),
              "",
              bodyText,
            ].join("\n"),
            metadata: {
              integration_source: "gmail",
              gmail_message_id: message.id,
              gmail_thread_id: message.threadId || null,
              email_account_id: accountId,
            },
            status: "received",
          })
          .select("id")
          .single();
        if (sourceError || !source) continue;
        const { error: runError } = await admin.from("task_generation_runs").insert({
          user_id: user.id,
          source_id: source.id,
          status: "queued",
          prompt_version: "task-generator-v1",
        });
        if (runError) {
          await admin.from("task_intake_sources").update({ status: "failed" }).eq("id", source.id);
          continue;
        }
        queued++;
      }
      await admin
        .from("gmail_mailbox_connections")
        .update({ last_checked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("email_account_id", accountId)
        .eq("user_id", user.id);
      return json({
        connectedEmail: connection.google_email,
        queued,
        skipped,
        message: "Email baru masuk ke Inbox Integrasi Workboard.",
      });
    }

    if (action === "task-auto-sync") {
      return json(await syncGmailAutomationRules(user.id, String(body.emailAccountId || "")));
    }

    if (action === "disconnect") {
      const accountId = String(body.emailAccountId || "");
      const { data: account } = await admin
        .from("email_accounts")
        .select("id")
        .eq("id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!account) return json({ error: "Akun email tidak ditemukan." }, 404);

      const { data: connection, error: connectionError } = await admin
        .from("gmail_mailbox_connections")
        .select("refresh_token_ciphertext")
        .eq("email_account_id", accountId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (connectionError)
        return json({ error: "Tidak dapat membaca koneksi Gmail untuk diputus." }, 500);
      if (!connection) return json({ ok: true, revoked: false });

      let refreshToken: string;
      try {
        refreshToken = await decrypt(connection.refresh_token_ciphertext);
      } catch {
        return json(
          {
            error:
              "Token Gmail tidak dapat dibuka. Koneksi lokal dipertahankan agar pencabutan dapat dicoba kembali.",
          },
          409,
        );
      }

      const revocation = await revokeGoogleRefreshToken(refreshToken);
      if (revocation === "network-error")
        return json(
          {
            error:
              "Google tidak dapat dijangkau. Koneksi lokal dipertahankan; coba Disconnect kembali.",
          },
          502,
        );
      if (revocation === "unconfirmed")
        return json(
          {
            error:
              "Google belum mengonfirmasi pencabutan akses. Koneksi lokal dipertahankan; coba lagi.",
          },
          502,
        );

      const { error: deleteError } = await admin
        .from("gmail_mailbox_connections")
        .delete()
        .eq("email_account_id", accountId)
        .eq("user_id", user.id);
      if (deleteError)
        return json(
          {
            error:
              "Akses Google sudah dicabut, tetapi data koneksi lokal gagal dihapus. Silakan ulangi Disconnect.",
          },
          500,
        );
      return json({ ok: true, revoked: true });
    }
    return json({ error: "Action tidak dikenal." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    return json({ error: message }, 400);
  }
});
