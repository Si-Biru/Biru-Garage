# Panduan Pasang

Panduan ini untuk pemilik proyek, bukan untuk programmer. Ikuti berurutan dari bab 1 sampai 8. Bab 9 dipakai nanti, saat situs sudah berjalan; bab 10 dipakai sebagai rujukan bila ada kendala; bab 11 berisi status fitur versi ini. Perkiraan waktu: 30 menit.

## 1. Yang perlu disiapkan

- Akun Supabase (gratis): https://supabase.com
- Akun Netlify (gratis): https://netlify.com
- Akun GitHub berisi kode proyek ini (gratis): https://github.com — cara deploy utama di bab 8 memakai repo GitHub yang tersambung ke Netlify, tanpa memasang apa pun di komputer.
- Browser modern (Chrome, Edge, Firefox, atau Safari terbaru).
- Opsional: Node.js 22.13 atau lebih baru, hanya bila ingin menjalankan situs di komputer atau memakai `netlify-cli` sebagai cara alternatif. Tanpa Node.js, bab 7 boleh dilewati dan deploy tetap bisa dilakukan lewat situs web Netlify.

## 2. Buat project Supabase

1. Masuk ke dashboard Supabase.
2. Klik **New project**.
3. Isi **Name**: nama project, misalnya `biru-garage`.
4. Isi **Database Password**: kata sandi panjang. **Simpan di tempat aman** (pengelola kata sandi). Kata sandi ini tidak dipakai website, tetapi dibutuhkan untuk pemulihan dan pemeliharaan. Kalau hilang, harus diganti lewat dashboard.
5. Pilih **Region**: Singapura (paling dekat dengan Indonesia, jadi paling cepat).
6. Klik **Create new project** lalu tunggu 1–2 menit sampai selesai.

Catat nama project. Nama ini muncul di daftar project dan dipakai pada URL di bab 3.

## 3. Ambil kunci

1. Buka **Project Settings** (ikon gerigi di sidebar kiri).
2. Buka **API**.
3. Salin dua nilai ini:
   - **Project URL** — bentuknya `https://GANTI-PROJECT.supabase.co`
   - **publishable key** — pada project lama namanya **anon public**

> **JANGAN memakai kunci `service_role` atau kunci `secret`.** Kunci itu membuka seluruh database tanpa batas. Jangan menempelkannya ke `public/config.js`, jangan mengirimkannya lewat chat atau email, jangan menyimpannya di repo. Website hanya butuh **publishable key**, yang memang dirancang boleh terlihat publik.

Kalau tidak yakin kunci mana yang benar: publishable/anon diawali `sb_publishable_` (project baru) atau berupa teks panjang (project lama). Kunci `service_role`/`secret` selalu punya tombol **Reveal** dan peringatan merah di dashboard — jangan diklik.

## 4. Jalankan SQL

Semua perintah database ada di folder `supabase/`. Ada tiga berkas, dijalankan berurutan. **Versi ini hanya menjalankan dua berkas pertama.**

### 4.1 `01-skema.sql`

1. Di dashboard Supabase, buka **SQL Editor** (sidebar kiri).
2. Klik **New query**.
3. Buka file `supabase/01-skema.sql` di komputer, salin seluruh isinya, tempel ke editor.
4. Klik **Run**.
5. Hasil yang benar: **Success. No rows returned**.

Berkas ini membuat tabel `mobil`, index, aturan keamanan (RLS), dan bucket foto `foto`. Aman dijalankan ulang.

### 4.2 `02-jadikan-admin.sql`

**Jalankan berkas ini sesudah user admin dibuat di bab 5.** Kalau dijalankan lebih dulu, tidak ada yang berubah (user-nya belum ada) dan harus diulang.

1. Buka file `supabase/02-jadikan-admin.sql`.
2. Di editor SQL, ganti `ganti@email.com` dengan email admin yang sebenarnya. Hanya di editor — file di komputer tidak perlu diubah.
3. Klik **Run**.
4. Hasil yang benar: **Success. 1 row affected**.

Periksa hasilnya:

```sql
select email, raw_app_meta_data from auth.users;
```

Baris admin harus memuat `{"role":"admin"}`.

### 4.3 `03-aal2.sql` — sudah dijalankan pemilik (2026-12-18)

Berkas `supabase/03-aal2.sql` sudah dijalankan pemilik di SQL Editor pada 2026-12-18 dan diverifikasi lewat `pg_policies`: policy "admin kelola" dan "admin kelola foto" mensyaratkan aal2 pada `using` dan `with check`; policy "semua bisa lihat" tidak berubah. Konsekuensinya, aturan tulis sekarang mensyaratkan sesi aal2 sehingga admin harus login dengan kata sandi + kode 6 angka sebelum menyimpan data. Kode 2c (login dengan kode 6 angka) sudah diuji pemilik dengan Supabase asli: hapus faktor berhasil lalu keluar otomatis ke form login; login ulang meminta kode 6 angka dan panel tampil setelah kode benar; pada faktor aktif terakhir tombol hapus tidak tersedia dan ada catatan di layar (aturan klien); tambah perangkat di sesi aal2 berhasil; Ctrl+R di panel membuat panel tetap terbuka; kode salah saat pendaftaran menampilkan pesan umum dan kode benar berhasil. Kode salah di tantangan login tidak membuka panel dan menampilkan pesan umum; kode benar berikutnya membuka panel. Belum diuji: penolakan tulis di sesi aal1 oleh RLS, tulis berhasil di sesi aal2, dan penolakan server saat menghapus faktor aktif terakhir.

