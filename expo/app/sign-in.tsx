import { Image } from "expo-image";
import { Link, Redirect, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { signIn, useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const c = useThemeColors();
  const { session, loading } = useSession();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && session) return <Redirect href="/" />;

  async function submit() {
    if (busy) return;
    const address = email.trim();
    if (!address || !password) {
      setError("Isi email dan kata sandi terlebih dahulu.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(address, password);
      router.replace("/");
    } catch (cause) {
      const status = (cause as { status?: number } | null)?.status;
      setError(
        status === 400
          ? "Email atau kata sandi tidak cocok. Periksa lagi lalu coba masuk."
          : "Tidak bisa masuk saat ini. Periksa koneksi internet lalu coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: space.margin,
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        <Image
          source={require("../assets/app-mark.png")}
          style={{ width: 72, height: 72 }}
          contentFit="contain"
          accessibilityLabel="Logo Ebran Aset Digital"
        />
        <Text variant="title" className="mt-inset text-[28px] leading-[34px]">
          Ebran Aset Digital
        </Text>
        <Text variant="caption" className="mt-inline text-[15px]">
          Masuk untuk membuka arsip akun Anda.
        </Text>

        <View className="mt-group gap-item">
          <View className="gap-inline">
            <Text variant="caption" nativeID="email-label">
              Email
            </Text>
            <Input
              accessibilityLabelledBy="email-label"
              accessibilityLabel="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="nama@contoh.com"
              placeholderTextColor={c.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>
          <View className="gap-inline">
            <Text variant="caption" nativeID="password-label">
              Kata sandi
            </Text>
            <Input
              ref={passwordRef}
              accessibilityLabelledBy="password-label"
              accessibilityLabel="Kata sandi"
              value={password}
              onChangeText={setPassword}
              placeholder="Kata sandi akun Anda"
              placeholderTextColor={c.mutedForeground}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
          {error ? (
            <Text accessibilityRole="alert" className="text-[15px] text-destructive">
              {error}
            </Text>
          ) : null}
          <Button className="mt-stack" onPress={submit} disabled={busy} accessibilityState={{ busy, disabled: busy }}>
            {busy ? "Sedang masuk…" : "Masuk"}
          </Button>
        </View>

        <Text variant="caption" className="mt-group">
          Akun dibuat lewat situs Ebran Aset Digital.
        </Text>
        <Link href="/privacy-policy" className="mt-stack min-h-[44px] py-item font-sans-semibold text-[15px] text-primary">
          Kebijakan Privasi
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
