# Uji tugas 3b dengan Supabase asli

Dokumen ini untuk pemilik. Tugas 3b (panel admin mengelola foto mobil: pilih, validasi, perkecil, unggah, urutkan, hapus) sudah selesai di kode dan lulus uji tiruan (SDK tiruan, Chrome headless), serta sudah diuji pemilik dengan Supabase asli pada 2026-12-21 (sebagian butir belum diuji; lihat bagian **Hasil uji pemilik** di bawah). Dua blok Console di bawah menguji apakah bucket `foto` benar-benar mengizinkan unggah/baca/hapus dari sesi aal2 dan menolak unggah dari sesi aal1. Uji antarmuka di sesi aal2 dilakukan lebih dulu, lalu satu pemeriksaan unggah ditolak di sesi aal1.

## Peringatan penting

- **Jangan isi kode 6 angka di jendela `aal1`.** Jendela privat harus berhenti di layar kode atau layar pemilih perangkat. Begitu kode dimasukkan, sesi naik ke aal2 dan uji penolakan aal1 tidak berlaku lagi. Blok AAL1 juga membatalkan diri bila jendela itu ternyata sudah aal2.
- **Hanya objek berawalan `uji-` yang disentuh blok Console.** Blok AAL2 membuat satu objek kecil `uji-3b-...jpg` di bucket `foto`, membacanya, lalu menghapusnya. Blok AAL1 hanya mencoba mengunggah `uji-3b-...jpg`; bila server keliru mengizinkan, blok itu langsung mencoba menghapus objek yang baru dibuatnya sendiri.
- Blok hanya mengirim `fetch` ke alamat proyek Supabase (`SUPABASE_URL` dari `config.js`) dengan path `/storage/v1/object/foto/uji-...jpg`. Alamat lain tidak dihubungi.
- Blok tidak mencetak token, kunci, atau isi sesi. Token hanya dikirim lewat header `Authorization: Bearer ...`. Jangan menyalin nilai dari Application > Local Storage ke mana pun.
- Bucket `foto` bersifat publik: objek uji **sempat bisa dibaca publik** beberapa saat sampai dihapus. Objek uji hanya berisi gambar kotak kecil (dummy), bukan foto asli. Saat uji antarmuka, pakai foto dummy atau foto yang tidak memuat data pribadi.
- Salin-tempel **satu blok utuh** ke Console (F12 > Console) di halaman admin proyek. Jangan dijalankan di halaman lain.
- Bila blok berhenti dengan `UJI-BATAL`, jangan paksa; catat pesannya dan laporkan.
- Baris mobil uji diberi nama berawalan `UJI-3B-` (mis. `UJI-3B-...`). Tabel `mobil` terbaca publik lewat policy "semua bisa lihat", jadi isinya hanya teks dummy. Hapus di akhir dan pastikan tidak ada sisa.

## Urutan menjalankan

1. **Jendela utama (AAL2) — uji antarmuka.** Buka halaman admin, masuk dengan email + kata sandi, lalu masukkan kode 6 angka sampai panel `#panel` terbuka. Ikuti langkah **Uji antarmuka di aal2** di bawah dan catat hasilnya.
2. **Jendela utama (AAL2) — Blok 1.** Masih di jendela yang sama, jalankan **Blok 1 (AAL2)**. Catat semua baris output `UJI-3B-AAL2 ...`, termasuk `nama=uji-...jpg` untuk berjaga-jaga bila perlu dibersihkan manual.
3. **Jendela privat (AAL1).** Buka jendela privat/incognito baru, buka halaman admin, masuk dengan email + kata sandi. **Berhenti di layar `#kode` atau `#pemilih` — jangan isi kode.** Jalankan **Blok 2 (AAL1)**. Catat semua baris output `UJI-3B-AAL1 ...`.
4. **Tutup jendela privat** tanpa mengisi kode.
5. **Bersihkan.** Kembali ke jendela utama (AAL2). Pastikan baris uji `UJI-3B-...` sudah dihapus lewat tombol Hapus di panel (foto ikut terhapus). Periksa bucket `foto` di menu Storage Supabase dan pastikan tidak ada objek uji tersisa. Bila ada, ikuti bagian **Membersihkan lewat menu Storage Supabase** di bawah.