### 4.4 Periksa hasilnya

Jalankan tiga query ini satu per satu di SQL Editor.

Tabel dan kolomnya:

```sql
select column_name from information_schema.columns where table_name='mobil';
```

Hasil yang diharapkan: **14 baris** — `id`, `nama`, `merek`, `tahun`, `harga`, `km`, `transmisi`, `bbm`, `warna`, `pajak_aktif`, `catatan`, `foto`, `terjual`, `dibuat`.

Keamanan baris (RLS) menyala:

```sql
select relrowsecurity from pg_class where relname='mobil';
```

Hasil yang diharapkan: `t` (true).

Bucket foto:

```sql
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id='foto';
```

Hasil yang diharapkan: satu baris `foto | t | 2097152 | {image/jpeg}`. Artinya: bucket publik, maksimal 2 MB per foto, hanya JPEG.

Kalau salah satu hasil tidak cocok, ulangi langkah 4.1.

## 5. Buat user admin

Tidak ada halaman pendaftaran di website. User admin dibuat manual, sekali saja.

1. Buka **Authentication** > **Users**.
2. Klik **Add user** > **Create new user**.
3. Isi **Email** (email admin asli) dan **Password** (kata sandi panjang).
4. Centang konfirmasi email otomatis — namanya bisa **Auto Confirm User** atau **Confirm email**. Ini membuat akun langsung aktif tanpa perlu klik tautan verifikasi.
5. Klik **Create user**.

Sesudah ini, kembali ke bab 4.2 dan jalankan `02-jadikan-admin.sql` dengan email yang baru dibuat.

Catat email dan kata sandi di tempat aman. Kata sandi tidak bisa dilihat lagi di dashboard, hanya bisa diganti.

## 6. Isi config.js

Buka `public/config.js`. Isinya sembilan baris dan hanya empat hal yang perlu diubah.

```js
const SUPABASE_URL = "https://GANTI-PROJECT.supabase.co";
const SUPABASE_KEY = "GANTI-PUBLISHABLE-KEY";
const KONTAK = { wa: "GANTI-NOMOR-WA", ig: "GANTI-AKUN-IG", tiktok: "GANTI-AKUN-TIKTOK" };
const SHOWROOM = { alamat: "", jam: "", maps: "" };
```

Arti tiap isian:

| Isian | Diisi apa | Contoh benar |
| --- | --- | --- |
| `SUPABASE_URL` | Project URL dari bab 3, apa adanya | `https://GANTI-PROJECT.supabase.co` |
| `SUPABASE_KEY` | publishable key (atau anon public) | teks panjang dari dashboard |
| `KONTAK.wa` | nomor WhatsApp, digit saja, diawali `62` | `6281234567890` |
| `KONTAK.ig` | nama akun Instagram, bukan URL | `birugarage` |
| `KONTAK.tiktok` | nama akun TikTok, bukan URL | `birugarage` |
| `SHOWROOM` | alamat, jam buka, link Maps | `"Jl. Contoh No. 1"` |

Contoh salah dan benar:

| Isian | Salah | Benar |
| --- | --- | --- |
| `KONTAK.wa` | `"0812-3456-7890"` | `"6281234567890"` |
| `KONTAK.wa` | `"+62 812 3456 7890"` | `"6281234567890"` |
| `KONTAK.ig` | `"https://instagram.com/birugarage"` | `"birugarage"` |
| `KONTAK.tiktok` | `"@birugarage"` | `"birugarage"` |
| `SUPABASE_URL` | `"GANTI-PROJECT.supabase.co"` | `"https://GANTI-PROJECT.supabase.co"` |

Aturan nomor WA: digit saja, diawali `62`, tanpa `+`, tanpa spasi, tanpa tanda hubung, dan tanpa `0` di depan. Nomor `0812-3456-7890` menjadi `6281234567890`.

Untuk `SHOWROOM`: kosongkan `alamat` bila bagian lokasi ingin disembunyikan. Isian `jam` dan `maps` ikut kosong.

Simpan file. Jangan menaruh kunci `secret` atau `service_role` di file ini.

## 7. Jalankan di komputer (opsional)

Bab ini hanya perlu bila ingin mencoba situs di komputer sebelum deploy. Tanpa Node.js, lewati bab ini dan langsung uji hasil deploy di bab 8.

Dengan `netlify-cli` (perlu Node.js 22.13 atau lebih baru, cek dengan `node -v`), dari folder proyek jalankan:

```powershell
npx netlify-cli dev
```

Buka `http://localhost:8888` di browser. Halaman yang benar: beranda Biru Garage, tanpa error di Console.

Kalau diminta login Netlify, boleh dilewati: tekan `Ctrl+C` di terminal. Uji lewat deploy sesudah bab 8.

Catatan penting: header keamanan (CSP dan lainnya) dan Edge Function `/mobil/:id` hanya berlaku di Netlify. Di server statis biasa atau `file://`, keduanya tidak ada, jadi Console bisa menampilkan pesan berbeda. Itu wajar — pembuktian header dan pratinjau dilakukan di Netlify.

## 8. Deploy

### Cara utama: sambungkan repo GitHub ke Netlify lewat situs web

Tidak perlu memasang Node.js atau menjalankan perintah apa pun di komputer.

