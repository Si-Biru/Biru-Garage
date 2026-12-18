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
1. **Gerbang halaman admin di 2a hanya memeriksa peran (`app_metadata.role`), belum aal2.** Alasan: Pada saat 2a (2026-12-16) belum ada faktor authenticator terdaftar, sehingga aal2 belum bisa dicapai. Sejak 2b (diuji 2026-12-17) dua faktor terdaftar, dan gerbang aal2 menunggu 2c. Gerbang tampilan bukan batas keamanan — batasnya RLS. Konsekuensinya dinyatakan terang: selama gerbang ini berlaku, kata sandi saja cukup untuk menulis data, dan penguncian sesungguhnya bergantung pada aturan RLS.
2. **Peran hanya dibaca dari `app_metadata`, tidak pernah dari `user_metadata`.** Alasan: `user_metadata` dapat diubah oleh pemilik akun sendiri sehingga tidak sah untuk otorisasi.
3. **Pesan galat login seragam**, termasuk `email_not_confirmed` yang diperlakukan sama dengan kredensial salah. Alasan: tidak membocorkan status akun kepada penebak.
4. **Logout memakai lingkup global** sehingga mencabut sesi akun di semua perangkat; penolakan akun non-admin memakai lingkup `local`. Alasan: logout adalah tindakan sadar pemilik akun dan perangkat yang hilang harus ikut terputus, sedangkan penolakan non-admin tidak boleh mengganggu sesi akun itu di perangkat lain.
5. **Tata letak halaman admin dua kolom hanya dipakai di atas 900 px.** Alasan: pada 701–807 px kolom `1fr` tidak dapat menyusut di bawah min-content sehingga grid melebar ke 880 px dan kolom kanan keluar layar; `minmax(0, 1fr)` mencegah grid melebihi viewport dan breakpoint 900 px memberi ruang sebelum dua kolom dipakai. Terbukti di browser pada 320–1280 px: tanpa pemotongan, tanpa scroll horizontal.
6. **Kode authenticator (2b) dipisah ke `public/js/mfa.js`.** `admin.js` mengatur perpindahan layar lalu mengikat `mfa.js` lewat `Mfa.pasang({ db, tampil })`; `mfa.js` mengurus daftar faktor, formulir daftar baru, verifikasi kode, pembatalan, dan salin rahasia. Alasan: `admin.js` tetap tipis untuk alur masuk/keluar, dan seluruh logika rahasia TOTP terkumpul di satu berkas yang bisa dibersihkan sekaligus.
7. **`#pemilih` disimpan untuk 2c.** Hanya `#daftar` yang ditambahkan ke `daftarLayar`; `#kode` dan `#pemilih` tidak disentuh. Alasan: 2b hanya mendaftarkan authenticator; login dengan kode 6 angka dan pemilihan faktor saat login menyusul di 2c.
8. **Hanya faktor belum terverifikasi yang bisa dibatalkan dari daftar.** Faktor aktif belum bisa dihapus dari halaman ini, dan `#catatan-faktor-aktif` menjelaskan hal itu. Alasan: `UnenrollFactor` menolak unenroll faktor terverifikasi di sesi aal1 (422 `insufficient_aal`, lihat butir 11); sesi aal2 hanya ada tepat setelah verifikasi, sehingga tombol hapus akan gagal di luar momen itu. Penghapusan faktor aktif ditunda ke 2c.
9. **Rahasia TOTP hanya hidup di DOM `#daftar`.** `faktorId` dan `namaAktif` disimpan di closure `mfa.js` (bukan global atau `data-*`), QR selalu data URI di `#qr.src`, `#rahasia` diisi lewat `textContent`, dan nama faktor dari server dirender dengan `createElement`/`textContent`. Rahasia dibersihkan saat berpindah layar selain `daftar`, setelah verifikasi sukses, saat `pagehide`; `pageshow` dengan `persisted` memuat ulang halaman. Alasan: rahasia TOTP tidak boleh tertinggal di atribut, penyimpanan, cookie, URL, atau Console.
10. **Gerbang aal2 belum dipasang di 2b.** Kata sandi saja masih cukup membuka panel admin, dan `supabase/03-aal2.sql` tetap belum dijalankan. Alasan: login dengan kode 6 angka baru dibuat di 2c; sampai itu ada, gerbang aal2 akan mengunci admin di luar panel. Batas keamanan tetap RLS berdasarkan peran `app_metadata.role`.
11. **Perilaku server MFA yang menjadi dasar keputusan 2b** — terbukti dari source supabase/auth `internal/api/mfa.go` (master, 2026-12-16), belum diuji di server proyek:
    - `validateFactors`: bila sudah ada faktor terverifikasi dan sesi bukan aal2 → 403 `insufficient_aal` "AAL2 required to enroll a new factor".
    - `UnenrollFactor`: faktor terverifikasi butuh aal2 → 422 `insufficient_aal`; faktor belum terverifikasi boleh di-unenroll di aal1.
    - Verifikasi TOTP memanggil `InvalidateSessionsWithAALLessThan(AAL2)` (sesi aal1 lain berakhir) dan `DeleteUnverifiedFactors` (faktor TOTP belum terverifikasi terhapus otomatis setelah verifikasi sukses).
    - Cek nama bentrok membandingkan semua faktor (termasuk yang belum terverifikasi) dan case-sensitive.
    - Faktor belum terverifikasi kedaluwarsa otomatis (default `FactorExpiryDuration` 300 detik); `DeleteExpiredFactors` juga dipanggil saat enroll.
    - `MaxEnrolledFactors` default 10, `MaxVerifiedFactors` default 10.
    - Kode galat: `mfa_verification_failed` (422), `mfa_challenge_expired`, `mfa_factor_not_found`, `mfa_factor_name_conflict`, `insufficient_aal` (403 enroll / 422 unenroll), `too_many_enrolled_mfa_factors` (422), `mfa_ip_address_mismatch` (422), `mfa_verification_rejected` (403), `mfa_totp_enroll_disabled` / `mfa_totp_verify_disabled`, `over_request_rate_limit` (429), `AuthSessionMissingError`/401/`session_not_found`. Semuanya dipetakan di `pesanGalatMfa` (`public/js/dasar.js`); pesan mentah Supabase tidak pernah masuk DOM.

