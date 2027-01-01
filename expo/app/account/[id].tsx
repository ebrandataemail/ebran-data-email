import * as Linking from "expo-linking";
import { Redirect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, View } from "react-native";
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

type Revealed = RevealVaultPasswordOutput & { expiresAt: number };

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading: sessionLoading } = useSession();
  const toast = useToast();
  const [account, setAccount] = useState<GetVaultAccountOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [revealing, setRevealing] = useState(false);
  const [revealFailed, setRevealFailed] = useState(false);
  const alive = useRef(true);
  const signedIn = Boolean(session);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await getVaultAccount({ id });
      if (alive.current) setAccount(result);
    } catch {
      if (alive.current) setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    alive.current = true;
    if (signedIn) void load();
    return () => {
      alive.current = false;
    };
  }, [signedIn, load]);

  // A revealed password never outlives 20 seconds, and leaves at once when the app is no longer in front.
  useEffect(() => {
    if (!revealed) return;
    const update = () => {
      const left = secondsLeft(revealed.expiresAt, Date.now());
      setRemaining(left);
      if (left === 0) setRevealed(null);
    };
    update();
    const timer = setInterval(update, 250);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") setRevealed(null);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [revealed]);

  if (!sessionLoading && !session) return <Redirect href="/sign-in" />;

  async function reveal() {
    if (revealing) return;
    setRevealing(true);
    setRevealFailed(false);
    try {
      const result = await revealVaultPassword({ id });
      if (!alive.current) return;
      tick();
      setRevealed({ ...result, expiresAt: Date.now() + REVEAL_SECONDS * 1000 });
    } catch {
      if (alive.current) setRevealFailed(true);
    } finally {
      if (alive.current) setRevealing(false);
    }
  }

  async function copy(value: string, what: string) {
    const done = await copyText(value);
    toast.show({
      message: done ? `${what} disalin` : "Salin belum tersedia di versi aplikasi ini",
      symbol: done ? "doc.on.doc" : "exclamationmark.triangle",
    });
  }

  if (failed && !account) {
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
              onCopy={(value) => void copy(value, "Kata sandi")}
            />
            {account.hasAltPassword ? (
              <>
                <Line />
                <SecretField
                  label="Kata sandi cadangan"
                  stored
                  value={revealed?.altPassword ?? null}
                  onCopy={(value) => void copy(value, "Kata sandi cadangan")}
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
              <Button variant="tinted" onPress={() => setRevealed(null)}>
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
            <Text selectable className="font-mono text-[17px] leading-[24px]">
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