1. Pastikan kode terbaru sudah ada di repo GitHub proyek ini (cabang utama `main`).
2. Buka https://app.netlify.com dan masuk ke akun Netlify.
3. Klik **Add new site** > **Import an existing project** > **GitHub**, lalu pilih repo proyek ini.
4. Di pengaturan build, isi **Publish directory** = `public` dan **Build command** dikosongkan (tidak ada perintah build). Nilai ini biasanya sudah terbaca dari `netlify.toml`; pastikan tetap `public`.
5. Klik **Deploy site** dan tunggu deploy pertama selesai. Alamat situs muncul di halaman itu.
6. Setelah tersambung, setiap push ke `main` (atau merge ke `main`) otomatis di-deploy ke Netlify dan langsung tayang. Tidak perlu mengunggah ulang secara manual.

**Jangan memakai cara seret folder (drag and drop / Netlify Drop).** Cara itu hanya mengunggah berkas statis; Edge Function `/mobil/:id` (folder `netlify/edge-functions/`) tidak ikut berjalan, sehingga pratinjau kartu WhatsApp tidak tersedia. Pakai sambungan repo GitHub di atas (atau `netlify-cli` di bawah).

### Pilihan lain: netlify-cli

Cara ini perlu Node.js 22.13 atau lebih baru. Dari folder proyek:

```powershell
npx netlify-cli login
npx netlify-cli init
npx netlify-cli deploy --prod
```

- `login` membuka browser untuk masuk ke akun Netlify.
- `init` menghubungkan folder ini ke sebuah situs. Pilih **Create & configure a new site**, lalu terima nilai bawaan. Folder publikasi sudah diatur oleh `netlify.toml` (`publish = "public"`), jadi jangan diubah.
- `deploy --prod` mengunggah proyek (termasuk `netlify.toml` dan `netlify/edge-functions/`) dan menerbitkannya. Alamat situs muncul di akhir proses.

`netlify.toml` sudah mengatur folder publikasi (`public`), header keamanan umum, dan CSP per halaman (`/`, `/index.html`, `/detail.html`, `/detail`, `/admin.html`, `/admin`, `/404.html`, `/404`, `/mobil/*`) dengan host Supabase persis seperti di `public/config.js`, termasuk `Cache-Control: public, max-age=0, must-revalidate` untuk `/config.js`. Folder `netlify/edge-functions/` berisi fungsi pratinjau `/mobil/:id` untuk kartu WhatsApp; ikut ter-deploy otomatis, baik lewat GitHub maupun `netlify-cli`. Jangan menghapus atau mengganti nama file dan folder itu.

Alamat domain `https://biru-garage.netlify.app` tertulis tetap di `public/index.html` (canonical, `og:url`, `og:image`, JSON-LD `Organization`), `public/sitemap.xml`, dan `public/robots.txt`. Bila kelak pindah ke domain sendiri, ganti semua alamat itu lalu deploy ulang. `sitemap.xml` saat ini hanya berisi beranda; URL lain perlu ditambahkan ke berkas itu bila ingin diindeks, dan baris `Sitemap` di `robots.txt` menunjuk ke `https://biru-garage.netlify.app/sitemap.xml`. Halaman `/mobil/<id>` tetap `noindex` sampai ada mobil asli dan tidak dimasukkan ke sitemap.

Berkas verifikasi Google Search Console `public/googlec75419ae37e0f6fd.html` (satu baris `google-site-verification: googlec75419ae37e0f6fd.html`) jangan dihapus. Berkas ini terbit 31 Des 2026 dan verifikasi Search Console berhasil (File HTML); `sitemap.xml` dikirim, lalu peta situs berstatus Sukses dengan 1 halaman ditemukan (1 Jan 2027). Permintaan pengindeksan 31 Des 2026 ditolak "Kuota Terlampaui". Inspeksi URL beranda 1 Jan 2027: "URL ada di Google", "Halaman diindeks", HTTPS. Laporan Pengindeksan halaman masih "Memproses data"; peringkat pencarian belum diamati. Ditunda: tulisan besar footer terpotong di iPhone (belum diperiksa apakah sudah begitu sebelumnya).

Bila `SUPABASE_URL` di `public/config.js` diganti ke project Supabase lain, host lama di CSP `netlify.toml` juga harus diganti (semua aturan CSP beranda/detail/admin/404: `/`, `/index.html`, `/detail.html`, `/detail`, `/admin.html`, `/admin`, `/404.html`, `/404` — ditambah `/mobil/*`) lalu deploy ulang, karena CSP hanya mengizinkan host proyek yang tertulis persis di sana.

## 9. Mengganti nomor WA atau akun sosial media

Hanya perlu mengubah `public/config.js`, lalu deploy ulang. Bila situs tersambung lewat GitHub (cara utama bab 8), commit dan push perubahan itu ke `main`; Netlify otomatis men-deploy dan menayangkannya. Alternatif dengan `netlify-cli`:

```powershell
npx netlify-cli deploy --prod
```

Tidak perlu membuka Supabase, tidak perlu menjalankan SQL, tidak perlu menyentuh data mobil. Data kontak memang dipisah dari database supaya perubahan seperti ini murah.

Kalau perubahan tidak langsung terlihat, tunggu satu menit lalu muat ulang paksa (`Ctrl+F5`).

## 10. Bila ada masalah

