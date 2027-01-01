import { Redirect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const c = useThemeColors();
  const { session, loading } = useSession();
  const [leaving, setLeaving] = useState(false);

  if (!loading && !session) return <Redirect href="/sign-in" />;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.margin,
        paddingTop: space.stack,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      <View className="min-h-[64px] justify-center py-item">
        <Text variant="caption" className="text-[13px]">
          Masuk sebagai
        </Text>
        <Text selectable className="mt-inline text-[17px] leading-[22px]">
          {session?.user.email ?? " "}
        </Text>
      </View>
      <View className="h-hairline bg-border" />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/privacy-policy")}
        className="min-h-[52px] flex-row items-center gap-item py-item active:bg-secondary"
      >
        <Text className="flex-1 text-[17px] leading-[22px]">Kebijakan Privasi</Text>
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
      </Pressable>
      <View className="h-hairline bg-border" />
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          void Linking.openURL("https://ebran-data-email.vercel.app/delete-account.html").catch(() => {
            Alert.alert("Tidak dapat membuka halaman", "Hubungi greygandaw@gmail.com untuk mengajukan penghapusan akun.");
          });
        }}
        className="min-h-[52px] flex-row items-center gap-item py-item active:bg-secondary"
      >
        <Text className="flex-1 text-[17px] leading-[22px]">Permintaan penghapusan akun</Text>
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
      </Pressable>
      <View className="h-hairline bg-border" />
      <View className="min-h-[52px] flex-row items-center gap-item py-item">
        <Text className="flex-1 text-[17px] leading-[22px]">Versi aplikasi</Text>
        <Text variant="caption" className="text-[15px]">
          {appVersion()}
        </Text>
      </View>

      <Button
        variant="tinted"
        className="mt-group"
        disabled={leaving}
        accessibilityState={{ busy: leaving, disabled: leaving }}
        onPress={async () => {
          if (leaving) return;
          setLeaving(true);
          try {
            const result = await signOut();
            if (!result.localCleared) {
              Alert.alert("Belum berhasil keluar", "Sesi lokal belum terkonfirmasi terhapus. Periksa koneksi lalu coba lagi.");
              return;
            }
            router.replace("/sign-in");
            if (!result.remoteConfirmed) {
              Alert.alert("Keluar dari perangkat", "Sesi lokal terhapus, tetapi pencabutan sesi di server belum terkonfirmasi.");
            }
          } finally {
            setLeaving(false);
          }
        }}
      >
        {leaving ? "Sedang keluar…" : "Keluar"}
      </Button>
    </ScrollView>
  );
}
