# Uji tugas 3a dengan Supabase asli

Dokumen ini untuk pemilik. Tugas 3a (panel admin mengelola data mobil tanpa foto) sudah selesai di kode dan lulus uji tiruan, tetapi **belum diverifikasi dengan Supabase asli**. Tiga blok Console di bawah menguji apakah RLS benar-benar menahan tulis dari sesi aal1 dan mengizinkan tulis dari sesi aal2.

## Peringatan penting

- **Jangan isi kode 6 angka di jendela `aal1`.** Jendela privat harus berhenti di layar kode atau layar pemilih perangkat. Begitu kode dimasukkan, sesi naik ke aal2 dan uji penolakan aal1 tidak berlaku lagi. Blok AAL1 juga membatalkan diri bila jendela itu ternyata sudah aal2.
- Baris uji diberi nama berawalan `UJI-` (mis. `UJI-3A-...`, `UJI-AAL1-...`). Tabel `mobil` terbaca publik lewat policy "semua bisa lihat", jadi baris uji **sempat terbaca publik beberapa saat**. Isinya hanya teks dummy; jangan pernah mengisi data asli. Jalankan BERSIHKAN di akhir dan pastikan `sisa=0`.
- Blok tidak mencetak token, kunci, atau isi sesi. Token hanya dikirim ke alamat proyek Supabase (`SUPABASE_URL` dari `config.js`) lewat `Authorization: Bearer ...`; alamat lain tidak dihubungi. Jangan menyalin nilai dari Application > Local Storage ke mana pun.
- Salin-tempel **satu blok utuh** ke Console (F12 > Console) di halaman admin proyek. Jangan dijalankan di halaman lain.
- Bila blok berhenti dengan `UJI-BATAL`, jangan paksa; catat pesannya dan laporkan.

## Urutan menjalankan

1. **Jendela utama (AAL2).** Buka halaman admin, masuk dengan email + kata sandi, lalu masukkan kode 6 angka sampai panel `#panel` terbuka. Jalankan **Blok 1 (AAL2)**. Catat semua baris output `UJI-AAL2 ...`.
2. **Jendela privat (AAL1).** Buka jendela privat/incognito baru, buka halaman admin, masuk dengan email + kata sandi. **Berhenti di layar `#kode` atau `#pemilih` — jangan isi kode.** Jalankan **Blok 2 (AAL1)**. Catat semua baris output `UJI-AAL1 ...`.
3. **Tutup jendela privat** tanpa mengisi kode.
4. **Kembali ke jendela utama (AAL2).** Jalankan **Blok 3 (BERSIHKAN)**. Catat output `UJI-BERSIH ...` dan pastikan `sisa=0`.
5. Opsional (uji tampilan biasa di jendela utama): tambah satu mobil asli, ubah, tandai terjual, lalu hapus; periksa juga lebar HP (360px) dan desktop (1280px). Catat bila ada yang aneh.

## Yang diharapkan

| Blok | Diharapkan | Arti bila berbeda |
| --- | --- | --- |
| AAL2 insert | `status=201 baris=1`, diikuti `id=... nama=UJI-3A-...` | Bila galat/401/403: catat `status`, `kode`, `pesan`; 3a belum bisa dipakai di sesi aal2. |
| AAL2 update | `status=200 baris=1` | Bila `baris=0` padahal id ada: catat apa adanya. |
| AAL2 baca | nilai `harga=2`, `pajak_aktif=true`, `terjual=false` | Bila berbeda: catat nilai yang terlihat. |
| AAL1 insert | ditolak: `status=403`, `kode=42501` (atau pesan RLS lain) | Bila `status=201 baris=1`: RLS TIDAK menahan insert aal1. Tutup jendela privat, lalu tetap jalankan BERSIHKAN dan laporkan segera. |
| AAL1 update | ditolak: `status=403 kode=42501` ATAU `status=200 baris=0` | Bila `baris=1` atau 200 tanpa galat dengan data berubah: RLS tidak menahan update aal1; laporkan. |
| AAL1 hapus | ditolak: `status=403 kode=42501` ATAU `status=200 baris=0` | Bila `baris=1`: RLS tidak menahan hapus aal1; laporkan. |
| BERSIHKAN | `UJI-BERSIH hapus: status=200 baris=n` lalu `UJI-BERSIH cek akhir: sisa=0` | Bila `sisa>0`: jalankan sekali lagi; bila tetap ada, hapus manual baris `UJI-` di Table Editor dan laporkan. |