| Gejala | Penyebab dan perbaikan |
| --- | --- |
| Muncul "Akun ini bukan admin" | Peran akun belum diset atau email yang dijadikan admin tidak cocok. Jalankan `supabase/02-jadikan-admin.sql` dengan email admin yang benar (bab 4.2) dan periksa hasilnya seperti di bab 4.2. Sesudah itu keluar dari halaman admin lalu masuk lagi. |
| Halaman admin menampilkan "Admin belum tersambung" | `public/config.js` masih berisi contoh. Isi `SUPABASE_URL` dan `SUPABASE_KEY` seperti di bab 6. |
| Halaman admin menampilkan "Komponen login gagal dimuat" | Pustaka Supabase tidak termuat: CDN diblokir atau koneksi sedang offline, atau hash SRI tidak cocok karena berkasnya berubah. Klik tombol muat ulang, lalu periksa jaringan dan pengaturan pemblokir iklan. |
| Halaman admin menampilkan "Terlalu banyak percobaan masuk" | Supabase membatasi percobaan masuk yang gagal berturut-turut. Tunggu beberapa menit, lalu coba lagi dengan kata sandi yang benar. |
| Simpan data gagal, muncul galat RLS atau `permission denied` | `03-aal2.sql` sudah dijalankan (2026-12-18) sehingga RLS mensyaratkan sesi aal2 untuk menulis. Bila galat muncul padahal panel terbuka, pastikan sesi benar-benar aal2: muat ulang lalu masuk lagi dengan kode 6 angka. Bila panel belum terbuka, penyebabnya peran/level. Diuji pemilik 2026-12-20: insert aal1 ditolak 403 kode 42501; update/hapus aal1 menghasilkan 0 baris (status 200) dan data tidak berubah. Bila peran akun belum diset, jalankan `supabase/02-jadikan-admin.sql` (bab 4.2), lalu keluar dan masuk lagi. |
| Halaman admin meminta kode 6 angka | Itu verifikasi dua langkah (2c). Isi kode 6 angka dari aplikasi authenticator; bila terdaftar lebih dari satu authenticator, pilih perangkat di layar pemilih. Panel admin hanya tampil setelah level sesi `aal2`. |
| Authenticator hilang | Halaman admin belum menyediakan pemulihan authenticator. Gunakan authenticator lain yang masih terdaftar; bila tidak ada yang tersisa, akun perlu ditangani di luar halaman ini. |
| Menghapus authenticator aktif terakhir | Halaman admin tidak menyediakan tombol hapus bila hanya tersisa satu faktor aktif; ada catatan di layar. Ini aturan klien. Penolakan server untuk penghapusan faktor aktif terakhir belum diuji. |
| Muncul "Perubahan tidak diterapkan. Periksa sesi, lalu muat ulang daftar." | Baris yang diubah/dihapus sudah tidak ada atau ditolak RLS. Daftar dimuat ulang; pastikan sesi masih aal2 (keluar lalu masuk lagi dengan kode 6 angka) lalu coba lagi. Pesan ini sengaja netral karena halaman tidak bisa membedakan baris hilang dari penolakan RLS. |
| Unggah foto ditolak | Panel admin (3b) menerima JPG/PNG sampai 40 MB dan 8000 px; foto otomatis diperkecil ke JPEG maksimal 1200 px dan ≤ 2 MB sebelum diunggah. "Hanya foto JPG atau PNG yang didukung." berarti isi berkas bukan JPG/PNG asli (mis. ZIP atau berkas teks yang hanya bernama `.jpg`). "Foto masih lebih dari 2 MB setelah diperkecil." berarti hasil olahan masih terlalu besar; pilih foto lain atau perkecil dulu. "Dimensi foto melebihi 8000 px..." berarti foto terlalu besar; perkecil dulu. ZIP belum didukung. |
| Foto lama gagal dihapus dari penyimpanan | Baris mobil sudah tersimpan atau terhapus, tetapi sebagian objek foto tertinggal di bucket. Buka **Storage** > bucket `foto`, hapus objek yatim itu. Jangan menghapus objek yang masih dipakai mobil lain; path yang dipakai tercatat di kolom `foto` tabel `mobil`. |
| Foto yang sudah dihapus masih terbuka sesaat | Foto diunggah dengan `cacheControl` satu tahun, jadi browser/CDN bisa masih menyajikan salinan lama sesaat setelah objek dihapus. Pengamatan uji pemilik 2026-12-21: cek langsung sesudah hapus mengembalikan status=200, beberapa menit kemudian objek tidak ada di menu Storage dan URL publik 404 NoSuchKey. Jangan menyimpulkan hapus gagal dari satu cek langsung; muat ulang tanpa cache bila perlu. |
| Perubahan `config.js` tidak terlihat | Cache browser. File ini disetel `max-age=0, must-revalidate` (selalu meminta versi terbaru) di `netlify.toml`, jadi perubahan biasanya langsung terlihat tanpa perlu hapus cache. Kalau masih terlihat versi lama, muat ulang paksa dengan `Ctrl+F5`. |
| Daftar mobil tidak muncul, halaman kosong | `SUPABASE_URL` atau `SUPABASE_KEY` salah, atau tabel `mobil` masih kosong. Periksa bab 6, lalu isi satu data percobaan. |
| Halaman tampil tanpa gambar atau gaya | Publish directory di Netlify salah. Pastikan bernilai `public` seperti diatur `netlify.toml`. |
| Tautan `/mobil/<id>` menampilkan 404 atau 503 | 404 berarti id tidak sah atau mobil tidak ada di tabel `mobil`. 503 berarti fungsi pratinjau gagal membaca `public/config.js` (config masih contoh/rusak) atau gagal menghubungi Supabase; periksa bab 6 lalu coba lagi. Pratinjau hanya untuk kartu WhatsApp; pengunjung tetap diarahkan ke `/detail.html?id=<id>`. |
| Pratinjau `/mobil/<id>` tidak muncul di Netlify | Pastikan situs di-deploy lewat repo GitHub atau `netlify-cli` (bukan seret folder/drag and drop, yang tidak menjalankan Edge Function), folder `netlify/edge-functions/mobil.js` ada di repo, dan `netlify.toml` tidak diubah. Edge Function hanya berjalan di Netlify, tidak di server statis biasa. |
| Console menampilkan dua pesan pelanggaran CSP dari lencana Netlify | Di publik, Brave dan Edge menampilkan 2 galat CSP dari `about:srcdoc`. HTML publik memuat `/.netlify/scripts/hud` (`data-account-tier="free"`), sisipan Netlify, bukan kode kita. Kesimpulan: badge Netlify ditahan CSP; ini sengaja dibiarkan (CSP tidak diubah) dan tidak menutupi tab bawah di 360 px. |

