import { Redirect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listVaultAccounts, type ListVaultAccountsOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { sampleAccounts, useSampleData } from "@/lib/sample-data";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { filterAccounts } from "@/lib/vault";
import { useVaultAccess } from "@/lib/use-vault-access";
import type { VaultLease } from "@/lib/vault-access";

type Account = ListVaultAccountsOutput["accounts"][number];
type Failure = "load" | "preview";

export default function VaultScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const c = useThemeColors();
  const sample = useSampleData();
  const { session, loading: sessionLoading } = useSession();
  const [accountResult, setAccountResult] = useState<{ lease: VaultLease; data: Account[] } | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const request = useRef(0);
  const clear = useCallback(() => {
    ++request.current;
    setAccountResult(null);
    setQuery("");
    setFailure(null);
    setRefreshing(false);
  }, []);
  const { lease, isCurrent, accepts } = useVaultAccess(session?.user.id ?? null, clear);

  const load = useCallback(async () => {
    if (!lease || !isCurrent(lease)) return;
    const id = ++request.current;
    try {
      const result = await listVaultAccounts();
      if (!accepts(lease, id, request.current)) return;
      setAccountResult({ lease, data: result.accounts });
      setFailure(null);
    } catch (cause) {
      if (!accepts(lease, id, request.current)) return;
      setFailure(cause instanceof BackendUnavailableError ? "preview" : "load");
    }
  }, [lease, isCurrent, accepts]);

  useEffect(() => {
    if (lease && !sample) void load();
  }, [lease, load, sample]);

  const accounts = accountResult && accountResult.lease === lease ? accountResult.data : null;
  const visible = useMemo(() => filterAccounts(accounts ?? [], lease ? query : ""), [accounts, lease, query]);

  if (sample) return <SampleVault />;
  if (!sessionLoading && !session) return <Redirect href="/sign-in" />;

  const waiting = !lease || (accounts === null && failure === null);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <HeaderActions actions={[{ label: "Akun saya", icon: "person.circle", onPress: () => router.push("/settings") }]} />
      <FlatList
        className="flex-1 bg-background"
        data={visible}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ ...readable, flexGrow: 1, paddingBottom: insets.bottom + space.group }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.mutedForeground}
            onRefresh={async () => {
              if (!lease || !isCurrent(lease)) return;
              setRefreshing(true);
              try {
                await load();
              } finally {
                if (isCurrent(lease)) setRefreshing(false);
              }
            }}
          />
        }
        ListHeaderComponent={
          <View className="px-margin pb-item pt-stack">
            <Input
              value={lease ? query : ""}
              onChangeText={(value) => { if (lease && isCurrent(lease)) setQuery(value); }}
              placeholder="Cari email, proyek, atau catatan"
              placeholderTextColor={c.mutedForeground}
              accessibilityLabel="Cari di Vault"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>
        }
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.email}, ${item.usageTag ?? item.provider}`}
            onPress={() => {
              if (lease && isCurrent(lease)) router.push({ pathname: "/account/[id]", params: { id: item.id } });
            }}
            className="min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
          >
            <View className="flex-1">
              <Text className="font-sans-semibold text-[17px] leading-[22px]" numberOfLines={1}>
                {item.email}
              </Text>
              <Text variant="caption" className="mt-inline text-[13px]" numberOfLines={1}>
                {item.usageTag ?? item.provider}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          waiting ? (
            <ListSkeleton />
          ) : failure && accounts === null ? (
            <Notice
              title={failure === "preview" ? "Vault belum tersedia di pratinjau ini" : "Daftar akun tidak bisa dimuat"}
              body={
                failure === "preview"
                  ? "Buka aplikasi dari proyek utama untuk melihat akun Anda."
                  : "Periksa koneksi internet, lalu coba lagi."
              }
              action={failure === "load" ? { label: "Coba lagi", onPress: () => void load() } : undefined}
            />
          ) : query.trim() ? (
            <Notice
              title="Tidak ada akun yang cocok"
              body="Coba kata lain, atau hapus pencarian."
              action={{ label: "Hapus pencarian", onPress: () => setQuery("") }}
            />
          ) : (
            <Notice
              title="Belum ada akun tersimpan"
              body="Akun yang Anda tambahkan atau impor di situs akan muncul di sini."
              action={{ label: "Muat ulang", onPress: () => void load() }}
            />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

// Store-screenshot stand-in: made-up accounts, no session and no backend read.
function SampleVault() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  return (
    <FlatList
      className="flex-1 bg-background"
      data={sampleAccounts}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ ...readable, flexGrow: 1, paddingBottom: insets.bottom + space.group }}
      ListHeaderComponent={
        <View className="px-margin pb-item pt-stack">
          <Input
            editable={false}
            placeholder="Cari email, proyek, atau catatan"
            placeholderTextColor={c.mutedForeground}
            accessibilityLabel="Cari di Vault"
          />
        </View>
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <View className="min-h-[64px] flex-row items-center gap-item px-margin py-item">
          <View className="flex-1">
            <Text className="font-sans-semibold text-[17px] leading-[22px]" numberOfLines={1}>
              {item.email}
            </Text>
            <Text variant="caption" className="mt-inline text-[13px]" numberOfLines={1}>
              {item.usageTag ?? item.provider}
            </Text>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
        </View>
      )}
    />
  );
}

function Separator() {
  return <View className="ml-margin h-hairline bg-border" />;
}

function ListSkeleton() {
  return (
    <View accessibilityLabel="Memuat daftar akun" className="px-margin">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <View key={row} className="min-h-[64px] justify-center gap-stack py-item">
          <View className="h-[16px] w-3/5 rounded-control bg-muted" />
          <View className="h-[12px] w-1/4 rounded-control bg-muted" />
        </View>
      ))}
    </View>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="flex-1 items-center justify-center gap-stack px-margin py-pause">
      <Text variant="subtitle" accessibilityRole="header" className="text-center text-[22px] leading-[28px]">
        {title}
      </Text>
      <Text variant="caption" className="text-center text-[15px]">
        {body}
      </Text>
      {action ? (
        <Button variant="tinted" className="mt-item" onPress={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </View>
  );
}