## Uji antarmuka di aal2

Lakukan di jendela utama yang panelnya sudah terbuka (level aal2). Siapkan 2–3 foto dummy: satu JPG berukuran besar (mis. 2400×1600), satu JPG kecil, dan satu PNG. Jangan pakai foto asli berisi data pribadi.

1. **Tambah mobil uji.** Tekan **Tambah mobil**, isi data dummy (nama diawali `UJI-3B-`, merek `Uji`, tahun `2020`, harga `1`, km `0`, transmisi, bahan bakar, status jual), lalu pilih foto-foto tadi di **Foto mobil**.
   - Hasil yang diharapkan: pratinjau muncul; foto pertama berlabel **Sampul · Foto 1**; tombol urut maju/mundur menukar posisi; tombol **Hapus** membuang satu pratinjau; status kecil menampilkan jumlah foto ditambahkan.
   - Coba juga memilih berkas bukan gambar yang namanya diberi akhiran `.jpg` (mis. berkas teks/ZIP disalin menjadi `.jpg`): harus ditolak dengan pesan **"Hanya foto JPG atau PNG yang didukung."** yang tampil tepat di bawah input foto, dan pratinjau tidak bertambah.
   - Coba pilih lebih dari 30 foto sekaligus: harus ditolak dengan pesan **"Maksimal 30 foto per mobil. Hapus sebagian foto dulu."** di bawah input foto.
2. **Uji gagal di tengah?** Tidak wajib. Cukup pastikan saat menekan **Simpan**, kontrol terkunci dan status menampilkan **"Mengunggah foto 1 dari n…"** sampai **"Mengunggah foto n dari n…"**, lalu muncul **"Mobil disimpan."** dan form tertutup.
3. **Periksa hasil di daftar dan Storage.**
   - Kartu mobil uji di daftar menampilkan jumlah foto (mis. `3 foto`).
   - Tekan **Edit** pada mobil uji: foto lama muncul berurutan; foto pertama berlabel sampul.
   - Buka **Supabase > Storage > bucket `foto`**: objek baru bernama UUID berakhiran `.jpg` (bukan nama berkas asli seperti `RAHASIA...jpg`).
   - Opsional bila bisa diperiksa: ukuran tiap objek ≤ 2 MB, sisi terpanjang gambar ≤ 1200 px, dan metadata EXIF/GPS tidak ada.
4. **Ubah foto.** Di form Edit: tukar urutan salah satu foto, hapus satu foto lama (objek di Storage belum boleh hilang saat itu; baru dihapus setelah simpan), tambah satu foto baru, jadikan foto baru sebagai sampul, lalu **Simpan**.
   - Hasil yang diharapkan: **"Mobil disimpan."**, urutan di daftar/edit sesuai, objek foto lama yang dibuang hilang dari Storage setelah simpan, foto lama yang dipertahankan dan foto baru tetap ada.
5. **Hapus mobil uji.** Tekan **Hapus** pada kartu mobil uji, lalu **Batal** di konfirmasi lebih dulu: mobil dan fotonya harus tetap utuh. Tekan **Hapus** lagi dan setujui konfirmasi: **"Mobil dihapus."**, baris hilang dari daftar, dan semua objek fotonya hilang dari Storage.
6. **Cek Console** selama langkah 1–5: tidak boleh ada pesan galat merah dari halaman.

## Yang diharapkan

