import * as Linking from "expo-linking";
import { Redirect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getVaultAccount, revealVaultPassword, type GetVaultAccountOutput, type RevealVaultPasswordOutput } from "@/lib/api.gen";
import { copyText } from "@/lib/clipboard";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { REVEAL_SECONDS, safeHttpUrl, secondsLeft } from "@/lib/vault";
import { useVaultAccess } from "@/lib/use-vault-access";
import type { VaultLease } from "@/lib/vault-access";

type Revealed = RevealVaultPasswordOutput & { expiresAt: number; lease: VaultLease; request: number };

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading: sessionLoading } = useSession();
  const toast = useToast();
  const [accountResult, setAccountResult] = useState<{ lease: VaultLease; data: GetVaultAccountOutput } | null>(null);
  const [failed, setFailed] = useState(false);
  const [secret, setSecret] = useState<Revealed | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [revealing, setRevealing] = useState(false);
  const [revealFailed, setRevealFailed] = useState(false);
  const loadRequest = useRef(0);
  const revealRequest = useRef(0);
  const pendingReveal = useRef(false);

  const conceal = useCallback(() => {
    ++revealRequest.current;
    pendingReveal.current = false;
    setSecret(null);
    setRemaining(0);
    setRevealing(false);
    setRevealFailed(false);
  }, []);

  const clear = useCallback(() => {
    ++loadRequest.current;
    setAccountResult(null);
    setFailed(false);
    conceal();
  }, [conceal]);

  const scope = session && id ? JSON.stringify([session.user.id, id]) : null;
  const { lease, isCurrent, accepts } = useVaultAccess(scope, clear);
  const account = accountResult && accountResult.lease === lease ? accountResult.data : null;
  const revealed = secret && secret.lease === lease && isCurrent(lease)
    && secret.request === revealRequest.current && Date.now() < secret.expiresAt
    ? secret : null;

  const load = useCallback(async () => {
    if (!lease || !isCurrent(lease)) return;
    const request = ++loadRequest.current;
    setFailed(false);
    try {
      const result = await getVaultAccount({ id });
      if (accepts(lease, request, loadRequest.current)) {
        setAccountResult({ lease, data: result });
      }
    } catch {
      if (accepts(lease, request, loadRequest.current)) setFailed(true);
    }
  }, [id, lease, isCurrent, accepts]);

  useEffect(() => {
    if (lease) void load();
  }, [lease, load]);

  // A hard timeout as well as a countdown. The lease listener is installed
  // before any request starts, rather than only after a password arrives.
  useEffect(() => {
    if (!secret) return;
    const update = () => {
      // An already queued callback from an older reveal must not clear a newer one.
      if (secret.request !== revealRequest.current) return;
      if (!isCurrent(secret.lease)) {
        conceal();
        return;
      }
      const left = secondsLeft(secret.expiresAt, Date.now());
      if (left === 0) conceal();
      else setRemaining(left);
    };
    update();
    const timer = setInterval(update, 250);
    const expiry = setTimeout(update, Math.max(0, secret.expiresAt - Date.now()));
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
    };
  }, [secret, isCurrent, conceal]);

  if (!sessionLoading && !session) return <Redirect href="/sign-in" />;

  async function reveal() {
    if (!lease || !isCurrent(lease) || !account || pendingReveal.current) return;
    const request = ++revealRequest.current;
    pendingReveal.current = true;
    setRevealing(true);
    setRevealFailed(false);
    try {
      const result = await revealVaultPassword({ id });
      if (!accepts(lease, request, revealRequest.current)) return;
      tick();
      setRemaining(REVEAL_SECONDS);
      setSecret({ ...result, lease, request, expiresAt: Date.now() + REVEAL_SECONDS * 1000 });
    } catch {
      if (accepts(lease, request, revealRequest.current)) setRevealFailed(true);
    } finally {
      if (accepts(lease, request, revealRequest.current)) {
        pendingReveal.current = false;
        setRevealing(false);
      }
    }
  }

  async function copy(value: string, what: string) {
    if (!lease || !isCurrent(lease)) return;
    const done = await copyText(value);
    if (!isCurrent(lease)) return;
    toast.show({
      message: done ? `${what} disalin` : "Salin belum tersedia di versi aplikasi ini",
      symbol: done ? "doc.on.doc" : "exclamationmark.triangle",
    });
  }

  function copySecret(value: string, what: string) {
    if (!revealed || !isCurrent(revealed.lease) ||
        revealed.request !== revealRequest.current || Date.now() >= revealed.expiresAt) return;
    void copy(value, what);
  }

  if (lease && failed && !account) {
    return (
      <View className="flex-1 items-center justify-center gap-stack bg-background px-margin">
        <Text variant="subtitle" accessibilityRole="header" className="text-center text-[22px] leading-[28px]">
          Akun tidak bisa dimuat
        </Text>
        <Text variant="caption" className="text-center text-[15px]">
          Periksa koneksi internet, lalu coba lagi.
        </Text>
        <Button variant="tinted" className="mt-item" onPress={() => void load()}>
          Coba lagi
        </Button>
      </View>
    );
  }

  const hasAnyPassword = Boolean(account?.hasPassword || account?.hasAltPassword);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: space.group }}
      >
        {!account ? (
          <DetailSkeleton />
        ) : (
          <>
            <Field label="Email" value={account.email} onCopy={() => void copy(account.email, "Email")} />
            <Line />
            <SecretField
              label="Kata sandi"
              stored={account.hasPassword}
              value={revealed?.password ?? null}
              onCopy={(value) => copySecret(value, "Kata sandi")}
            />
            {account.hasAltPassword ? (
              <>
                <Line />
                <SecretField
                  label="Kata sandi cadangan"
                  stored
                  value={revealed?.altPassword ?? null}
                  onCopy={(value) => copySecret(value, "Kata sandi cadangan")}
                />
              </>
            ) : null}
            <Line />
            <Field label="Penyedia" value={account.provider} />
            <Line />
            <Field label="Status Lovable" value={account.lovableStatus} />
            {account.usageTag ? (
              <>
                <Line />
                <Field label="Penggunaan" value={account.usageTag} />
              </>
            ) : null}
            {account.note ? (
              <>
                <Line />
                <Field label="Catatan" value={account.note} />
              </>
            ) : null}

            {account.projects.length > 0 ? (
              <View className="mt-group">
                <Text className="font-sans-semibold text-[15px] text-muted-foreground">Proyek</Text>
                <View className="mt-item">
                  {account.projects.map((project, index) => (
                    <View key={project.id}>
                      {index > 0 ? <Line /> : null}
                      <ProjectRow name={project.name} note={project.note} url={safeHttpUrl(project.url)} />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {account && hasAnyPassword ? (
        <View
          className="bg-background px-margin pt-item"
          style={{ ...readable, paddingBottom: insets.bottom + space.item }}
        >
          {revealFailed ? (
            <Text accessibilityRole="alert" className="mb-stack text-center text-[15px] text-destructive">
              Kata sandi tidak bisa ditampilkan. Coba lagi.
            </Text>
          ) : null}
          {revealed ? (
            <>
              <Text accessibilityLiveRegion="polite" variant="caption" className="mb-stack text-center text-[13px]">
                Tersembunyi lagi dalam {remaining} detik
              </Text>
              <Button variant="tinted" onPress={conceal}>
                Sembunyikan sekarang
              </Button>
            </>
          ) : (
            <Button onPress={reveal} disabled={revealing} accessibilityState={{ busy: revealing, disabled: revealing }}>
              {revealing ? "Membuka…" : "Tampilkan kata sandi"}
            </Button>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Line() {
  return <View className="h-hairline bg-border" />;
}

function CopyButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
    >
      <SymbolView {...symbolProps("doc.on.doc")} size={20} tintColor={c.foreground} />
    </Pressable>
  );
}

function Field({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
  return (
    <View className="min-h-[64px] flex-row items-center gap-item py-item">
      <View className="flex-1">
        <Text variant="caption" className="text-[13px]">
          {label}
        </Text>
        <Text selectable className="mt-inline text-[17px] leading-[22px]">
          {value}
        </Text>
      </View>
      {onCopy ? <CopyButton label={`Salin ${label.toLowerCase()}`} onPress={onCopy} /> : null}
    </View>
  );
}

function SecretField({
  label,
  stored,
  value,
  onCopy,
}: {
  label: string;
  stored: boolean;
  value: string | null;
  onCopy: (value: string) => void;
}) {
  return (
    <View className="min-h-[64px] flex-row items-center gap-item py-item">
      <View className="flex-1">
        <Text variant="caption" className="text-[13px]">
          {label}
        </Text>
        {value ? (
          <View className="mt-inline self-start rounded-control bg-vaultGold/20 px-stack py-inline">
            <Text className="font-mono text-[17px] leading-[24px]">
              {value}
            </Text>
          </View>
        ) : (
          <Text
            className="mt-inline text-[17px] leading-[22px] text-muted-foreground"
            accessibilityLabel={stored ? `${label} tersembunyi` : `${label} belum disimpan`}
          >
            {stored ? "••••••••••" : "Belum disimpan"}
          </Text>
        )}
      </View>
      {value ? <CopyButton label={`Salin ${label.toLowerCase()}`} onPress={() => onCopy(value)} /> : null}
    </View>
  );
}

function ProjectRow({ name, note, url }: { name: string; note: string | null; url: string | null }) {
  const c = useThemeColors();
  const content = (
    <>
      <View className="flex-1">
        <Text className="text-[17px] leading-[22px]">{name}</Text>
        {note ? (
          <Text variant="caption" className="mt-inline text-[13px]">
            {note}
          </Text>
        ) : null}
      </View>
      {url ? <SymbolView {...symbolProps("globe")} size={20} tintColor={c.mutedForeground} /> : null}
    </>
  );
  if (!url) return <View className="min-h-[52px] flex-row items-center gap-item py-item">{content}</View>;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Buka ${name}`}
      onPress={() => void Linking.openURL(url).catch(() => {})}
      className="min-h-[52px] flex-row items-center gap-item py-item active:bg-secondary"
    >
      {content}
    </Pressable>
  );
}

function DetailSkeleton() {
  return (
    <View accessibilityLabel="Memuat akun">
      {[0, 1, 2, 3].map((row) => (
        <View key={row} className="min-h-[64px] justify-center gap-stack py-item">
          <View className="h-[12px] w-1/4 rounded-control bg-muted" />
          <View className="h-[16px] w-3/5 rounded-control bg-muted" />
        </View>
      ))}
    </View>
  );
}