Catatan: bila sesi aal1 ditolak dengan 403, blok AAL1 akan mencetak `status=403 kode=42501 pesan="..."` (pesan server dipotong 200 karakter, tanpa token). Bila tidak, blok mencetak `status=200 baris=0`; keduanya berarti penulisan tidak diterapkan — catat yang mana yang terjadi, karena bentuk itulah yang belum terverifikasi.

## Blok 1 — AAL2 (jendela utama, panel terbuka)

```js
(async () => {
  const urlDasar = String(SUPABASE_URL).replace(/\/+$/, "");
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
  async function rest(metode, query, body, token) {
    const opsi = {
      method: metode,
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Prefer": "return=representation"
      }
    };
    if (body !== undefined) opsi.body = JSON.stringify(body);
    try {
      const r = await fetch(urlDasar + "/rest/v1/mobil" + query, opsi);
      const teks = await r.text();
      let data = null;
      try { data = teks ? JSON.parse(teks) : null; } catch (e) { data = null; }
      return { status: r.status, data: data, mentah: teks };
    } catch (e) {
      return { status: 0, data: null, mentah: "jaringan gagal" };
    }
  }
  function ringkas(h) {
    if (h.status === 0) return "status=0 (jaringan gagal)";
    if (Array.isArray(h.data)) return "status=" + h.status + " baris=" + h.data.length;
    if (h.data && typeof h.data === "object") {
      return "status=" + h.status + " kode=" + pendek(h.data.code || "", 30) + " pesan=\"" + pendek(h.data.message || h.data.error_description || h.data.msg || "", 200) + "\"";
    }
    return "status=" + h.status + " isi=\"" + pendek(h.mentah, 200) + "\"";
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

  const nama = "UJI-3A-" + Date.now();
  const isi = { nama: nama, merek: "Uji", tahun: 2020, harga: 1, km: 0, transmisi: "Manual", bbm: "Bensin", warna: "Uji", pajak_aktif: null, catatan: "UJI- baris uji otomatis, aman dihapus", terjual: false };
  const b1 = await rest("POST", "", isi, token);
  console.log("UJI-AAL2 insert: " + ringkas(b1));
  const id = Array.isArray(b1.data) && b1.data[0] ? b1.data[0].id : null;
  if (id === null || id === undefined) {
    console.log("UJI-AAL2: insert tidak mengembalikan id. Catat hasil di atas; nanti tetap jalankan BERSIHKAN.");
    return;
  }
  console.log("UJI-AAL2 id=" + pendek(id, 30) + " nama=" + nama);
  const b2 = await rest("PATCH", "?id=eq." + encodeURIComponent(id), { harga: 2, pajak_aktif: true }, token);
  console.log("UJI-AAL2 update: " + ringkas(b2));
  const b3 = await rest("GET", "?id=eq." + encodeURIComponent(id) + "&select=id,nama,harga,pajak_aktif,terjual", undefined, token);
  if (Array.isArray(b3.data) && b3.data[0]) {
    const r = b3.data[0];
    console.log("UJI-AAL2 baca: id=" + pendek(r.id, 30) + " nama=" + pendek(r.nama, 60) + " harga=" + pendek(r.harga, 20) + " pajak_aktif=" + pendek(r.pajak_aktif, 10) + " terjual=" + pendek(r.terjual, 10));
  } else {
    console.log("UJI-AAL2 baca: " + ringkas(b3));
  }
  console.log("UJI-AAL2 SELESAI. Lanjut: buka jendela privat, login sampai layar kode/kode pemilih, JANGAN isi kode, lalu jalankan blok AAL1 di sana.");
})();
```

## Blok 2 — AAL1 (jendela privat, berhenti di layar kode, JANGAN isi kode)