| Blok / langkah | Diharapkan | Arti bila berbeda |
| --- | --- | --- |
| UI aal2: pilih foto | Pratinjau tampil, sampul = foto pertama, berkas palsu ditolak, >30 ditolak | Bila pratinjau tidak muncul atau galat lain: catat pesan di layar dan Console. |
| UI aal2: simpan | Progres `Mengunggah foto i dari n…`, lalu `Mobil disimpan.`; kartu menampilkan jumlah foto | Bila gagal: catat status/pesan yang tampil. Bila ada objek yatim di Storage, catat namanya. |
| UI aal2: objek Storage | Nama UUID `.jpg`, ≤ 2 MB, sisi terpanjang ≤ 1200 px, tanpa EXIF/GPS | Bila nama memuat nama berkas asli atau objek > 2 MB: laporkan segera. |
| UI aal2: ubah foto | Foto lama yang dibuang terhapus setelah simpan; foto lain tetap | Bila foto lama terhapus sebelum simpan atau tidak terhapus: laporkan. |
| UI aal2: hapus mobil | Batal tidak menghapus apa pun; setuju menghapus baris dan semua fotonya | Bila foto hilang padahal batal, atau objek tersisa setelah setuju: laporkan. |
| AAL2 unggah | `status=200 key=foto/uji-...jpg` | Bila galat/401/403/413: catat `status`, `kode`, `pesan`; unggah foto belum bisa dipakai di sesi aal2. |
| AAL2 baca | `status=200 ukuran=<sama> cocok=true` | Bila berbeda: catat nilai yang terlihat. |
| AAL2 hapus | `status=200` | Bila gagal: catat `status`/`kode`/`pesan` lalu hapus objek lewat menu Storage. |
| AAL2 cek akhir | `status=404` (objek sudah tidak ada) | Bila masih `status=200` segera sesudah hapus: bisa jadi salinan cache (foto diunggah dengan `cacheControl` satu tahun); cek beberapa menit kemudian dan menu Storage sebelum menghapus manual. Pengamatan pemilik 2026-12-21: cek langsung 200, beberapa menit kemudian objek tidak ada dan URL publik 404 NoSuchKey. |
| AAL1 unggah | Ditolak: `status=403` (kode `42501` bila ada) atau pesan RLS | Bila `status=200`/`201`: RLS TIDAK menahan unggah aal1. Blok akan mencoba menghapus objek itu sendiri; tetap tutup jendela privat, bersihkan objek uji lewat menu Storage, dan laporkan segera. |

Catatan: bila sesi aal1 ditolak, blok mencetak `status=403 kode=... pesan="..."` (pesan server dipotong 200 karakter, tanpa token). Bentuk persis penolakan bucket belum terverifikasi di proyek ini; catat apa adanya.

## Blok 1 — AAL2 (jendela utama, panel terbuka)