## 11. Status fitur versi ini

Versi ini berisi kerangka situs ditambah login admin (2a), kode pendaftaran authenticator (2b), dan login dengan kode authenticator 6 angka (2c) yang sudah diuji pemilik dengan Supabase asli. Panel kelola data mobil (3a) sudah digabung ke main (commit 5909107) dan diuji pemilik dengan Supabase asli pada 2026-12-20. Panel kelola foto mobil (3b) sudah selesai di kode dan di-commit pada cabang `tugas-3b` (commit b1e2db1) serta lulus uji tiruan. Diuji pemilik dengan Supabase asli 2026-12-21: tambah/ubah/hapus foto, batal di konfirmasi hapus mobil, urutan foto dengan tombol maju/mundur, foto vertikal dari HP, penolakan unggah di sesi aal1, dan perbaikan pesan penolakan foto berhasil (pesan tampil tepat di bawah input foto dan terlihat tanpa menggulir ke atas setelah muat ulang paksa dan aset `?v=3b2`; ukuran objek foto vertikal di Storage tidak diperiksa); sisa butir uji dan verifikasi teknis tetap tercatat di bawah, dan 3b **sudah dicentang**. Lihat `docs/UJI-3B.md`. Hosting dan uji di HP serta desktop (tugas 8) sudah diuji pemilik 2026-12-26 di situs publik `main` commit 5cb9cea dengan iPhone 15 Plus (Chrome) dan desktop Windows (Brave): H1–H11, D1–D11, dan B1–B5 lolos dengan catatan; B6–B10 belum diuji. Berikut status tiap fitur.

Sudah ada:

- Login admin dengan email + kata sandi (sudah diuji pemilik; login berhasil pada commit 9df38f4, muat ulang dan logout lintas tab diuji pemilik 2026-12-26 lewat D7 dan lolos).
- Daftar authenticator (2b): sudah diuji pemilik dengan Supabase asli — dua authenticator terdaftar dan aktif (hp utama, HP cadangan) dalam satu sesi; perangkat tambahan berhasil didaftarkan dalam sesi aal2 tepat setelah verifikasi, sedangkan setelah logout dan login ulang dengan kata sandi (aal1) pendaftaran perangkat ketiga ditolak dengan `insufficient_aal` dan pesan sesi belum terverifikasi dua langkah.
- Login dengan kode authenticator 6 angka (2c): sudah diuji pemilik dengan Supabase asli — hapus faktor berhasil lalu keluar otomatis ke form login (teramati); login ulang meminta kode 6 angka dan panel tampil setelah kode benar; pada faktor aktif terakhir tombol hapus tidak tersedia dan ada catatan di layar (aturan klien); tambah perangkat di sesi aal2 berhasil; Ctrl+R di panel membuat panel tetap terbuka (level sesi bertahan); kode salah saat pendaftaran menampilkan pesan umum dan kode benar berhasil; kode salah di tantangan login tidak membuka panel dan menampilkan pesan umum, lalu kode benar membuka panel.
- Pengelolaan data mobil (3a): diuji pemilik dengan Supabase asli 2026-12-20 pada main (commit 5909107) — tambah, ubah, tandai terjual, dan hapus lewat antarmuka berhasil; harga bertitik ditolak; nama berisi HTML tampil sebagai teks apa adanya; insert aal2 berhasil (201, 1 baris); update aal2 berhasil (200, 1 baris); insert aal1 ditolak 403 kode 42501; update/hapus aal1 status 200 dengan 0 baris dan data tidak berubah (dicek lewat SQL); baris uji `UJI-` dibersihkan (2 baris dihapus, sisa 0).
- Aturan RLS tulis mensyaratkan sesi aal2 pada tabel `mobil` dan bucket `foto`: `supabase/03-aal2.sql` sudah dijalankan pemilik pada 2026-12-18 dan diverifikasi lewat `pg_policies` (policy "admin kelola" dan "admin kelola foto" mensyaratkan aal2 di `using` dan `with check`; "semua bisa lihat" tidak berubah).
- Pengelolaan foto mobil (3b): ada di kode (pilih JPG/PNG, validasi, perkecil ke JPEG maks 1200 px/≤2 MB tanpa EXIF/GPS, unggah berurutan dengan nama acak, urutkan dengan foto pertama sebagai sampul, hapus; maks 30 foto) dan lulus uji tiruan. Diuji pemilik dengan Supabase asli 2026-12-21: tambah mobil dengan foto berhasil (objek acak di bucket, kartu "1 foto"); pratinjau di form Edit berlabel sampul; ubah dengan menambah foto dan menghapus foto lama berhasil (objek lama hilang, objek baru ada); batal di konfirmasi hapus mobil berhasil (kartu tetap ada, bucket tidak berubah); hapus sungguhan berhasil (bucket kosong); urutan foto dengan tombol maju/mundur berhasil (label sampul berpindah, urutan tersimpan saat Edit dibuka lagi); foto vertikal dari HP berhasil (pratinjau tegak), ukuran objek di Storage tidak diperiksa; berkas teks bernama `.jpg` ditolak lewat isinya. Unggah memakai `cacheControl` satu tahun. Blok AAL2: unggah 200, baca 200 cocok=true, hapus 200; cek langsung sesudah hapus masih 200 (diharapkan 404), beberapa menit kemudian objek tidak ada di Storage dan URL publik 404. Blok AAL1: unggah ditolak status=400 kode=AccessDenied, tanpa objek tersisa. Temuan kegunaan (pesan penolakan di atas panel): setelah perbaikan dipindah ke `#foto-status` di bawah input foto, uji ulang pemilik 2026-12-21 dengan muat ulang paksa dan aset `?v=3b2` memastikan berkas teks bernama `.jpg` pada form yang tergulir ke bagian foto ditolak dengan pesan merah tepat di bawah input foto, terlihat tanpa menggulir ke atas (penyebab percobaan pertama belum dipastikan; dugaan: cache aset lama). Butir 3b sudah dicentang; sisa butir uji dan verifikasi teknis tetap tercatat di bawah. Panduan ujinya ada di `docs/UJI-3B.md`. Hasil uji 2026-12-26: B3 (berkas teks diganti nama `.jpg`) lolos; PDF diganti nama `.jpg` belum diuji; B4 (31 ditolak, 30 tersimpan) lolos; B5 (2400×2400 menjadi 1200×1200, 518742 byte) lolos tetapi pesan "diperkecil lebih dari satu tahap" belum diuji (perkiraan: praktis tidak terpicu); D6 Console hanya berisi dua pesan lencana Netlify; D8: sesudah Back, QR lama tidak tampil, apakah halaman dipulihkan dari bfcache tidak diperiksa; B6 (pembersihan best-effort saat storage gagal) dan B7 (pembaca layar) belum diuji. Pengamatan B3 belum dijelaskan: sekali terlihat "Belum ada foto" di formulir Edit, nama mobil tidak terlihat, dan `UJI-8-BATAS` ternyata masih punya 1 foto.

