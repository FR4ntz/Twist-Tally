# Laporan Blackbox Testing — Twist & Tally

Dokumentasi pengujian blackbox terhadap aplikasi web **Twist & Tally** (`Next.js 16.4.5`, build produksi lokal via `node node_modules/next/dist/bin/next start -p 3099`). Pengujian dilakukan tanpa melihat implementasi internal saat eksekusi browser (*blackbox*), memverifikasi alur antarmuka, validasi form login/registrasi, proteksi rute (*route guard*), layar kiosk, responsivitas, aksesibilitas keyboard, serta aturan logika perhitungan poin dan parsing QR.

> **Ringkasan Hasil:**
> - **Uji Browser Public & Guard (Playwright + Edge Headless):** **14 / 14 PASS (0 FAIL)**
> - **Uji Alur User Terautentikasi End-to-End (`UF-01` – `UF-08`):** **8 / 8 PASS (0 FAIL)**
> - **Uji Logika Bisnis (`lib/points.ts` & `lib/format.ts` via Node v24.13.1):** **9 / 9 PASS (0 FAIL)**
> - **Build & Lint:** `npm run lint` & `npm run build` lulus dengan exit code `0`

---

## 1. Ringkasan Skenario Uji Browser (`BB-01` – `BB-13`)

| ID | Modul | Skenario Uji | Hasil Aktual | Status |
|---|---|---|---|---|
| **BB-01** | Landing | Buka `/` pada viewport desktop `1280x800` | HTTP `200`, hero & navigasi utama tampil utuh | **PASS** |
| **BB-02** | Credit Tim | Klik navigasi `Tim` (`#credit`), cek 6 nama, 6 prodi, dan foto | Seluruh 6 nama & 6 prodi tampil, `broken_imgs=[]` | **PASS** |
| **BB-03** | Simulasi | Cek tombol `Kosongkan` awal, tambah 2 botol (video `MascotDance` + jeda), isi penuh 12 botol, lalu reset | `init_disabled=True`, `video=True`, `pause_toggle=True`, `full=True`, `reset=True` | **PASS** |
| **BB-04** | Responsivitas | Uji viewport `375x812` (Mobile), `768x1024` (Tablet), `1280x800` (Desktop) | `overflow: mobile=False, tablet=False, desktop=False` | **PASS** |
| **BB-05** | Route Guard | Akses 8 rute terproteksi (`/dashboard`, `/scan`, `/tukar`, `/riwayat`, `/profil`, `/hubung`, `/admin`, `/beranda`) tanpa login | Seluruhnya otomatis redirect ke `/masuk?next=...` | **PASS** |
| **BB-06** | Login | Submit form `Masuk` dalam keadaan kosong | Pesan validasi email & kata sandi tampil di client | **PASS** |
| **BB-07** | Login | Submit email invalid (`bukan-email`) & sandi `< 6` karakter (`123`) | Validasi format email & batas 6 karakter menolak submit | **PASS** |
| **BB-08** | Registrasi | Buka tab `Buat akun`, isi Nama `A`, Email `salah`, Sandi `12345` | Field `Nama` muncul & ketiga validasi field tampil bersamaan | **PASS** |
| **BB-09** | Login (Firebase) | Login dengan email non-existent (`blackbox.nonexistent@example.com`) + `PasswordSalah123` | Firebase Auth menolak & UI menampilkan pesan error ramah | **PASS** |
| **BB-10** | Kiosk `/bin` | Akses `/bin?id=INVALID-999` | Menampilkan `ErrorState` `"ID tidak valid"` | **PASS** |
| **BB-11** | Kiosk `/bin` | Akses `/bin` tanpa parameter `?id=` | Halaman picker tempat sampah termuat normal (`SB-8GNL` tampil) | **PASS** |
| **BB-11b** | Kiosk Live | Klik unit dari `/bin` menuju `/bin?id=SB-8GNL` | QR statis, `mascot-ready`, status siap, & meter `7%` tampil | **PASS** |
| **BB-12** | Aksesibilitas | Fokus tombol tier di `#simulasi` lalu tekan `Enter` | 1 botol ditambahkan via keyboard (`1 botol di dalam`) | **PASS** |
| **BB-13** | Runtime | Pantau seluruh `pageerror` & `console.error` sepanjang sesi | `page_errors=0`, `unexpected_console=0` (1 HTTP 400 expected pada BB-09) | **PASS** |

