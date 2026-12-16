# Arsitektur
- HTML, CSS, JS statis di `public/` (tanpa framework). Data dan foto di Supabase (tabel `mobil`, bucket `foto`).
- Keamanan: RLS; tulis data hanya admin (`app_metadata.role`) — target dengan aal2, belum berlaku di versi ini, lihat Keputusan 2026-12-16 butir 1; bucket hanya JPEG maks 2 MB; security headers.
- Hosting Netlify (CLI). Edge function `/mobil/:id` untuk pratinjau WA.
- Pengaturan publik di `public/config.js`.

## Keputusan
Format: tanggal, keputusan, alasan.

### 2026-12-15
1. **CSS dan JS dipisah ke `public/css/` dan `public/js/`** (bukan inline seperti referensi). Alasan: berkas yang sama dipakai oleh tiga halaman (beranda, detail, admin), dan CSP `script-src` tidak perlu `'unsafe-inline'`.
2. **Aset gambar di `public/aset/`; logo disalin dari `logo/`.** Alasan: folder publikasi Netlify hanya `public/`, sedangkan `logo/` tetap utuh sebagai sumber asli.
3. **Halaman detail berupa halaman penuh `detail.html?id=<id>`.** Alasan: mockup detail memang halaman penuh, dan rute `/mobil/:id` disiapkan untuk kartu pratinjau WhatsApp di tugas 7.
4. **Admin satu halaman `admin.html`** dengan keadaan belum-masuk / MFA / panel. Alasan: alurnya berurutan tanpa perpindahan halaman, sehingga sesi dan kode MFA tidak hilang di tengah jalan.
5. **Kolom `merek` terpisah dari `nama`.** Alasan: filter merek di PRD butuh nilai yang bisa dicocokkan langsung, tanpa mengurai teks nama mobil.
6. **Kolom `foto` menyimpan path objek (mis. `uuid.jpg`), bukan URL penuh.** Alasan: ganti project atau domain Supabase tidak perlu migrasi data.
7. **Kontak disimpan di `public/config.js`: nomor WA berupa digit yang diawali `62` (bukan link), serta nama akun IG dan TikTok.** Alasan: data mentah mudah diperbarui, sedangkan link `wa.me` dan URL profil dirakit oleh kode.
8. **RLS: baca publik, tulis hanya admin dengan `app_metadata.role` dan aal2; bucket `foto` bersifat publik.** Alasan: foto harus tampil di beranda tanpa autentikasi, jadi baca objek tidak perlu policy select untuk anon, sementara jalur tulis tetap tertutup.

### 2026-12-16
1. **Gerbang halaman admin di 2a hanya memeriksa peran (`app_metadata.role`), belum aal2.** Alasan: belum ada faktor authenticator terdaftar, sehingga aal2 tidak mungkin dicapai; dan gerbang tampilan bukan batas keamanan — batasnya RLS. Konsekuensinya dinyatakan terang: selama gerbang ini berlaku, kata sandi saja cukup untuk menulis data, dan penguncian sesungguhnya bergantung pada aturan RLS.
2. **Peran hanya dibaca dari `app_metadata`, tidak pernah dari `user_metadata`.** Alasan: `user_metadata` dapat diubah oleh pemilik akun sendiri sehingga tidak sah untuk otorisasi.
3. **Pesan galat login seragam**, termasuk `email_not_confirmed` yang diperlakukan sama dengan kredensial salah. Alasan: tidak membocorkan status akun kepada penebak.
4. **Logout memakai lingkup global** sehingga mencabut sesi akun di semua perangkat; penolakan akun non-admin memakai lingkup `local`. Alasan: logout adalah tindakan sadar pemilik akun dan perangkat yang hilang harus ikut terputus, sedangkan penolakan non-admin tidak boleh mengganggu sesi akun itu di perangkat lain.
5. **Tata letak halaman admin dua kolom hanya dipakai di atas 900 px.** Alasan: pada 701–807 px kolom `1fr` tidak dapat menyusut di bawah min-content sehingga grid melebar ke 880 px dan kolom kanan keluar layar; `minmax(0, 1fr)` mencegah grid melebihi viewport dan breakpoint 900 px memberi ruang sebelum dua kolom dipakai. Terbukti di browser pada 320–1280 px: tanpa pemotongan, tanpa scroll horizontal.

### Struktur `public/`
Folder publikasi Netlify adalah `public/`, jadi semua tautan di HTML memakai path root-relative (`/css/...`, `/aset/...`).
- `index.html` — beranda: hero, daftar mobil, bagian "Baru diposting", langkah beli, lokasi.
- `detail.html` — detail satu mobil, dibuka sebagai `detail.html?id=<id>`.
- `admin.html` — satu halaman admin dengan keadaan belum-masuk, MFA, dan panel kelola stok.
- `404.html` — halaman tidak ditemukan.
- `robots.txt` — aturan crawler.
- `config.js` — pengaturan publik: `SUPABASE_URL`, `SUPABASE_KEY` (publishable), `KONTAK`, `SHOWROOM`.
- `aset/` — gambar dan logo yang tampil di halaman.
- `css/` — lembar gaya; `dasar.css` memuat token warna, huruf, reset, dan komponen dasar.
- `js/` — skrip per halaman dan pembantu bersama.