### 2026-12-18
1. **Gerbang aal2 di halaman admin adalah gerbang tampilan, bukan batas keamanan data.** Setelah login kata sandi, `admin.js` memanggil `getAuthenticatorAssuranceLevel()`. Bila `currentLevel = aal1` dan `nextLevel = aal2`, pengguna diarahkan ke `#pemilih` (bila faktor terverifikasi lebih dari satu) atau `#kode` (satu faktor); kode diverifikasi dengan `challengeAndVerify({ factorId, code })`, lalu level diperiksa ULANG. Panel `#panel` hanya tampil bila `currentLevel === "aal2"`; `nextLevel` hanya penentu apakah tantangan perlu ditampilkan, bukan bukti aal2. Admin tanpa faktor terverifikasi diarahkan ke `#daftar` mode bootstrap. Batas keamanan data tetap RLS; `supabase/03-aal2.sql` belum dijalankan. Peran hanya dari `app_metadata`.
2. **Tantangan kode dipisah ke `public/js/aal2.js` (berkas baru, dimuat setelah `mfa.js`, sebelum `admin.js`).** `aal2.js` mengurus daftar faktor, `#pemilih`, `#kode`, `challengeAndVerify`, dan pembersihan tantangan; `admin.js` tetap memutuskan layar dan memeriksa ulang level. Alasan: alur kode terisolasi dan bisa dibersihkan sekaligus tanpa menggemukkan `admin.js`.
3. **Bootstrap `#daftar` dua tahap dan tombol `#tambah-perangkat`.** `#tahap-nama` (form nama perangkat) tampil lebih dulu, lalu `#tahap-qr` (QR, kode manual, form kode, tombol batal). Di `#panel` form nama tidak lagi tampil; tombol `#tambah-perangkat` membuka mode "tambah". Alasan: pendaftaran dari panel dan bootstrap memakai alur yang sama tanpa menumpuk dua form di panel.
4. **Race dijaga dengan nomor urut.** `urutanPeriksa` di `admin.js` menolak respons level basi setelah `keluar()`, `sesiTurun()`, `SIGNED_OUT`, dan setelah `await Aal2.mulaiTantangan()`; `urutanMuat` di `aal2.js` menolak respons daftar faktor lama; `mintaPanel(pesanGagal)` memakai nomor urut sendiri. Event auth `TOKEN_REFRESHED`/`USER_UPDATED`/`SIGNED_IN` tidak mereset `#kode`/`#pemilih`/`#daftar` atau menghapus input/QR di tengah proses. Alasan: respons lambat tidak boleh menutup panel atau menimpa layar yang lebih baru.
5. **Hapus faktor terverifikasi hanya dirender di `#panel` saat level `aal2` dan jumlah faktor terverifikasi lebih dari satu.** Konfirmasi memakai `window.confirm`. Bila berhasil, kode memanggil `signOut({ scope: "local" })` lalu kembali ke `#masuk` dengan pesan "Authenticator sudah dihapus. Masuk lagi dengan kata sandi dan kode dari authenticator yang tersisa."; bila level bukan aal2 saat tombol diklik, tidak ada permintaan. Larangan menghapus faktor aktif terakhir adalah ATURAN KLIEN (tombol tidak dirender dan ada catatan), bukan klaim bahwa server menolaknya. Logout sengaja lokal karena efek `DowngradeSessionsToAAL1` pada token klien belum diverifikasi.
6. **Pesan galat MFA memakai `pesanGalatMfa(error, konteks)` di `dasar.js` dengan konteks `"masuk"`, `"panel"`, atau kosong.** Pesan mentah Supabase tidak pernah tampil di DOM. `insufficient_aal` diseragamkan menjadi "Sesi belum terverifikasi dua langkah. Masuk lagi dengan kata sandi dan kode 6 angka, lalu coba lagi." `mfa_factor_not_found` di layar kode memuat ulang daftar faktor; kegagalan jaringan tidak ditimpa pesan faktor hilang. Nama bentrok berbunyi "Nama perangkat sudah dipakai. Pilih nama lain."
7. **QR dan rahasia TOTP tetap di jalur aman.** QR hanya lewat `<img src>` berupa data URI (`data:image/...`), tidak pernah `innerHTML`; rahasia TOTP hanya di `#rahasia` selama pendaftaran; tidak ada console/storage/cookie/URL. Tidak ada library baru.
8. **Perilaku server yang menjadi dasar keputusan 2c berasal dari source `supabase/auth`, belum diuji di server proyek:** unenroll faktor terverifikasi butuh aal2, dan setelah unenroll ada efek `DowngradeSessionsToAAL1`. Karena itu alur hapus faktor memakai `signOut` lokal setelah sukses dan belum bergantung pada efek tersebut.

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