- Halaman detail mobil dan galeri (tugas 6): sudah diuji pemilik 2026-12-25 dengan Supabase asli; pesan WhatsApp kini memuat tautan `/mobil/<id>`.
- Pratinjau `/mobil/:id` dan header keamanan/CSP per halaman (tugas 7): kode ada di `main` (commit 5cb9cea; kode tugas 7 commit 6faa8bc; Edge Function `netlify/edge-functions/mobil.js` + `netlify.toml`) dan lulus uji lokal tiruan Chrome headless. Diuji pemilik 2026-12-25 di https://biru-garage.netlify.app (paket gratis): situs tayang publik; `/mobil/16` menampilkan judul, harga, foto, dan `noindex`, lalu pindah ke halaman detail; kartu pratinjau WhatsApp Web tampil benar dan tautannya membuka detail; header `/`, detail, admin, `404.html`, `/mobil/16` (200), dan `/mobil/abc` (404) masing-masing satu CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; admin login, simpan mobil, unggah foto, dan QR tampil. Netlify menyisipkan lencana `nl-badge-frame`; isi inline-nya diblokir CSP (dua pesan Console), dibiarkan dan tab bawah 360 px tidak tertutup. Diuji pemilik 2026-12-26: pratinjau mobil terjual dan tanpa foto (H8/H9/D9/D10/D11), kartu WhatsApp di HP (H7–H9; catatan: kiriman pertama /mobil/18 dan /mobil/17 di iPhone muncul tanpa judul dan foto, kiriman ulang berhasil, penyebab belum diketahui), dan HP sungguhan lolos. Belum diuji: respons 503 (B8). Data dan foto uji sudah dibersihkan 2026-12-26 (7 mobil uji/8 foto dihapus lewat admin; query 0 mobil, 0 objek di bucket foto; jendela privat menampilkan stok kosong dan /mobil/19 "Mobil tidak ditemukan"; URL publik foto lama belum diperiksa). Masukan untuk tugas sesudahnya: titik ribuan pada input harga admin (nilai yang disimpan tetap angka) — sudah dikerjakan di tugas 9, lihat butir di bawah.
- Hosting dan uji di HP serta desktop (tugas 8): situs tayang publik di https://biru-garage.netlify.app (Netlify paket gratis, `main` commit 5cb9cea). Diuji pemilik 2026-12-26 dengan iPhone 15 Plus (Chrome) dan desktop Windows (Brave): H1–H11, D1–D11, dan B1–B5 lolos dengan catatan (B1/B2 hanya di halaman detail; B1: saat foto lambat teks "Foto gagal dimuat" lalu foto muncul sendiri; B4: 31 ditolak, 30 tersimpan; B5: 2400×2400 menjadi 1200×1200, 518742 byte, pesan "diperkecil lebih dari satu tahap" belum diuji; H11: foto kamera tegak tampil benar, admin tidak bisa digeser ke samping, Batal hapus mempertahankan mobil, sesudah dihapus tidak ada foto yatim; D3: diperiksa lewat alamat tautan tombol kartu dengan pesan satu kalimat, di HP juga dibuktikan dengan rekaman layar; D6: Console hanya berisi dua pesan lencana Netlify; D8: sesudah Back, QR lama tidak tampil, apakah halaman dipulihkan dari bfcache tidak diperiksa). Pengamatan B3 belum dijelaskan: sekali terlihat "Belum ada foto" di formulir Edit, nama mobil tidak terlihat, dan `UJI-8-BATAS` masih punya 1 foto. Belum diuji: B6, B7, B8, B9, B10. Masukan: perbaiki teks "Foto gagal dimuat" saat foto lambat, dan titik ribuan pada input harga admin (titik ribuan sudah dikerjakan di tugas 9, lihat butir di bawah).
- Titik ribuan pada input harga admin (tugas 9): kode di `main` (commit 0e0ca3a), sudah digabung, di-push, dan terbit di Netlify (2026-12-26); harga diketik tampil bertitik (150.000.000) dan disimpan ke database sebagai angka (150000000). Lulus uji harness tiruan Chrome headless 72/72 cek, 0 galat Console, tanpa overflow di 360 px dan 1280 px. Diuji pemilik 2026-12-26 dengan Supabase asli: komputer (Brave, localhost:8801) — ketik dan simpan 150.000.000 (database 150000000), sisip, Backspace, Delete di sekitar titik, tempel valid dan ditolak, seret teks valid dan ditolak; iPhone (Chrome, lewat LAN port 8801) — login, keyboard angka, ketik, sisip, hapus di titik, tidak bisa geser samping, tempel valid dan ditolak, simpan 165.000.000 (diamati di kartu, tidak dicek lewat query). Data uji dihapus; query 0 mobil. Diuji pemilik 2026-12-26 di situs publik (Brave): label "titik ribuan otomatis", ketik menjadi 150.000.000, tempel "150,5" ditolak pada kolom kosong, Console hanya dua pesan lencana Netlify. Belum diuji di situs publik: simpan, edit, dan iPhone.
- Teks foto lambat (tugas 10): kode di `main` (commit e5ff8ef), sudah digabung, di-push, dan terbit di Netlify (2026-12-27). Foto yang lewat 12 detik menampilkan "Foto masih dimuat..." + "Coba lagi" di beranda dan detail (termasuk dialog Perbesar) tanpa membuang gambar; foto yang benar-benar gagal dan foto lambat yang kemudian gagal menampilkan "Foto gagal dimuat" + "Coba lagi". Lulus uji harness tiruan Chrome headless: beranda 87/0 cek, detail 209/0 cek, 0 galat Console, tanpa overflow di 360 px dan 1280 px. Diuji pemilik 2026-12-27 di lokal (Brave, localhost:8801, Supabase asli, satu mobil uji berfoto besar): LOLOS — detail foto lambat menampilkan "Foto masih dimuat..." + "Coba lagi" lalu foto muncul sendiri, Perbesar memakai teks dan tombol yang sama; beranda foto lambat pada foto besar bagian atas menampilkan "Memuat foto...", lalu "Foto masih dimuat..." + "Coba lagi", lalu foto muncul; beranda foto diblokir menampilkan "Foto gagal dimuat" dan "Coba lagi" memuat foto tanpa muat ulang halaman; detail foto diblokir menampilkan "Foto gagal dimuat" di galeri dan Perbesar, "Coba lagi" di galeri memuat foto. Tidak diuji di lokal: "Coba lagi" saat keadaan lambat, Perbesar sesudah foto lambat selesai dimuat, lambat lalu gagal, kartu stok dan "Baru diposting" di beranda, situs Netlify dan iPhone. Data uji dihapus; query 0 mobil, 0 foto. Diuji pemilik 2026-12-27 di situs publik (Brave): sumber halaman beranda memuat `beranda.css?v=6b` dan `beranda.js?v=6b`; beranda di jendela privat tampil normal dengan stok kosong. Belum diuji di situs publik: teks foto lambat/gagal, halaman detail, dan iPhone. Langkah uji manual ada di `docs/PROGRES.md` entri 2026-12-27.
- CSP di alamat tanpa `.html` (tugas 11): kode di `main` (commit f8275d4, 2026-12-30), sudah digabung, di-push, dan terbit di Netlify. `netlify.toml` ditambah `[[headers]]` untuk `/admin`, `/detail`, dan `/404` dengan CSP sama persis dengan `/admin.html`, `/detail.html`, dan `/404.html`; aturan lain tidak diubah dan tidak ada edge function baru. Uji lokal: `netlify.toml` valid, CSP alias identik byte-per-byte dengan versi `.html`-nya, tepat satu aturan CSP cocok untuk `/`, `/admin`, `/admin.html`, `/detail`, `/detail.html`, `/404`, `/404.html`. Diuji pemilik di pratinjau `deploy-preview-1`: `/admin`, `/admin.html`, `/detail`, `/detail.html`, `/404`, `/404.html`, dan `/` masing-masing 200 dengan tepat satu header CSP; CSP alias sama dengan versi `.html`-nya. Diuji pemilik di pratinjau `/admin` (Brave): login, kode 6 angka, dan panel berfungsi; Console memuat galat CSP, satu di antaranya dari bingkai `app.netlify.com` (alat pratinjau), sumber galat lain tidak diperiksa. Diuji pemilik di situs publik: hasil curl sama dan lolos. Tidak diuji: login di `/admin` situs publik, `/detail` tanpa `.html` di browser, dan alamat 404 acak.
- SEO beranda (tugas 12): terbit lewat PR #2 (merge ke `main`, commit e11add7, 31 Des 2026); verifikasi Search Console berhasil 31 Des 2026 (File HTML), sitemap dikirim, peta situs Sukses 1 Jan 2027. `public/index.html` memakai title/description/OG baru, canonical, `og:url`, `og:image` (`/aset/logo-profil.png`), dan JSON-LD `Organization` Biru Garage tanpa alamat; teks di bawah H1, bagian lokasi "Cek unit di showroom" dengan nama Warung Motor dan keterangan mitra, peta, `aria-label`, serta footer ikut diperbarui. `public/sitemap.xml` baru hanya berisi beranda dan `public/robots.txt` mendapat baris `Sitemap`. `netlify.toml` (CSP), Edge Function, database, `detail.html`, `admin.html`, `404.html`, `config.js`, CSS/JS, dan `noindex` `/mobil/:id` tidak diubah; parameter `?v=6b` tetap. Uji lokal (folder temp di luar repo, server statis + CSP dari `netlify.toml`): `uji_static.py` 53 lulus / 0 gagal dan `uji_browser.py` 192 lulus / 0 gagal (Chrome headless 360/430/1280 px tanpa overflow, 0 galat Console, 0 pelanggaran CSP, alamat kosong tetap menyembunyikan bagian lokasi/footer). Diuji pemilik 31 Des 2026 (hanya): tampilan lokal di Brave; tautan Maps dan nomor WhatsApp benar (lokal); pratinjau di iPhone 15 Plus (hero, kartu lokasi, footer); header pratinjau dan publik (CSP tidak berubah; publik tanpa `X-Robots-Tag`); sitemap publik. Console publik (Brave dan Edge) menampilkan 2 galat CSP dari `about:srcdoc`; HTML publik memuat `/.netlify/scripts/hud` (`data-account-tier="free"`), sisipan Netlify, bukan kode kita; kesimpulan: badge Netlify ditahan CSP; CSP sengaja tidak diubah. Berkas verifikasi Search Console `public/googlec75419ae37e0f6fd.html` jangan dihapus. 31 Des 2026: berkas verifikasi terbit, verifikasi Search Console berhasil (File HTML), dan `sitemap.xml` dikirim; permintaan pengindeksan ditolak "Kuota Terlampaui". 1 Jan 2027 (diamati pemilik): peta situs berstatus Sukses, 1 halaman ditemukan; Inspeksi URL beranda "URL ada di Google", "Halaman diindeks", HTTPS. Laporan Pengindeksan halaman masih "Memproses data"; peringkat pencarian belum diamati. Ditunda: halaman `/mobil/:id` tetap `noindex` sampai ada mobil asli; tulisan besar footer terpotong di iPhone (belum diperiksa apakah sudah begitu sebelumnya).

