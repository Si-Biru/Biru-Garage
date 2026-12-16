# Arsitektur
- HTML, CSS, JS statis di `public/` (tanpa framework). Data dan foto di Supabase (tabel `mobil`, bucket `foto`).
- Keamanan: RLS; tulis data hanya admin (`app_metadata.role`) dengan aal2; bucket hanya JPEG maks 2 MB; security headers.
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