---

## 2. Dokumentasi & Screenshot Per Hasil Pengujian

### BB-01 — Halaman Utama (`/`)
- **Skenario:** Membuka URL `/` di viewport `1280x800`.
- **Ekspektasi:** Halaman utama merespons HTTP `200` dengan hero, tombol aksi, dan navigasi lengkap.
- **Hasil:** **PASS** — HTTP `200`, seluruh elemen hero termuat normal.

![BB-01 Halaman Utama Landing Page](./screenshots/bb01-landing-hero.png)

---

### BB-02 — Navigasi `Tim` & Fitur Credit 6 Prodi (`#credit`)
- **Skenario:** Klik tautan `Tim` pada navbar dan gulir seluruh kartu di `#credit`.
- **Ekspektasi:** Menampilkan keenam nama & prodi (`Informatika`, `Sistem Informasi`, `Desain Produk`, `Desain Komunikasi Visual`, `Teknik Sipil`, `Arsitektur`), foto Julius & Farant termuat (`naturalWidth > 0`), serta 4 frame placeholder rapi.
- **Hasil:** **PASS** — `Missing=[]`, `broken_imgs=[]`.

![BB-02 Credit Tim 6 Anggota 6 Prodi](./screenshots/bb02-credit-tim.png)

---

### BB-03 — Simulasi Setor Botol, Animasi Maskot (`MascotDance`), & Kapasitas Penuh
- **Skenario:**
  1. Verifikasi kondisi awal (`0` botol, tombol `Kosongkan` nonaktif, maskot pose `ready`).
  2. Tambahkan botol Kecil (`5` poin) dan Besar (`20` poin) sehingga total `25` poin, lalu uji tombol jeda animasi video (`Jeda animasi maskot` -> `Putar animasi maskot`).
  3. Tambahkan 10 botol lagi hingga mencapai batas kapasitas `12` botol, lalu klik `Kosongkan`.
- **Ekspektasi:** Video animasi maskot (`MascotDance`) muncul saat `total > 0`, kontrol jeda mengubah `aria-pressed="true"`, batas `12` botol menonaktifkan tombol tambah dengan pesan `"Tempat sampah penuh"`, dan tombol `Kosongkan` mereset kembali ke `0`.
- **Hasil:** **PASS** — Seluruh transisi status berfungsi sesuai ekspektasi.

![BB-03a Simulasi Keadaan Awal Kosong](./screenshots/bb03-simulasi-awal.png)
![BB-03b Simulasi 2 Botol dengan Video Maskot Menari dan Tombol Jeda](./screenshots/bb04-simulasi-mascot-dance.png)
![BB-03c Simulasi Penuh 12 Botol](./screenshots/bb05-simulasi-penuh.png)

---

### BB-04 — Uji Responsivitas Mobile (`375px`) & Tablet (`768px`)
- **Skenario:** Mengubah viewport ke `375x812` dan `768x1024`, menggulir ke `#credit`, lalu mengecek `document.documentElement.scrollWidth > window.innerWidth`.
- **Ekspektasi:** Grid reflow menjadi 1 kolom di ponsel dan 2 kolom di tablet dengan `0` horizontal overflow.
- **Hasil:** **PASS** — `overflow: mobile=False, tablet=False, desktop=False`.

![BB-04a Tampilan Mobile 375px](./screenshots/bb06-mobile-375.png)
![BB-04b Tampilan Tablet 768px](./screenshots/bb07-tablet-768.png)

---

### BB-05 — Proteksi Rute Privat & Panel Admin (Route Guard)
- **Skenario:** Mengakses langsung `/dashboard`, `/scan`, `/tukar`, `/riwayat`, `/profil`, `/hubung?sampah=SB-7K3P`, `/admin`, dan `/beranda` tanpa login.
- **Ekspektasi:** Semua rute privat mengarahkan pengguna ke `/masuk?next=...` dengan query `next` yang sesuai.
- **Hasil:** **PASS** — Seluruh 8 rute dialihkan ke `/masuk?next=...`.