Belum ada:

- Penolakan server saat menghapus faktor aktif terakhir belum diuji (B9; saat ini dicegah di klien).
- B6 pembersihan best-effort saat storage benar-benar gagal belum diuji.
- B7 pembaca layar nyata belum diuji.
- B8 respons 503 belum diuji.
- B10 rate limit autentikasi belum diuji.
- B1/B2 di beranda belum diuji (hanya di halaman detail).
- PDF diganti nama `.jpg` belum diuji (B3).
- Pesan "diperkecil lebih dari satu tahap" (B5) belum diuji (perkiraan: praktis tidak terpicu).
- Uji situs publik tugas 9 untuk simpan, edit, dan iPhone belum dilakukan.
- Sisa uji tugas 10 yang belum dilakukan: di lokal — "Coba lagi" saat keadaan lambat, Perbesar sesudah foto lambat selesai dimuat, lambat lalu gagal, kartu stok dan "Baru diposting" di beranda; di situs publik — teks foto lambat/gagal, halaman detail, dan iPhone.
- Keterbatasan tugas 11: alamat 404 acak (path lain yang tidak ada) tetap tanpa CSP karena aturan header statis tidak bisa mencocokkan status 404; `/admin/`, `/detail/`, `/index`, `/index/`, dan `/404/` tetap 301/redirect tanpa CSP dari aturan baru ini. Belum diuji untuk tugas 11: login di `/admin` situs publik, `/detail` tanpa `.html` di browser, dan alamat 404 acak.
- Navigasi keyboard khusus filter belum dilaporkan.
- Belum diverifikasi teknis: bfcache (`pageshow` persisted).
- URL publik foto lama sesudah penghapusan belum diperiksa.
- Berkas ZIP belum didukung (hanya JPG/PNG).
- Tugas 12: laporan Pengindeksan halaman masih "Memproses data" dan peringkat pencarian belum diamati. Permintaan pengindeksan 31 Des 2026 ditolak "Kuota Terlampaui". Ditunda: halaman `/mobil/:id` tetap `noindex` sampai ada mobil asli; tulisan besar footer terpotong di iPhone (belum diperiksa apakah sudah begitu sebelumnya). Berkas `public/googlec75419ae37e0f6fd.html` jangan dihapus.
- Hosting produksi dengan domain sendiri (bila pindah domain, ganti alamat `https://biru-garage.netlify.app` di head beranda, JSON-LD, sitemap, dan robots).

Urutan pengerjaannya ada di `docs/PROGRES.md`. Butir 4–8 sudah dicentang, tetapi sisa butir yang tercantum di atas (termasuk B6–B10) masih belum diuji; data dan foto uji sudah dibersihkan 2026-12-26.
