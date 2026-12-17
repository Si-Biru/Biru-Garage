/* Daftar authenticator admin (tugas 2b).
   Rahasia TOTP hanya hidup di DOM layar #daftar: tidak pernah lewat HTML mentah,
   penyimpanan, cookie, URL, atau log konsol. QR selalu data URI di #qr.src, dan
   nama faktor dari server selalu ditulis dengan textContent. */
(function () {
  "use strict";

  const D = window.Dasar;
  if (!D) return;

  let db = null;
  let tampilLayar = function () {};

  // Hanya di closure: tidak pernah global, atribut data, atau penyimpanan.
  let faktorId = null;
  let namaAktif = "";
  let urutanMuat = 0;
  let faktorTerverifikasi = [];
  let pernahDimuat = false;
  let sibuk = false;

  const E = {
    qr: null, rahasia: null, namaAktif: null, keterangan: null, panel: null,
    catatan: null, formBaru: null, inputNama: null, formDaftar: null,
    tombolDaftarBaru: null, tombolAktifkan: null, tombolUlang: null,
    tombolBatal: null, tombolSalin: null, tombolMuat: null
  };

  function ambilUnsur() {
    E.qr = D.el("qr");
    E.rahasia = D.el("rahasia");
    E.namaAktif = D.el("nama-perangkat-aktif");
    E.keterangan = D.el("keterangan-faktor");
    E.panel = D.el("faktor-panel");
    E.catatan = D.el("catatan-faktor-aktif");
    E.formBaru = D.el("form-daftar-baru");
    E.inputNama = D.el("nama-perangkat");
    E.formDaftar = D.el("form-daftar");
    E.tombolDaftarBaru = E.formBaru ? E.formBaru.querySelector("button[type='submit']") : null;
    E.tombolAktifkan = E.formDaftar ? E.formDaftar.querySelector("button[type='submit']") : null;
    E.tombolUlang = D.el("daftar-ulang");
    E.tombolBatal = D.el("batal-daftar");
    E.tombolSalin = D.el("salin");
    E.tombolMuat = D.el("muat-faktor");
  }

  function aturSibuk(tombol, aktif) {
    if (tombol) {
      tombol.disabled = aktif;
      if (aktif) tombol.setAttribute("aria-busy", "true");
      else tombol.removeAttribute("aria-busy");
    }
    const form = tombol && tombol.form ? tombol.form : null;
    if (!form) return;
    if (aktif) form.setAttribute("aria-busy", "true");
    else form.removeAttribute("aria-busy");
  }

  function rapikanNama(nilai) {
    return String(nilai || "").trim().replace(/\s+/g, " ");
  }

  function namaFaktor(faktor) {
    const mentah = faktor && typeof faktor.friendly_name === "string" ? faktor.friendly_name.trim() : "";
    return mentah || "Authenticator tanpa nama";
  }

  function kodeGalat(galat) {
    if (galat && galat.code) return String(galat.code);
    if (galat && galat.cause && galat.cause.code) return String(galat.cause.code);
    return "";
  }

  function tanggalId(nilai) {
    if (!nilai) return "";
    const waktu = new Date(String(nilai));
    if (Number.isNaN(waktu.getTime())) return "";
    try {
      return waktu.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    } catch (galat) {
      return "";
    }
  }

  function waktuFaktor(faktor) {
    const nilai = faktor && faktor.created_at ? String(faktor.created_at) : "";
    const waktu = Date.parse(nilai);
    return Number.isNaN(waktu) ? 0 : waktu;
  }

  function urutkanFaktor(daftar) {
    return daftar.slice().sort((a, b) => {
      const aktifA = a && a.status === "verified" ? 1 : 0;
      const aktifB = b && b.status === "verified" ? 1 : 0;
      if (aktifA !== aktifB) return aktifB - aktifA;
      return waktuFaktor(b) - waktuFaktor(a);
    });
  }

  function buatBaris(faktor) {
    const baris = document.createElement("li");
    baris.className = "faktor-baris";

    const info = document.createElement("div");
    info.className = "faktor-info";

    const nama = document.createElement("span");
    nama.className = "faktor-nama";
    nama.textContent = namaFaktor(faktor);

    const meta = document.createElement("span");
    meta.className = "faktor-meta";
    const bagian = [];
    const tanggal = tanggalId(faktor && faktor.created_at);
    if (tanggal) bagian.push(tanggal);
    bagian.push(faktor && faktor.status === "verified" ? "Aktif" : "Belum diverifikasi");
    meta.textContent = bagian.join(" \u00b7 ");

    info.appendChild(nama);
    info.appendChild(meta);
    baris.appendChild(info);

    if (!faktor || faktor.status !== "verified") {
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.className = "faktor-batal";
      tombol.textContent = "Batalkan";
      tombol.setAttribute("aria-label", "Batalkan " + namaFaktor(faktor));
      if (faktor && faktor.id) tombol.setAttribute("data-faktor-id", String(faktor.id));
      baris.appendChild(tombol);
    }

    return baris;
  }

  function ringkasFaktor(daftar) {
    if (daftar.length === 0) return "Belum ada authenticator terdaftar.";
    const aktif = daftar.filter((f) => f && f.status === "verified").length;
    const belum = daftar.length - aktif;
    if (belum === 0) return daftar.length + " authenticator terdaftar, semuanya aktif.";
    return daftar.length + " authenticator terdaftar: " + aktif + " aktif, " + belum + " belum diverifikasi.";
  }

  function renderFaktor(daftar) {
    const urut = urutkanFaktor(daftar);
    if (E.panel) {
      E.panel.textContent = "";
      const potongan = document.createDocumentFragment();
      for (const faktor of urut) potongan.appendChild(buatBaris(faktor));
      E.panel.appendChild(potongan);
    }
    if (E.keterangan) E.keterangan.textContent = ringkasFaktor(urut);
    if (E.catatan) E.catatan.hidden = !urut.some((f) => f && f.status === "verified");
  }

  async function muatFaktor() {
    if (!db) return;
    const nomor = ++urutanMuat;
    if (E.keterangan) E.keterangan.textContent = "Memuat daftar authenticator\u2026";

    let hasil = null;
    try {
      hasil = await db.auth.mfa.listFactors();
    } catch (galat) {
      hasil = { error: galat };
    }
    // Respons permintaan lama tidak boleh menimpa daftar yang lebih baru.
    if (nomor !== urutanMuat) return;

    if (!hasil || hasil.error) {
      if (E.keterangan && !pernahDimuat) E.keterangan.textContent = "Daftar authenticator belum bisa dimuat.";
      D.pesanGalat(D.pesanGalatMfa(hasil ? hasil.error : null));
      return;
    }

    const data = hasil.data || {};
    const totp = Array.isArray(data.totp) ? data.totp : [];
    faktorTerverifikasi = totp.filter((f) => f && f.status === "verified");
    pernahDimuat = true;
    renderFaktor(totp);
  }

  function kosongkanKode() {
    if (E.rahasia) E.rahasia.textContent = "";
    if (E.qr) E.qr.removeAttribute("src");
    if (E.formDaftar) E.formDaftar.reset();
    if (E.tombolUlang) E.tombolUlang.hidden = true;
    aturSibuk(E.tombolAktifkan, false);
  }

  function bersihkanRahasia() {
    kosongkanKode();
    faktorId = null;
    namaAktif = "";
    if (E.namaAktif) E.namaAktif.textContent = "";
    aturSibuk(E.tombolDaftarBaru, false);
    aturSibuk(E.tombolUlang, false);
    aturSibuk(E.tombolBatal, false);
    if (E.formDaftar) E.formDaftar.removeAttribute("aria-busy");
    if (E.formBaru) E.formBaru.removeAttribute("aria-busy");
    sibuk = false;
  }

  function pilihTeks(node) {
    if (!node) return;
    try {
      const seleksi = window.getSelection();
      if (!seleksi || !document.createRange) return;
      const rentang = document.createRange();
      rentang.selectNodeContents(node);
      seleksi.removeAllRanges();
      seleksi.addRange(rentang);
    } catch (galat) {
      // Pemilihan gagal: pengguna tetap bisa menandai teks sendiri.
    }
  }

  async function salinRahasia() {
    const teks = E.rahasia ? E.rahasia.textContent : "";
    const papan = navigator.clipboard;
    if (teks && papan && typeof papan.writeText === "function") {
      try {
        await papan.writeText(teks);
        D.pesanStatus("Kode rahasia disalin.");
        return;
      } catch (galat) {
        // Clipboard ditolak: lanjut ke pemilihan manual di bawah.
      }
    }
    pilihTeks(E.rahasia);
    D.pesanGalat("Tidak bisa menyalin otomatis. Pilih kode rahasia, lalu salin manual.");
  }

  /* Faktor belum terverifikasi dibatalkan lebih dulu: server menghitung semua
     faktor saat memeriksa nama bentrok, dan faktor kedaluwarsa bisa tersisa. */
  async function daftarkanFaktor(nama) {
    const daftar = await db.auth.mfa.listFactors();
    if (!daftar || daftar.error) throw (daftar && daftar.error) || new Error("daftar faktor gagal dimuat");
    const data = daftar.data || {};
    const totp = Array.isArray(data.totp) ? data.totp : [];

    for (const faktor of totp) {
      if (!faktor || faktor.status === "verified") continue;
      const batal = await db.auth.mfa.unenroll({ factorId: faktor.id });
      if (batal && batal.error && kodeGalat(batal.error) !== "mfa_factor_not_found") throw batal.error;
    }

    const hasil = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: nama });
    if (!hasil || hasil.error) throw (hasil && hasil.error) || new Error("pendaftaran gagal");
    return hasil.data;
  }

  function tampilkanKode(data) {
    const totp = data && data.totp ? data.totp : null;
    const qrKode = totp && typeof totp.qr_code === "string" ? totp.qr_code : "";
    const rahasiaBaru = totp && typeof totp.secret === "string" ? totp.secret : "";
    const id = (data && data.id) || (totp && totp.id) || "";

    if (!id || !qrKode || !rahasiaBaru) {
      kosongkanKode();
      faktorId = null;
      tampilLayar("daftar");
      if (E.tombolUlang) E.tombolUlang.hidden = false;
      D.pesanGalat("Kode pendaftaran tidak lengkap dari server. Tekan \u201cBuat kode baru\u201d, lalu coba lagi.");
      return false;
    }

    faktorId = String(id);
    if (E.namaAktif) E.namaAktif.textContent = namaAktif;
    if (E.rahasia) E.rahasia.textContent = rahasiaBaru;
    if (E.formDaftar) E.formDaftar.reset();
    aturSibuk(E.tombolAktifkan, false);
    if (E.tombolUlang) E.tombolUlang.hidden = true;
    if (E.qr) E.qr.src = qrKode;
    tampilLayar("daftar");
    return true;
  }

  function qrGagal() {
    if (!E.qr || !E.qr.getAttribute("src")) return;
    E.qr.removeAttribute("src");
    if (E.tombolUlang) E.tombolUlang.hidden = false;
    D.pesanGalat("Kode QR gagal dimuat. Tekan \u201cBuat kode baru\u201d, lalu coba lagi.");
  }

  function fieldKode() {
    return E.formDaftar ? E.formDaftar.querySelector("input[name='kode-daftar']") : null;
  }

  async function kirimDaftarBaru(kejadian) {
    kejadian.preventDefault();
    if (sibuk) return;

    const nama = rapikanNama(E.inputNama ? E.inputNama.value : "");
    if (E.inputNama) E.inputNama.value = nama;

    if (!nama) {
      D.pesanGalat("Nama perangkat wajib diisi.");
      if (E.inputNama) E.inputNama.focus();
      return;
    }
    if (nama.length > 30) {
      D.pesanGalat("Nama perangkat maksimal 30 karakter.");
      if (E.inputNama) E.inputNama.focus();
      return;
    }

    const dicari = nama.toLowerCase();
    const bentrok = faktorTerverifikasi.some((faktor) => {
      const milik = faktor && typeof faktor.friendly_name === "string" ? rapikanNama(faktor.friendly_name) : "";
      return milik !== "" && milik.toLowerCase() === dicari;
    });
    if (bentrok) {
      D.pesanGalat("Nama perangkat sudah dipakai. Pilih nama lain.");
      if (E.inputNama) E.inputNama.focus();
      return;
    }

    sibuk = true;
    D.bersihkanPesan();
    aturSibuk(E.tombolDaftarBaru, true);

    try {
      const data = await daftarkanFaktor(nama);
      namaAktif = nama;
      if (!tampilkanKode(data)) return;
      D.pesanStatus("Kode pendaftaran dibuat. Pindai QR, lalu masukkan kode 6 angka.");
    } catch (galat) {
      D.pesanGalat(D.pesanGalatMfa(galat));
      if (E.inputNama) E.inputNama.focus();
    } finally {
      sibuk = false;
      aturSibuk(E.tombolDaftarBaru, false);
    }
  }

  async function kirimDaftar(kejadian) {
    kejadian.preventDefault();
    if (sibuk) return;

    const kolom = fieldKode();
    if (!faktorId) {
      if (E.tombolUlang) E.tombolUlang.hidden = false;
      D.pesanGalat("Kode pendaftaran sudah tidak berlaku. Tekan \u201cBuat kode baru\u201d, lalu coba lagi.");
      return;
    }

    const kode = String(kolom ? kolom.value : "").trim();
    if (!/^[0-9]{6}$/.test(kode)) {
      D.pesanGalat("Kode harus 6 angka.");
      if (kolom) {
        kolom.focus();
        kolom.select();
      }
      return;
    }

    sibuk = true;
    D.bersihkanPesan();
    aturSibuk(E.tombolAktifkan, true);

    let galat = null;
    try {
      const hasil = await db.auth.mfa.challengeAndVerify({ factorId: faktorId, code: kode });
      galat = hasil && hasil.error ? hasil.error : null;
    } catch (e) {
      galat = e;
    } finally {
      sibuk = false;
      aturSibuk(E.tombolAktifkan, false);
    }

    if (!galat) {
      bersihkanRahasia();
      tampilLayar("panel", false);
      D.pesanStatus("Authenticator berhasil diaktifkan.");
      muatFaktor();
      return;
    }

    // Faktor sudah tidak ada di server: jangan biarkan QR/rahasia lama tampil.
    if (kodeGalat(galat) === "mfa_factor_not_found") {
      kosongkanKode();
      faktorId = null;
      if (E.tombolUlang) E.tombolUlang.hidden = false;
    }

    D.pesanGalat(D.pesanGalatMfa(galat));
    if (kolom) {
      kolom.focus();
      kolom.select();
    }
  }

  async function ulangiDaftar() {
    if (sibuk) return;
    const nama = namaAktif;
    if (!nama) {
      tampilLayar("panel", false);
      muatFaktor();
      return;
    }

    kosongkanKode();
    const idLama = faktorId;
    faktorId = null;
    sibuk = true;
    D.bersihkanPesan();
    aturSibuk(E.tombolUlang, true);

    try {
      if (idLama) {
        try {
          await db.auth.mfa.unenroll({ factorId: idLama });
        } catch (galat) {
          // Best-effort: faktor kedaluwarsa bisa sudah hilang di server.
        }
      }
      const data = await daftarkanFaktor(nama);
      namaAktif = nama;
      if (!tampilkanKode(data)) return;
      D.pesanStatus("Kode pendaftaran dibuat. Pindai QR, lalu masukkan kode 6 angka.");
    } catch (galat) {
      tampilLayar("daftar", false);
      if (E.tombolUlang) E.tombolUlang.hidden = false;
      D.pesanGalat(D.pesanGalatMfa(galat));
    } finally {
      sibuk = false;
      aturSibuk(E.tombolUlang, false);
    }
  }

  async function batalDaftar() {
    if (sibuk) return;
    const idLama = faktorId;
    bersihkanRahasia();
    tampilLayar("panel", false);

    if (idLama) {
      sibuk = true;
      aturSibuk(E.tombolBatal, true);
      try {
        const hasil = await db.auth.mfa.unenroll({ factorId: idLama });
        if (hasil && hasil.error) throw hasil.error;
      } catch (galat) {
        D.pesanGalat(D.pesanGalatMfa(galat));
      } finally {
        sibuk = false;
        aturSibuk(E.tombolBatal, false);
      }
    }

    muatFaktor();
  }

  async function batalkanFaktor(id, tombol) {
    if (!id || sibuk) return;
    sibuk = true;
    aturSibuk(tombol, true);

    let galat = null;
    try {
      const hasil = await db.auth.mfa.unenroll({ factorId: id });
      galat = hasil && hasil.error ? hasil.error : null;
    } catch (e) {
      galat = e;
    }
    sibuk = false;

    if (galat) {
      aturSibuk(tombol, false);
      if (kodeGalat(galat) !== "mfa_factor_not_found") {
        D.pesanGalat(D.pesanGalatMfa(galat));
        return;
      }
    }
    aturSibuk(tombol, false);
    muatFaktor();
  }

  function pasangPanelFaktor() {
    if (!E.panel) return;
    E.panel.addEventListener("click", (kejadian) => {
      const sasaran = kejadian.target;
      const tombol = sasaran && sasaran.closest ? sasaran.closest("button[data-faktor-id]") : null;
      if (!tombol || !E.panel.contains(tombol)) return;
      batalkanFaktor(tombol.getAttribute("data-faktor-id") || "", tombol);
    });
  }

  function pasang(opsi) {
    db = opsi && opsi.db ? opsi.db : null;
    if (opsi && typeof opsi.tampil === "function") tampilLayar = opsi.tampil;
    ambilUnsur();

    if (E.formBaru) E.formBaru.addEventListener("submit", kirimDaftarBaru);
    if (E.formDaftar) E.formDaftar.addEventListener("submit", kirimDaftar);
    if (E.tombolSalin) E.tombolSalin.addEventListener("click", salinRahasia);
    if (E.tombolBatal) E.tombolBatal.addEventListener("click", batalDaftar);
    if (E.tombolUlang) E.tombolUlang.addEventListener("click", ulangiDaftar);
    if (E.tombolMuat) E.tombolMuat.addEventListener("click", () => muatFaktor());
    if (E.qr) E.qr.addEventListener("error", qrGagal);
    pasangPanelFaktor();

    // Rahasia tidak boleh tertinggal di DOM saat halaman ditinggalkan atau
    // dipulihkan dari cache (bfcache): halaman dimuat ulang agar bersih.
    window.addEventListener("pagehide", bersihkanRahasia);
    window.addEventListener("pageshow", (kejadian) => {
      if (kejadian && kejadian.persisted) location.reload();
    });
  }

  window.Mfa = {
    pasang: pasang,
    muatFaktor: muatFaktor,
    bersihkanRahasia: bersihkanRahasia
  };
})();