![BB-05 Pengalihan Otomatis ke Halaman Masuk dengan Parameter next](./screenshots/bb08-route-guard-masuk.png)

---

### BB-06 — Validasi Form Login Kosong
- **Skenario:** Membuka `/masuk` tab `Masuk` lalu menekan tombol `Masuk` tanpa mengisi kolom apa pun.
- **Ekspektasi:** Validasi client menolak pengiriman dan menampilkan pesan error untuk `Email` dan `Kata sandi`.
- **Hasil:** **PASS**.

![BB-06 Validasi Form Login Kosong](./screenshots/bb09-login-validasi-kosong.png)

---

### BB-07 — Validasi Format Email & Panjang Kata Sandi
- **Skenario:** Mengisi Email `bukan-email` dan Kata sandi `123` lalu menekan `Masuk`.
- **Ekspektasi:** Pesan `"Isi email yang valid..."` dan `"Kata sandi minimal 6 karakter."` muncul.
- **Hasil:** **PASS**.

![BB-07 Validasi Format Email dan Sandi Pendek](./screenshots/bb10-login-validasi-format.png)

---

### BB-08 — Tab `Buat akun` & Validasi Registrasi 3 Field
- **Skenario:** Berpindah ke tab `Buat akun`, mengisi Nama `A`, Email `salah`, Sandi `12345`, lalu submit.
- **Ekspektasi:** Input `Nama` muncul dan ketiga pesan error validasi ditampilkan bersamaan.
- **Hasil:** **PASS**.

![BB-08 Validasi Registrasi pada Tab Buat Akun](./screenshots/bb11-register-validasi.png)

---

### BB-09 — Penolakan Kredensial Salah oleh Firebase Auth
- **Skenario:** Mengirimkan email `blackbox.nonexistent@example.com` dengan sandi `PasswordSalah123` pada tab `Masuk`.
- **Ekspektasi:** Firebase Auth menolak autentikasi dan UI menampilkan kotak peringatan `role="alert"` berbahasa Indonesia tanpa error halaman.
- **Hasil:** **PASS** — Menampilkan `"Email atau kata sandi tidak cocok. Periksa lagi, lalu coba masuk."`.

![BB-09 Penolakan Login oleh Firebase Auth](./screenshots/bb12-login-ditolak-firebase.png)

---

### BB-10 — Layar Kiosk `/bin?id=INVALID-999`
- **Skenario:** Membuka layar tempat sampah dengan format ID tidak valid.
- **Ekspektasi:** Menampilkan `ErrorState` `"ID tidak valid"` dengan penjelasan format `SB-XXXX`.
- **Hasil:** **PASS**.

![BB-10 Penanganan ID Tempat Sampah Tidak Valid](./screenshots/bb13-bin-invalid-id.png)

---

### BB-11 & BB-11b — Layar Picker (`/bin`) & Kiosk Tempat Sampah Aktif (`/bin?id=SB-8GNL`)
- **Skenario:** Membuka `/bin` untuk memilih tempat sampah, lalu mengklik unit terdaftar menuju `/bin?id=SB-8GNL`.
- **Ekspektasi:** Daftar unit dari Firestore tampil di `/bin`, dan layar kiosk menampilkan QR statis, maskot `ready` (`"Siap menerima botol"`), serta meter kapasitas (`7%`).
- **Hasil:** **PASS**.

![BB-11 Layar Picker Tempat Sampah](./screenshots/bb14-bin-picker.png)
![BB-11b Layar Kiosk Aktif SB-8GNL](./screenshots/bb16-bin-kiosk-live.png)

---

### BB-12 — Aksesibilitas Keyboard (Fokus + `Enter`)
- **Skenario:** Memfokuskan tombol botol pertama di `#simulasi` lalu menekan tombol keyboard `Enter`.
- **Ekspektasi:** Indikator fokus terlihat jelas (`:focus-visible`) dan 1 botol langsung tercatat (`1 botol di dalam`).
- **Hasil:** **PASS**.