```js
(async () => {
  const urlDasar = String(typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "").replace(/\/+$/, "");
  if (!/^https:\/\/[^/]+/.test(urlDasar)) {
    console.log("UJI-BATAL: SUPABASE_URL tidak terbaca. Buka halaman admin proyek ini.");
    return;
  }
  function ambilToken() {
    const grup = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (!k.startsWith("sb-") || k.indexOf("-auth-token") === -1) continue;
      const m = k.match(/^(.*-auth-token)(?:\.(\d+))?$/);
      if (!m) continue;
      (grup[m[1]] = grup[m[1]] || []).push({ urut: m[2] ? Number(m[2]) : 0, nilai: localStorage.getItem(k) || "" });
    }
    for (const awal of Object.keys(grup)) {
      const bagian = grup[awal].sort((a, b) => a.urut - b.urut);
      const teks = bagian.length === 1 && bagian[0].urut === 0 ? bagian[0].nilai : bagian.map(b => b.nilai).join("");
      try {
        const sesi = JSON.parse(teks);
        if (sesi && typeof sesi.access_token === "string" && sesi.access_token) return sesi.access_token;
      } catch (e) {}
    }
    return null;
  }
  function bacaJwt(token) {
    const bagian = String(token).split(".");
    if (bagian.length < 2) return null;
    const b64 = bagian[1].replace(/-/g, "+").replace(/_/g, "/");
    const biner = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bita = Uint8Array.from(biner, c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bita));
  }
  function pendek(teks, batas) {
    const s = String(teks == null ? "" : teks).replace(/\s+/g, " ").trim();
    return s.length > batas ? s.slice(0, batas) + "..." : s;
  }
  function ringkas(h) {
    if (h.status === 0) return "status=0 (jaringan gagal)";
    if (h.status >= 200 && h.status < 300) {
      if (h.data && (h.data.Key || h.data.key)) return "status=" + h.status + " key=" + pendek(h.data.Key || h.data.key, 80);
      if (h.data && h.data.message) return "status=" + h.status + " pesan=\"" + pendek(h.data.message, 120) + "\"";
      return "status=" + h.status;
    }
    if (h.data && typeof h.data === "object") {
      const kode = h.data.code || h.data.statusCode || "";
      const pesan = h.data.message || h.data.error_description || h.data.error || "";
      return "status=" + h.status + (kode ? " kode=" + pendek(kode, 30) : "") + " pesan=\"" + pendek(pesan || "tanpa pesan", 200) + "\"";
    }
    return "status=" + h.status + " (isi bukan JSON)";
  }
  async function panggil(metode, nama, isi, tipeIsi, token) {
    if (!/^uji-[A-Za-z0-9._-]+\.jpg$/.test(nama)) throw new Error("nama objek uji tidak sah");
    const alamat = urlDasar + "/storage/v1/object/foto/" + nama;
    const header = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + token, "Accept": "application/json" };
    const opsi = { method: metode, headers: header };
    if (isi !== undefined) {
      header["Content-Type"] = tipeIsi || "application/octet-stream";
      opsi.body = isi;
    }
    try {
      const r = await fetch(alamat, opsi);
      const buf = await r.arrayBuffer();
      const bita = new Uint8Array(buf);
      let data = null;
      if (bita.length > 0 && bita.length < 8192) {
        try { data = JSON.parse(new TextDecoder().decode(bita)); } catch (e) { data = null; }
      }
      return { status: r.status, ukuran: bita.length, data: data, bita: bita };
    } catch (e) {
      return { status: 0, ukuran: 0, data: null, bita: new Uint8Array(0) };
    }
  }
  function jpegUji() {
    return new Promise(resolve => {
      try {
        const c = document.createElement("canvas");
        c.width = 8;
        c.height = 8;
        const ctx = c.getContext("2d");
        if (!ctx) { resolve(null); return; }
        ctx.fillStyle = "#3366cc";
        ctx.fillRect(0, 0, 8, 8);
        c.toBlob(b => resolve(b), "image/jpeg", 0.8);
      } catch (e) { resolve(null); }
    });
  }

  const token = ambilToken();
  if (!token) { console.log("UJI-BATAL: tidak ada sesi di jendela ini. Masuk dulu sampai panel tampil."); return; }
  let klaim = null;
  try { klaim = bacaJwt(token); } catch (e) { klaim = null; }
  if (!klaim) { console.log("UJI-BATAL: token sesi tidak bisa dibaca. Muat ulang halaman lalu masuk lagi."); return; }
  const aal = klaim.aal === "aal2" ? "aal2" : "aal1";
  const peran = klaim.app_metadata && klaim.app_metadata.role;
  if (aal !== "aal2" || peran !== "admin") {
    console.log("UJI-BATAL: blok AAL2 harus di jendela utama yang panelnya terbuka. Terbaca level=" + aal + " peran=" + pendek(peran || "-", 20) + ".");
    return;
  }

  const blob = await jpegUji();
  if (!blob || blob.size === 0) { console.log("UJI-BATAL: gagal membuat gambar JPEG uji."); return; }
  const nama = "uji-3b-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10) + ".jpg";
  console.log("UJI-3B-AAL2 level=" + aal + " siap; hanya menyentuh /storage/v1/object/foto/" + nama);
  console.log("UJI-3B-AAL2 nama=" + nama + " (catat untuk pembersihan bila perlu)");

  const b1 = await panggil("POST", nama, blob, "image/jpeg", token);
  console.log("UJI-3B-AAL2 unggah: " + ringkas(b1) + " ukuran=" + blob.size);
  if (b1.status < 200 || b1.status >= 300) {
    console.log("UJI-3B-AAL2: unggah gagal; baca/hapus tidak dilanjutkan. Bila ragu, cek Storage > foto untuk objek " + nama + ".");
    return;
  }

  const b2 = await panggil("GET", nama, undefined, "", token);
  const cocok = b2.status === 200 && b2.ukuran === blob.size &&
    b2.bita[0] === 0xFF && b2.bita[1] === 0xD8 && b2.bita[2] === 0xFF;
  console.log("UJI-3B-AAL2 baca: status=" + b2.status + " ukuran=" + b2.ukuran + " cocok=" + cocok);

  const b3 = await panggil("DELETE", nama, undefined, "", token);
  console.log("UJI-3B-AAL2 hapus: " + ringkas(b3));
  if (b3.status < 200 || b3.status >= 300) {
    console.log("UJI-PERINGATAN: hapus otomatis gagal. Hapus objek " + nama + " lewat Supabase > Storage > bucket foto.");
  }

  const b4 = await panggil("GET", nama, undefined, "", token);
  console.log("UJI-3B-AAL2 cek akhir: " + ringkas(b4) + " (harap 404; objek sudah tidak ada)");
  if (b4.status >= 200 && b4.status < 300) {
    console.log("UJI-PERINGATAN: objek " + nama + " masih bisa dibaca. Hapus lewat Supabase > Storage > bucket foto.");
  }
  console.log("UJI-3B-AAL2 SELESAI. Lanjut: buka jendela privat, login dengan kata sandi sampai layar kode/pemilih, JANGAN isi kode, lalu jalankan Blok 2 (AAL1) di sana.");
})();
```

