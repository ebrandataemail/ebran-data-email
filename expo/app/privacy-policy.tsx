import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

// Describes only what this app's code does. The privacy contact and the retention period are added once the
// publisher states them; nothing here is invented.
const sections: { title: string; body: string[] }[] = [
  {
    title: "Tentang aplikasi",
    body: [
      "Ebran Aset Digital adalah arsip pribadi untuk akun email dan aset digital Anda. Aplikasi ini dikembangkan dan diterbitkan oleh Ebran Global.",
    ],
  },
  {
    title: "Data yang kami proses",
    body: [
      "Data masuk: alamat email dan kata sandi akun Ebran Aset Digital Anda, dipakai hanya untuk membuktikan bahwa Anda pemilik arsip.",
      "Isi Vault: alamat email akun yang Anda simpan, kata sandinya, penyedia, status, label penggunaan, catatan, serta nama dan tautan proyek terkait.",
    ],
  },
  {
    title: "Cara data dipakai",
    body: [
      "Isi Vault hanya ditampilkan kepada Anda setelah masuk. Kami tidak memakainya untuk iklan dan tidak menjualnya.",
      "Kata sandi tersimpan dalam bentuk terenkripsi dan baru dikirim ke ponsel ketika Anda menekan Tampilkan kata sandi. Kata sandi yang tampil disembunyikan lagi setelah 20 detik atau saat Anda meninggalkan aplikasi.",
      "Saat Anda menekan Salin, teks ditaruh di papan klip ponsel dan dapat dibaca aplikasi lain sampai Anda menyalin hal lain.",
    ],
  },
  {
    title: "Yang tersimpan di ponsel",
    body: [
      "Aplikasi menyimpan tanda masuk Anda di penyimpanan aman ponsel agar Anda tidak perlu masuk setiap kali. Tanda itu dihapus ketika Anda menekan Keluar. Isi Vault dan kata sandi tidak disimpan di ponsel.",
    ],
  },
  {
    title: "Layanan yang menerima data",
    body: [
      "Supabase menyimpan akun masuk dan isi Vault Anda. Lovable menjalankan server yang menghubungkan aplikasi dengan data tersebut. Aplikasi ponsel ini tidak memuat iklan atau pelacak.",
    ],
  },
];

export default function PrivacyPolicyScreen() {
  const insets = useSafeAreaInsets();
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
      {sections.map((section, index) => (
        <View key={section.title} className={index > 0 ? "mt-group" : undefined}>
          <Text variant="subtitle" accessibilityRole="header" className="text-[17px] leading-[22px]">
            {section.title}
          </Text>
          {section.body.map((paragraph) => (
            <Text key={paragraph} className="mt-stack text-[15px] leading-[22px] text-muted-foreground">
              {paragraph}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