```js
(async () => {
  const urlDasar = String(SUPABASE_URL).replace(/\/+$/, "");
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
  async function rest(metode, query, body, token) {
    const opsi = {
      method: metode,
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Prefer": "return=representation"
      }
    };
    if (body !== undefined) opsi.body = JSON.stringify(body);
    try {
      const r = await fetch(urlDasar + "/rest/v1/mobil" + query, opsi);
      const teks = await r.text();
      let data = null;
      try { data = teks ? JSON.parse(teks) : null; } catch (e) { data = null; }
      return { status: r.status, data: data, mentah: teks };
    } catch (e) {
      return { status: 0, data: null, mentah: "jaringan gagal" };
    }
  }
  function ringkas(h) {
    if (h.status === 0) return "status=0 (jaringan gagal)";
    if (Array.isArray(h.data)) return "status=" + h.status + " baris=" + h.data.length;
    if (h.data && typeof h.data === "object") {
      return "status=" + h.status + " kode=" + pendek(h.data.code || "", 30) + " pesan=\"" + pendek(h.data.message || h.data.error_description || h.data.msg || "", 200) + "\"";
    }
    return "status=" + h.status + " isi=\"" + pendek(h.mentah, 200) + "\"";
  }

  const token = ambilToken();
  if (!token) { console.log("UJI-BATAL: tidak ada sesi di jendela ini. Masuk dengan email dan kata sandi dulu sampai layar kode."); return; }
  let klaim = null;
  try { klaim = bacaJwt(token); } catch (e) { klaim = null; }
  if (!klaim) { console.log("UJI-BATAL: token sesi tidak bisa dibaca."); return; }
  const aal = klaim.aal === "aal2" ? "aal2" : "aal1";
  if (aal === "aal2") {
    console.log("UJI-BATAL: jendela ini sudah aal2. Blok AAL1 harus di jendela privat yang berhenti di layar kode; JANGAN isi kode di jendela itu.");
    return;
  }
  console.log("UJI-AAL1 level=" + aal + " (jendela ini tetap di layar kode, kode tidak diisi)");

  const nama = "UJI-AAL1-" + Date.now();
  const isi = { nama: nama, merek: "Uji", tahun: 2020, harga: 1, km: 0, transmisi: "Manual", bbm: "Bensin", warna: "Uji", pajak_aktif: null, catatan: "UJI- baris uji otomatis, aman dihapus", terjual: false };
  const b1 = await rest("POST", "", isi, token);
  console.log("UJI-AAL1 insert: " + ringkas(b1));
  if (Array.isArray(b1.data) && b1.data[0]) {
    console.log("UJI-AAL1 id_insert=" + pendek(b1.data[0].id, 30) + " nama=" + pendek(b1.data[0].nama, 60));
  }

  const daftar = await rest("GET", "?select=id,nama&nama=like.UJI-*&order=id.desc&limit=5", undefined, token);
  const baris = Array.isArray(daftar.data) ? daftar.data.filter(r => r && r.nama && String(r.nama).startsWith("UJI-")) : [];
  if (baris.length === 0) {
    console.log("UJI-AAL1 baca UJI-: " + ringkas(daftar) + " (tidak ada baris UJI- untuk uji update/hapus; jalankan blok AAL2 dulu di jendela utama)");
    return;
  }
  const target = baris[0];
  console.log("UJI-AAL1 target id=" + pendek(target.id, 30) + " nama=" + pendek(target.nama, 60));
  const b2 = await rest("PATCH", "?id=eq." + encodeURIComponent(target.id), { harga: 3 }, token);
  console.log("UJI-AAL1 update: " + ringkas(b2));
  const b3 = await rest("DELETE", "?id=eq." + encodeURIComponent(target.id), undefined, token);
  console.log("UJI-AAL1 hapus: " + ringkas(b3));
  console.log("UJI-AAL1 SELESAI. Tutup jendela privat ini tanpa mengisi kode, lalu jalankan blok BERSIHKAN di jendela utama.");
})();
```

## Blok 3 — BERSIHKAN (jendela utama aal2, setelah jendela privat ditutup)