## Blok 2 — AAL1 (jendela privat, berhenti di layar kode, JANGAN isi kode)

```js
(async () => {
  const urlDasar = String(typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "").replace(/\/+$/, "");
  if (!/^https:\/\/[^/]+/.test(urlDasar)) {
    console.log("UJI-BATAL: SUPABASE_URL tidak terbaca. Buka halaman admin proyek ini.");
    return;
  }
  function ambilToken() {
    const grup = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (!k.startsWith("sb-") || k.indexOf("-auth-token") === -1) continue;
      const m = k.match(/^(.*-auth-token)(?:\.(\d+))?$/);
      if (!m) continue;
      (grup[m[1]] = grup[m[1]] || []).push({ urut: m[2] ? Number(m[2]) : 0, nilai: localStorage.getItem(k) || "" });
    }
    for (const awal of Object.keys(grup)) {
      const bagian = grup[awal].sort((a, b) => a.urut - b.urut);
      const teks = bagian.length === 1 && bagian[0].urut === 0 ? bagian[0].nilai : bagian.map(b => b.nilai).join("");
      try {
        const sesi = JSON.parse(teks);
        if (sesi && typeof sesi.access_token === "string" && sesi.access_token) return sesi.access_token;
      } catch (e) {}
    }
    return null;
  }
  function bacaJwt(token) {
    const bagian = String(token).split(".");
    if (bagian.length < 2) return null;
    const b64 = bagian[1].replace(/-/g, "+").replace(/_/g, "/");
    const biner = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bita = Uint8Array.from(biner, c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bita));
  }
  function pendek(teks, batas) {
    const s = String(teks == null ? "" : teks).replace(/\s+/g, " ").trim();
    return s.length > batas ? s.slice(0, batas) + "..." : s;
  }
  function ringkas(h) {
    if (h.status === 0) return "status=0 (jaringan gagal)";
    if (h.status >= 200 && h.status < 300) {
      if (h.data && (h.data.Key || h.data.key)) return "status=" + h.status + " key=" + pendek(h.data.Key || h.data.key, 80);
      if (h.data && h.data.message) return "status=" + h.status + " pesan=\"" + pendek(h.data.message, 120) + "\"";
      return "status=" + h.status;
    }
    if (h.data && typeof h.data === "object") {
      const kode = h.data.code || h.data.statusCode || "";
      const pesan = h.data.message || h.data.error_description || h.data.error || "";
      return "status=" + h.status + (kode ? " kode=" + pendek(kode, 30) : "") + " pesan=\"" + pendek(pesan || "tanpa pesan", 200) + "\"";
    }
    return "status=" + h.status + " (isi bukan JSON)";
  }
  async function panggil(metode, nama, isi, tipeIsi, token) {
    if (!/^uji-[A-Za-z0-9._-]+\.jpg$/.test(nama)) throw new Error("nama objek uji tidak sah");
    const alamat = urlDasar + "/storage/v1/object/foto/" + nama;
    const header = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + token, "Accept": "application/json" };
    const opsi = { method: metode, headers: header };
    if (isi !== undefined) {
      header["Content-Type"] = tipeIsi || "application/octet-stream";
      opsi.body = isi;
    }
    try {
      const r = await fetch(alamat, opsi);
      const buf = await r.arrayBuffer();
      const bita = new Uint8Array(buf);
      let data = null;
      if (bita.length > 0 && bita.length < 8192) {
        try { data = JSON.parse(new TextDecoder().decode(bita)); } catch (e) { data = null; }
      }
      return { status: r.status, ukuran: bita.length, data: data, bita: bita };
    } catch (e) {
      return { status: 0, ukuran: 0, data: null, bita: new Uint8Array(0) };
    }
  }
  function jpegUji() {
    return new Promise(resolve => {
      try {
        const c = document.createElement("canvas");
        c.width = 8;
        c.height = 8;
        const ctx = c.getContext("2d");
        if (!ctx) { resolve(null); return; }
        ctx.fillStyle = "#3366cc";
        ctx.fillRect(0, 0, 8, 8);
        c.toBlob(b => resolve(b), "image/jpeg", 0.8);
      } catch (e) { resolve(null); }
    });
  }

  const token = ambilToken();
  if (!token) { console.log("UJI-BATAL: tidak ada sesi di jendela ini. Masuk dengan email dan kata sandi dulu sampai layar kode."); return; }
  let klaim = null;
  try { klaim = bacaJwt(token); } catch (e) { klaim = null; }
  if (!klaim) { console.log("UJI-BATAL: token sesi tidak bisa dibaca."); return; }
  const aal = klaim.aal === "aal2" ? "aal2" : "aal1";
  const peran = klaim.app_metadata && klaim.app_metadata.role;
  if (aal === "aal2") {
    console.log("UJI-BATAL: jendela ini sudah aal2. Blok AAL1 harus di jendela privat yang berhenti di layar kode; JANGAN isi kode di jendela itu.");
    return;
  }
  if (peran !== "admin") {
    console.log("UJI-BATAL: peran terbaca " + pendek(peran || "-", 20) + ", bukan admin. Uji ini butuh akun admin di level aal1.");
    return;
  }

  const blob = await jpegUji();
  if (!blob || blob.size === 0) { console.log("UJI-BATAL: gagal membuat gambar JPEG uji."); return; }
  const nama = "uji-3b-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10) + ".jpg";
  console.log("UJI-3B-AAL1 level=" + aal + " peran=admin; hanya mencoba unggah /storage/v1/object/foto/" + nama);

  const b1 = await panggil("POST", nama, blob, "image/jpeg", token);
  console.log("UJI-3B-AAL1 unggah: " + ringkas(b1));
  if (b1.status >= 200 && b1.status < 300) {
    console.log("UJI-PERINGATAN: unggah aal1 TIDAK ditolak. RLS bucket tidak menahan sesi aal1; laporkan segera.");
    const b2 = await panggil("DELETE", nama, undefined, "", token);
    console.log("UJI-3B-AAL1 bersih-bersih objek sendiri: " + ringkas(b2));
    if (b2.status < 200 || b2.status >= 300) {
      console.log("UJI-PERINGATAN: hapus objek " + nama + " gagal. Hapus manual lewat Supabase > Storage > bucket foto.");
    }
  }
  console.log("UJI-3B-AAL1 SELESAI. Tutup jendela privat ini tanpa mengisi kode, lalu cek Storage > foto di jendela utama (aal2).");
})();
```

