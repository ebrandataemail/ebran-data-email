import * as Linking from "expo-linking";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

// Keep the public website policy in sync with these sections.
const sections: { title: string; body: string[] }[] = [
  {
    title: "Tentang aplikasi",
    body: [
      "Ebran Aset Digital adalah arsip pribadi untuk akun email dan aset digital Anda, dikembangkan dan diterbitkan oleh Ebran Global. Kebijakan ini berlaku untuk aplikasi seluler Ebran Aset Digital serta penggunaan situs pendukungnya untuk akun Ebran, Vault, dan permintaan privasi. Fitur tambahan di situs yang tidak tersedia di aplikasi dapat memproses data lain sesuai fitur yang Anda gunakan.",
    ],
  },
  {
    title: "Data yang kami proses",
    body: [
      "Data masuk: alamat email, kata sandi akun Ebran, identitas akun, dan token sesi untuk autentikasi dan akses ke arsip Anda.",
      "Isi Vault: alamat email akun yang disimpan, kata sandi utama atau alternatif, penyedia, status, label penggunaan, catatan, serta nama, catatan, dan tautan proyek terkait.",
      "Informasi teknis: versi aplikasi, platform, permintaan API, dan informasi koneksi yang diperlukan untuk menjalankan, mengamankan, serta memelihara layanan. Jika Anda menghubungi kami, kami menerima alamat email dan isi permintaan Anda.",
    ],
  },
  {
    title: "Penggunaan dan keamanan data",
    body: [
      "Kami menggunakan data untuk autentikasi, menampilkan dan mencari arsip milik Anda, memenuhi permintaan pengelolaan data, serta menjaga keamanan dan ketersediaan layanan. Aplikasi tidak menggunakan isi Vault untuk periklanan dan tidak menampilkan iklan.",
      "Akses Vault memerlukan autentikasi. Kata sandi Vault dienkripsi di server saat disimpan dan dikirim melalui koneksi HTTPS ketika Anda meminta untuk menampilkannya. Tampilan kata sandi tersembunyi kembali setelah 20 detik atau ketika aplikasi ditinggalkan. Ini bukan jaminan terhadap tangkapan layar, akses perangkat oleh pihak lain, atau salinan yang Anda buat.",
      "Saat menekan Salin, teks ditempatkan pada papan klip perangkat. Sistem operasi atau aplikasi lain yang memiliki akses papan klip dapat membacanya.",
    ],
  },
  {
    title: "Penyimpanan di perangkat",
    body: [
      "Aplikasi menyimpan token sesi melalui penyimpanan aman perangkat untuk mempertahankan sesi masuk. Saat keluar, aplikasi meminta penghapusan sesi tersebut. Aplikasi tidak membuat arsip lokal permanen untuk isi Vault atau kata sandi yang ditampilkan.",
    ],
  },
  {
    title: "Penyedia layanan dan tautan eksternal",
    body: [
      "Supabase menyediakan autentikasi dan penyimpanan data. Backend situs Ebran dijalankan melalui penyedia hosting seperti Lovable dan Vercel untuk memproses permintaan API yang diperlukan oleh aplikasi. Penyedia layanan dapat memproses informasi yang diperlukan untuk pengoperasian, pemeliharaan, dan keamanan layanan.",
      "Jika Anda membuka tautan proyek atau situs eksternal, pengelola situs tujuan memiliki kebijakan privasinya sendiri. Kami tidak menjual isi Vault.",
    ],
  },
  {
    title: "Masa simpan data",
    body: [
      "Data akun Ebran dan isi Vault aktif disimpan sampai dihapus pengguna melalui situs atau melalui permintaan penghapusan. Keluar dari aplikasi atau mencopot pemasangan aplikasi tidak menghapus akun ataupun isi Vault di server.",
      "Salinan cadangan dan catatan teknis dapat mengikuti siklus retensi penyedia layanan. Jika data tertentu harus dipertahankan untuk alasan keamanan atau kewajiban hukum, kami akan menjelaskan alasan dan masa simpan yang berlaku dalam penanganan permintaan.",
    ],
  },
  {
    title: "Hak pengguna dan penghapusan",
    body: [
      "Anda dapat meminta akses, koreksi, atau penghapusan data melalui kontak privasi. Untuk meminta penghapusan akun Ebran beserta data yang terkait, gunakan menu Akun saya > Permintaan penghapusan akun atau halaman penghapusan akun di situs, termasuk jika aplikasi sudah tidak terpasang.",
      "Permintaan ditangani setelah kepemilikan akun diverifikasi. Penghapusan akun Ebran juga memengaruhi penggunaan situs dengan akun yang sama; penghapusan ini tidak menghapus akun email atau akun layanan pihak ketiga yang tercatat di Vault. Jangan kirimkan kata sandi Vault, kata sandi akun, token, atau kode OTP saat menghubungi kami.",
    ],
  },
  {
    title: "Kontak privasi",
    body: [
      "Untuk pertanyaan, koreksi data, atau permintaan penghapusan, hubungi Ebran Global melalui greygandaw@gmail.com.",
    ],
  },
];

const PRIVACY_PAGE = "https://ebran-data-email.vercel.app/privacy-policy.html";
const DELETE_PAGE = "https://ebran-data-email.vercel.app/delete-account.html";

function openPage(url: string) {
  void Linking.openURL(url).catch(() => {
    Alert.alert("Tidak dapat membuka tautan", "Salin alamat dari halaman ini dan buka di browser.");
  });
}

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
      <Text variant="caption" className="mb-group text-[13px]">
        Terakhir diperbarui: 1 Januari 2027
      </Text>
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
      <Pressable
        accessibilityRole="link"
        onPress={() => openPage(PRIVACY_PAGE)}
        className="mt-group min-h-[44px] py-item"
      >
        <Text className="text-primary font-sans-semibold">Baca kebijakan di situs</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        onPress={() => openPage(DELETE_PAGE)}
        className="min-h-[44px] py-item"
      >
        <Text className="text-primary font-sans-semibold">Permintaan penghapusan akun</Text>
      </Pressable>
      <Text selectable variant="caption" className="text-[13px]">{DELETE_PAGE}</Text>
      <Pressable
        accessibilityRole="link"
        onPress={() => openPage("mailto:greygandaw@gmail.com")}
        className="min-h-[44px] py-item"
      >
        <Text className="text-primary font-sans-semibold">greygandaw@gmail.com</Text>
      </Pressable>
    </ScrollView>
  );
}
