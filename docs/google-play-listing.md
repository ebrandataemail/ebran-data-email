# Google Play — Ebran Aset Digital

Draf daftar untuk rilis Android, locale id-ID. Cocokkan kembali dengan build AAB final sebelum dikirim.

## Metadata

- Nama aplikasi (18/30): Ebran Aset Digital
- Nama pengembang yang digunakan di kebijakan: Ebran Global (pastikan sesuai akun Play Console).
- Package: `app.ebrandataemail.tgbckw`
- Kategori yang diusulkan: Produktivitas.
- Email dukungan/privasi: greygandaw@gmail.com
- Situs: https://ebran-data-email.vercel.app
- URL kebijakan privasi: https://ebran-data-email.vercel.app/privacy-policy.html
- URL permintaan penghapusan akun: https://ebran-data-email.vercel.app/delete-account.html

## Deskripsi singkat (59/80)

Akses arsip akun dan aset digital Anda melalui Vault Ebran.

## Deskripsi lengkap (902/4000)

Ebran Aset Digital membantu Anda membuka arsip akun dan aset digital yang telah Anda kelola melalui situs Ebran.

Dengan aplikasi Android, Anda dapat:
• Masuk menggunakan akun Ebran yang sudah dibuat di situs.
• Melihat daftar akun di Vault dan mencari berdasarkan email, penyedia, label, catatan, atau proyek.
• Membuka detail akun dan informasi proyek terkait.
• Menampilkan kata sandi saat diperlukan. Tampilan kata sandi tersembunyi kembali setelah 20 detik.
• Menyalin informasi yang diperlukan dan keluar dari sesi melalui halaman Akun saya.
• Membaca Kebijakan Privasi dan mengajukan permintaan penghapusan akun.

Aplikasi memerlukan koneksi internet serta akun Ebran yang sudah terdaftar. Pengelolaan dan pembuatan akun dilakukan melalui situs Ebran, bukan dari aplikasi Android. Gunakan aplikasi untuk arsip yang memang berwenang Anda akses.

Kontak dukungan dan privasi: greygandaw@gmail.com.

## Catatan sebelum pengajuan

- Pastikan kedua URL publik dapat dibuka tanpa login dan tidak mengarahkan ke aplikasi atau PDF.
- Periksa formulir Data safety dengan build produksi aktual: data autentikasi dan identitas akun, isi Vault (termasuk informasi autentikasi sensitif, catatan dan metadata), informasi versi/platform/diagnostik jika dikumpulkan, data permintaan dukungan, tujuan, transfer ke penyedia layanan, retensi, dan penghapusan. Jangan menyatakan tanpa pengumpulan data hanya karena Vault milik pengguna.
- Siapkan App access (akun uji dengan Vault sintetis khusus reviewer, bukan akun produksi berisi kredensial nyata), screenshot yang telah disanitasi, ikon, feature graphic, rating konten, deklarasi iklan, target audiens, dan informasi resmi pengembang. Jangan menampilkan kredensial atau data pribadi asli.
- Aplikasi saat ini hanya mendukung masuk; tidak ada alur pendaftaran di dalam aplikasi. Pengguna dapat mengajukan penghapusan dari Akun saya maupun halaman publik. Proses email masih manual dan harus benar-benar dioperasikan.
- Verifikasi masa simpan cadangan/catatan teknis, data situs di luar Vault, praktik penyedia, dan kewajiban hukum yang berlaku dengan pemilik layanan; kebijakan ini bukan pemeriksaan hukum formal.
- Google Play: https://support.google.com/googleplay/android-developer/answer/13327111 dan https://support.google.com/googleplay/android-developer/answer/10144311.
- Metadata: https://support.google.com/googleplay/android-developer/answer/9859152.

## Prosedur internal permintaan penghapusan (manual)

1. Pantau kotak masuk greygandaw@gmail.com; catat permintaan secara terbatas, jangan meminta rahasia, OTP, token, atau kata sandi.
2. Verifikasi kepemilikan melalui mekanisme autentikasi yang aman; alamat pengirim saja tidak cukup. Konfirmasi akun dan cakupan penghapusan, termasuk dampak permanen pada situs dan Android. Jangan menghapus data untuk permintaan yang belum terverifikasi.
3. Inventarisasi seluruh data milik akun (Vault, relasi proyek, profil, data workspace, integrasi, token dan lampiran/storage yang dimiliki pengguna). Audit relasi FK/cascade dan aturan akses sebelum menjalankan penghapusan; periksa sumber eksternal dan cabut otorisasi yang terkait bila diperlukan.
4. Pengelola berwenang memproses penghapusan data tersendiri atau seluruh akun sesuai konfirmasi, tidak hanya menonaktifkan akun. Verifikasi penghapusan identitas Auth dan data terkait; tangani backup/log sesuai masa retensi aktual. Jangan menghapus data pengguna lain atau resource bersama yang bukan milik pemohon.
5. Beritahukan hasil, keterbatasan dan masa simpan tersisa bila ada. Jangan mengklaim penghapusan sudah selesai jika belum terverifikasi.

Tidak ada endpoint destruktif otomatis yang ditambahkan dalam perubahan ini. Prosedur manual perlu divalidasi dengan akun uji sebelum pengajuan.