## Membersihkan lewat menu Storage Supabase

Blok AAL2 sudah menghapus objek ujinya sendiri. Bila ada yang tertinggal (mis. hapus otomatis gagal atau blok dihentikan di tengah), bersihkan tanpa menjalankan SQL:

1. Buka dashboard Supabase proyek ini, pilih **Storage** di sidebar kiri, lalu buka bucket **`foto`**.
2. Cari objek dengan nama yang tercetak di baris `UJI-3B-AAL2 nama=uji-...jpg` atau `UJI-3B-AAL1 ... /storage/v1/object/foto/uji-...jpg`. Objek uji selalu berawalan `uji-`.
3. Pilih objek itu (centang atau buka menu tiga titik di barisnya), pilih **Delete** / **Hapus**, lalu konfirmasi.
4. Muat ulang daftar bucket dan pastikan objek `uji-3b-...` yang tadi dicatat sudah tidak ada. Jangan menghapus objek lain yang tidak berawalan `uji-` kecuali objek UUID milik mobil uji `UJI-3B-...` yang memang ingin dibuang (nama path-nya tercatat di kolom `foto` baris mobil uji itu).
5. Bila mobil uji `UJI-3B-...` masih ada di daftar admin (mis. uji hapus dilewati), hapus lewat tombol **Hapus** di panel admin; fotonya ikut terhapus. Bila perlu lewat database, buka **Table Editor > `mobil`**, saring `nama` berawalan `UJI-3B-`, lalu hapus barisnya.