![BB-12 Fokus Keyboard dan Aktivasi Tombol Enter](./screenshots/bb15-keyboard-aksesibilitas.png)

---

### BB-13 — Stabilitas Runtime Console
- **Skenario:** Memantau event `pageerror` dan `console.error` selama keseluruhan eksekusi `BB-01` hingga `BB-12`.
- **Ekspektasi:** `0` uncaught exception dan `0` console error tak terduga.
- **Hasil:** **PASS** — `page_errors=0`, `unexpected_console=0` (1 respons HTTP `400` berasal dari uji negatif BB-09 terhadap Firebase Auth).

---

## 3. Pengujian Alur User Terautentikasi & Perbaikan Login (`UF-01` – `UF-08`)

Setelah perbaikan sistem login (`lib/auth-context.tsx`, `components/auth-form.tsx`, `components/app-shell.tsx`, `components/admin-shell.tsx`, `components/profile-view.tsx`, `components/scan-view.tsx`), dilakukan blackbox testing menyeluruh terhadap perjalanan pengguna dari pendaftaran hingga keluar akun:

| ID | Modul | Skenario Uji | Hasil Aktual | Status |
|---|---|---|---|---|
| **UF-01** | Login UX | Toggle lihat/sembunyikan kata sandi & alur `Lupa kata sandi?` | `type` berubah `password -> text -> password`, reset email valid menampilkan konfirmasi kirim | **PASS** |
| **UF-02** | Registrasi & Dashboard | Daftar akun baru lalu verifikasi redirect ke `/dashboard` | Akun & `users/{uid}` terbuat, tampil `Halo, Pengguna Uji Blackbox`, `0` poin, dan bin `SB-8GNL` | **PASS** |
| **UF-03** | Scan Manual & Hubung | Input kode invalid lalu `sb-8gnl` di `/scan` -> auto-connect `SB-8GNL` -> `Putuskan hubungan` | Kode invalid ditolak; `sb-8gnl` terhubung ke sesi aktif lalu putus bersih | **PASS** |
| **UF-04** | Tukar Hadiah | Buka `/tukar`, klik hadiah untuk buka detail modal, tutup pakai `Escape` | 9 hadiah aktif tampil, dialog terbuka dan tertutup dengan `Escape` | **PASS** |
| **UF-05** | Riwayat | Buka `/riwayat` dan uji ketiga tab (`Poin`, `Setoran`, `Voucher`) | Semua tab berpindah lancar tanpa error | **PASS** |
| **UF-06** | Profil, Tema, & Logout | Ubah nama -> `Pengguna Uji Baru`, toggle `Tampilan gelap`, lalu `Keluar dari akun` | Nama tersimpan, `data-theme` berubah `dark` -> `light`, logout mengarah bersih ke `/` | **PASS** |
| **UF-07** | Re-Login & Email Duplikat | Akses `/tukar` -> redirect `/masuk?next=%2Ftukar` -> login -> cek nama -> daftar ulang email sama | Login langsung kembali ke `/tukar`, nama baru tersimpan, error duplikat menampilkan shortcut `Pindah ke tab Masuk` | **PASS** |
| **UF-08** | Runtime | Pantau seluruh `pageerror` & `console.error` selama `UF-01` – `UF-07` | `page_errors=0`, `unexpected_console=0` | **PASS** |

> **Temuan Bug & Perbaikan Selama Pengujian:**
> Pada eksekusi awal `UF-06`, ditemukan *race condition* saat pengguna menekan **Keluar dari akun** di `/profil`: `onAuthStateChanged` sempat memicu `AppShell` mengarahkan ulang ke `/masuk?next=%2Fprofil` sebelum `router.replace("/")` selesai. Bug ini telah diperbaiki dengan flag `loggingOut` di `lib/auth-context.tsx` serta penjagaan di `components/app-shell.tsx` dan `components/admin-shell.tsx`, lalu diverifikasi ulang hingga `UF-06` lulus mengarah ke `/`.

### Dokumentasi Screenshot Alur User Terautentikasi

#### UF-01 — Toggle Lihat Sandi & Alur Lupa Kata Sandi
![UF-01 Lupa Kata Sandi](./screenshots/uf01-lupa-sandi.png)