```js
(async () => {
  const urlDasar = String(SUPABASE_URL).replace(/\/+$/, "");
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
  async function rest(metode, query, body, token) {
    const opsi = {
      method: metode,
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Prefer": "return=representation"
      }
    };
    if (body !== undefined) opsi.body = JSON.stringify(body);
    try {
      const r = await fetch(urlDasar + "/rest/v1/mobil" + query, opsi);
      const teks = await r.text();
      let data = null;
      try { data = teks ? JSON.parse(teks) : null; } catch (e) { data = null; }
      return { status: r.status, data: data, mentah: teks };
    } catch (e) {
      return { status: 0, data: null, mentah: "jaringan gagal" };
    }
  }
  function ringkas(h) {
    if (h.status === 0) return "status=0 (jaringan gagal)";
    if (Array.isArray(h.data)) return "status=" + h.status + " baris=" + h.data.length;
    if (h.data && typeof h.data === "object") {
      return "status=" + h.status + " kode=" + pendek(h.data.code || "", 30) + " pesan=\"" + pendek(h.data.message || h.data.error_description || h.data.msg || "", 200) + "\"";
    }
    return "status=" + h.status + " isi=\"" + pendek(h.mentah, 200) + "\"";
  }
  function daftarUji(data) {
    return Array.isArray(data) ? data.filter(r => r && r.nama && String(r.nama).startsWith("UJI-")) : [];
  }

  const token = ambilToken();
  if (!token) { console.log("UJI-BATAL: tidak ada sesi di jendela ini. Jalankan di jendela utama yang panelnya terbuka (aal2)."); return; }
  let klaim = null;
  try { klaim = bacaJwt(token); } catch (e) { klaim = null; }
  if (!klaim) { console.log("UJI-BATAL: token sesi tidak bisa dibaca."); return; }
  const aal = klaim.aal === "aal2" ? "aal2" : "aal1";
  const peran = klaim.app_metadata && klaim.app_metadata.role;
  if (aal !== "aal2" || peran !== "admin") {
    console.log("UJI-BATAL: blok BERSIHKAN harus di jendela utama yang panelnya terbuka. Terbaca level=" + aal + " peran=" + pendek(peran || "-", 20) + ".");
    return;
  }

  const awal = await rest("GET", "?select=id,nama&nama=like.UJI-*&order=id.asc", undefined, token);
  if (!Array.isArray(awal.data)) {
    console.log("UJI-BERSIH baca awal: " + ringkas(awal) + " - berhenti; jangan ulangi sembarangan.");
    return;
  }
  const baris = daftarUji(awal.data);
  if (baris.length === 0) {
    console.log("UJI-BERSIH: tidak ada baris UJI-, sudah bersih.");
    return;
  }
  console.log("UJI-BERSIH akan menghapus " + baris.length + " baris: " + baris.map(r => pendek(r.id, 30)).join(","));
  const hapus = await rest("DELETE", "?nama=like.UJI-*", undefined, token);
  console.log("UJI-BERSIH hapus: " + ringkas(hapus) + (Array.isArray(hapus.data) ? " id=" + hapus.data.map(r => pendek(r.id, 30)).join(",") : ""));
  const cek = await rest("GET", "?select=id,nama&nama=like.UJI-*", undefined, token);
  if (Array.isArray(cek.data)) {
    const sisa = daftarUji(cek.data).length;
    console.log("UJI-BERSIH cek akhir: sisa=" + sisa);
    if (sisa > 0) console.log("UJI-PERINGATAN: masih ada " + sisa + " baris UJI-. Jalankan blok BERSIHKAN lagi atau hapus manual.");
  } else {
    console.log("UJI-BERSIH cek akhir gagal: " + ringkas(cek));
  }
})();
```

## Hasil untuk dilaporkan

Salin baris `UJI-...` yang muncul di Console (aman: tidak ada token di dalamnya). Laporkan juga:
- apakah layar kode/pemilih tampil di jendela privat;
- hasil tiap baris sesuai tabel di atas;
- apa pun yang berbeda dari harapan.

Setelah laporan diterima, dokumen `docs/PROGRES.md` dan `docs/PASANG.md` akan diperbarui dengan hasil yang benar-benar teramati, dan butir 3a baru dicentang.