## Hasil uji pemilik (2026-12-21)

Sudah diuji pemilik dengan Supabase asli:

- Antarmuka aal2: tambah mobil dengan foto berhasil (objek bernama acak di bucket, kartu "1 foto"); pratinjau muncul di form Edit dan berlabel sampul; ubah dengan menambah foto dan menghapus foto lama berhasil (objek lama hilang, objek baru ada); hapus mobil: batal di konfirmasi berhasil (kartu tetap ada, bucket tidak berubah), hapus sungguhan berhasil (bucket kosong); urutan foto dengan tombol maju/mundur berhasil (label sampul berpindah, urutan tersimpan saat Edit dibuka lagi); foto vertikal dari HP berhasil (pratinjau tegak; ukuran objek di Storage tidak diperiksa).
- Berkas teks yang diganti nama `.jpg` ditolak lewat isinya dengan pesan **"Hanya foto JPG atau PNG yang didukung."** dan tidak menambah kartu pratinjau. Uji ulang 2026-12-21 dengan muat ulang paksa dan aset `?v=3b2`: pada form yang tergulir ke bagian foto, pesan merah tampil tepat di bawah input foto dan terlihat tanpa menggulir ke atas. Percobaan pertama pesan tampil di atas panel; penyebab belum dipastikan (dugaan: cache aset lama).
- Blok AAL2: unggah status=200 (762 byte), baca status=200 `cocok=true`, hapus status=200 "Successfully deleted"; cek langsung sesudah hapus status=200 (diharapkan 404), beberapa menit kemudian objek tidak ada di menu Storage dan URL publik mengembalikan 404 NoSuchKey. Penyebab status=200 sesaat belum diketahui; dicatat sebagai pengamatan tanpa menyimpulkan (dugaan: cache/konsistensi). Foto diunggah dengan `cacheControl` satu tahun sehingga foto yang sudah dihapus bisa tetap terbuka sesaat.
- Blok AAL1 (jendela privat di layar pilih authenticator, kode tidak diisi): unggah status=400 kode=AccessDenied "new row violates row-level security policy"; tidak ada objek tersisa.

Belum diuji pemilik: PDF yang diganti nama menjadi `.jpg`, batas 30 foto, dan foto besar (perkecilan lebih dari satu tahap). Belum diverifikasi teknis: CSP Netlify, bfcache, pembaca layar, dan pembersihan best-effort saat storage benar-benar gagal.

## Hasil untuk dilaporkan

Salin baris `UJI-3B-...` yang muncul di Console (aman: tidak ada token di dalamnya). Laporkan juga:

- hasil tiap langkah **Uji antarmuka di aal2** (termasuk jumlah foto, nama objek UUID di Storage, dan apakah foto lama terhapus setelah simpan);
- apakah layar kode/pemilih tampil di jendela privat dan levelnya `aal1`;
- hasil tiap baris sesuai tabel di atas;
- apa pun yang berbeda dari harapan, termasuk sisa objek `uji-...` atau baris `UJI-3B-...`.

Kode 3b sudah lulus uji tiruan dan sudah diuji pemilik dengan Supabase asli (sebagian butir belum diuji, lihat bagian Hasil uji pemilik). Butir 3b sudah dicentang `[x]` di `docs/PROGRES.md` dan `docs/PASANG.md`; sisa butir yang belum diuji tetap tercatat dan tidak diklaim sudah teruji.
