# Panduan Build APK & Integrasi HUAWEI WATCH GT 4

Dokumen ini menjelaskan cara memakai **JalanKu** dengan **HUAWEI WATCH GT 4** baik **tanpa DevEco Studio** (cocok untuk PC spek rendah) maupun jalur lanjutan dengan **DevEco Studio + Wear Engine**.

---

## 1. Mode Tanpa DevEco Studio (Rekomendasi PC Spek Rendah)

Workflow GitHub Actions sudah otomatis menyertakan **`@capacitor/local-notifications`**, sehingga APK Android yang dibangun di cloud punya channel notifikasi native prioritas tinggi (`jalanku-nav`) yang muncul di lockscreen dan langsung diteruskan ke **HUAWEI WATCH GT 4** melalui **Huawei Health**.

### Langkah pakai
1. Push repository ke branch `main` / `master`, lalu jalankan workflow **Build Release APK** di tab **Actions** GitHub.
2. Unduh & pasang APK hasil build di HP Android Anda.
3. Buka aplikasi **Huawei Health → Perangkat → HUAWEI WATCH GT 4 → Notifikasi →** aktifkan **JalanKu**.
4. Di dalam aplikasi **JalanKu → menu Jam → Sesuaikan → Getaran**:
   - Aktifkan **Mirroring notifikasi belokan**.
   - Tekan **Tes Notif GT 4** untuk memastikan notifikasi (`→ 150 m · Jl. Sukowati`) muncul dan bergetar di jam.
5. Setiap kali mendekati belokan saat navigasi aktif, notifikasi dengan ikon panah arah (`↑`, `→`, `←`, `↗`, `↖`, `↺`, `⚑`) akan memperbarui satu notifikasi yang sama (tidak menumpuk spam di jam).

> **Catatan jujur:** Mode ini tidak memerlukan PC kencang maupun akun Huawei Developer, tetapi tampilannya di GT 4 berupa **notifikasi belokan teks**, bukan peta/HUD 3D atau navigasi luring mandiri di jam.

---

## 2. Build Release APK Otomatis via GitHub Actions

Repository ini sudah dilengkapi:
- `capacitor.config.json`
- `.github/workflows/build-apk.yml` (sudah termasuk `@capacitor/local-notifications@6`)

### Menandatangani APK agar langsung bisa di-install (Opsional tapi Direkomendasikan)
Tambahkan 4 **Repository Secrets** di GitHub (**Settings → Secrets and variables → Actions**):

| Nama Secret | Keterangan |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Isi file `.jks` / `.keystore` hasil `base64 -w 0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | Password keystore |
| `ANDROID_KEY_ALIAS` | Alias key di dalam keystore |
| `ANDROID_KEY_PASSWORD` | Password key (opsional jika sama dengan keystore password) |

---

## 3. Spesifikasi Minimum Laptop untuk Huawei DevEco Studio

Berdasarkan dokumentasi resmi **Huawei Developer** untuk menjalankan **DevEco Studio** di Windows:

| Komponen | Spesifikasi Minimum Resmi | Catatan Praktis |
| --- | --- | --- |
| **OS** | Windows 10 / Windows 11 (64-bit) | Wajib 64-bit |
| **RAM** | **16 GB** atau lebih | Versi lama / komponen Lite Wearable ringan kadang bisa dibuka di 8 GB, tapi sangat rawan lambat/lag |
| **Penyimpanan** | **100 GB** ruang kosong | Sangat disarankan **SSD** agar build Gradle/SDK tidak macet |
| **Resolusi Layar** | 1280 × 800 atau lebih tinggi | 1920 × 1080 lebih nyaman |
| **CPU** | Multi-core 64-bit | Disarankan Intel Core i5/i7 atau AMD Ryzen 5/7 |

---

## 4. Jalur Lanjutan: Peta/HUD Penuh via Wear Engine & `.hap`

Jika suatu saat Anda memiliki akses ke PC yang memenuhi spesifikasi di atas (mis. pinjam laptop teman sekali untuk build `.hap`):
1. Daftar akun di `developer.huawei.com` dan aktifkan **Wear Engine** di AppGallery Connect (`com.jalanku.navigation` + SHA-256 keystore + `agconnect-services.json`).
2. Tambahkan dependensi native `implementation 'com.huawei.hms:wearengine:5.0.2.301'` pada project Android.
3. Buka folder `/harmonyos-gt4/` di **DevEco Studio**, aktifkan `@system.interconnect`, build & sign file `.hap`, lalu pasang ke **HUAWEI WATCH GT 4** lewat DevEco Assistant.
4. Untuk paket rute/peta luring, tekan ikon **JSON** pada wilayah yang sudah diunduh di **Peta di Jam Tangan** (mis. *Sragen*, *Karanganyar*, *Ngawi*).