#### UF-02 — Registrasi Akun Baru & Dashboard Pengguna
![UF-02 Registrasi dan Dashboard](./screenshots/uf02-register-dashboard.png)

#### UF-03 — Input Manual Kode Stasiun (`/scan`), Sesi Terhubung, & Putus Hubungan (`/hubung`)
![UF-03a Input Manual di Halaman Scan](./screenshots/uf03-scan-manual.png)
![UF-03b Akun Terhubung ke Stasiun SB-8GNL](./screenshots/uf04-hubung-terhubung.png)
![UF-03c Hubungan Diputus Bersih](./screenshots/uf05-hubung-putus.png)

#### UF-04 — Katalog & Detail Hadiah (`/tukar`)
![UF-04 Detail Hadiah pada Halaman Tukar](./screenshots/uf06-tukar-detail-hadiah.png)

#### UF-05 — Riwayat 3 Tab (`/riwayat`)
![UF-05 Tab Riwayat](./screenshots/uf07-riwayat-tabs.png)

#### UF-06 — Profil, Simpan Nama, & Mode Gelap (`/profil`)
![UF-06 Profil Mode Gelap dan Notifikasi Nama Diperbarui](./screenshots/uf08-profil-darkmode.png)

#### UF-07 — Penolakan Email Duplikat & Shortcut `Pindah ke tab Masuk`
![UF-07 Error Email Terdaftar dan Shortcut Pindah Tab](./screenshots/uf09-duplikat-email-shortcut.png)

---

## 4. Hasil Pengujian Logika Bisnis (`BL-01` – `BL-09`)

Dijalankan menggunakan Node `v24.13.1` terhadap fungsi di `lib/points.ts` dan `lib/format.ts`:

| ID | Fungsi Uji | Kondisi Uji | Hasil Aktual | Status |
|---|---|---|---|---|
| **BL-01** | `tierForHeight` | Tinggi `5 cm` dan batas atas `18 cm` | `Kecil` (`5` poin) | **PASS** |
| **BL-02** | `tierForHeight` | Tinggi `18.1 cm` dan `25 cm` | `Sedang` (`10` poin) | **PASS** |
| **BL-03** | `tierForHeight` | Tinggi `25.1 cm` dan `35 cm` | `Besar` (`20` poin) | **PASS** |
| **BL-04** | `sortTiers`, `readBottle`, `sumPoints` | Custom tier tak terurut `[Besar, Sedang, Kecil]` | Diurutkan benar, `16 cm` -> `Sedang`, total `35` | **PASS** |
| **BL-05** | `sampleHeight`, `withDefaults` | Sample index `0` & `2`, partial settings | `18 cm`, `33 cm`, fallback `sessionExpiryMinutes=5` | **PASS** |
| **BL-06** | `extractSampahId` | `SB-7K3P`, ` sb7k3p `, URL `?sampah=sb-9a2z`, `INVALID`, `<script>` | ID valid terparsing, input tidak sah -> `null` | **PASS** |
| **BL-07** | `extractTicketId` | Tiket valid, huruf kecil, panjang pendek, karakter `0/1/I/O` | Karakter terlarang & panjang salah -> `null` | **PASS** |
| **BL-08** | `fillPercent` | `0/100`, `80/100`, `150/100`, `10/0`, `10/-5` | `0`, `80`, `100` (clamped), `0`, `0` | **PASS** |
| **BL-09** | `formatCountdown`, `groupCode` | `0`, `-5000`, `61000`, `180000`, `"ABCD2345"` | `"0:00"`, `"0:00"`, `"1:01"`, `"3:00"`, `"ABCD-2345"` | **PASS** |

---

## 5. Catatan Cakupan Pengujian
Alur transaksi penulisan poin sensor sungguhan (simulasi/Arduino hardware mengirim deposit poin untuk diklaim dan ditukar hingga menjadi voucher fisik di `/admin/penukaran`) serta kamera `getUserMedia` dan port USB Arduino Web Serial tidak dieksekusi dengan perangkat fisik pada run otomatis ini.
