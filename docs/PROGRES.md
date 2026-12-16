# Progres
## Berikutnya (urut)
- [x] 1. Kerangka `public/` dan database Supabase (SQL), plus panduan pasang
- [ ] 2. Login admin + authenticator
- [ ] 3. Admin: kelola mobil dan foto
- [ ] 4. Beranda sesuai mockup
- [ ] 5. Cari dan filter
- [ ] 6. Detail, galeri, pesan WA
- [ ] 7. Pratinjau /mobil/:id dan security headers
- [ ] 8. Hosting dan uji di HP serta desktop
## Selesai
- 2026-12-15: kerangka `public/` (index.html, 404.html, robots.txt, config.js, css/dasar.css, aset/), `netlify.toml`, tiga berkas SQL di `supabase/`, dan `docs/PASANG.md`.
- `supabase/03-aal2.sql` sengaja belum dijalankan. Menunggu authenticator admin terdaftar di tugas 2.
- 2026-12-15: verifikasi visual lewat browser sungguhan pada `public/` yang disajikan server statis Python. Beranda `/`: 7 request, 0 gagal, 0 pesan Console. `/404.html`: 0 pesan Console. Lebar 360px: `scrollWidth` = `clientWidth` = 360 (tanpa scroll horizontal), padding `.wadah` 16px. Lebar 1280px: `scrollWidth` = `clientWidth` = 1280 (tanpa scroll horizontal), padding `.wadah` 64px. Font Archivo dan Manrope termuat (`document.fonts.check` = `true`).
- Masih tertunda: (a) SQL belum dijalankan ke database karena belum ada project Supabase; (b) header keamanan (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) belum terbukti karena Node.js belum terpasang sehingga `netlify-cli dev` tidak bisa dipakai — baru terbukti saat deploy/pratinjau Netlify; (c) cincin fokus `:focus-visible` belum diuji dengan tombol Tab.
