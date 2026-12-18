/* Tantangan kode 6 angka sampai sesi naik ke aal2 (tugas 2c).
   Gerbang ini hanya tampilan: batas keamanan data ada di RLS. Kode dan rahasia
   TOTP tidak pernah disimpan; nama faktor dari server ditulis via textContent. */
(function () {
  "use strict";

  const D = window.Dasar;
  if (!D) return;

  let db = null;
  let tampilLayar = function () {};
  let sesiTurun = function () {};
  let butuhPendaftaran = function () {};
  let setelahVerifikasi = async function () { return false; };

  let faktorTerpilih = null;
  let daftarTersedia = [];
  let sibuk = false;
  let urutanMuat = 0;

  const E = {
    form: null, input: null, tombol: null, daftar: null, faktorKode: null, ganti: null
  };

  function ambilUnsur() {
    E.form = D.el("form-kode");
    E.input = E.form ? E.form.querySelector("input[name='kode-masuk']") : null;
    E.tombol = E.form ? E.form.querySelector("button[type='submit']") : null;
    E.daftar = D.el("daftar-faktor");
    E.faktorKode = D.el("faktor-kode");
    E.ganti = D.el("ganti-faktor");
  }

  function aturSibuk(tombol, aktif) {
    if (tombol) {
      tombol.disabled = aktif;
      if (aktif) tombol.setAttribute("aria-busy", "true");
      else tombol.removeAttribute("aria-busy");
    }
    if (E.form) {
      if (aktif) E.form.setAttribute("aria-busy", "true");
      else E.form.removeAttribute("aria-busy");
    }
  }

  function namaFaktor(faktor) {
    const mentah = faktor && typeof faktor.friendly_name === "string" ? faktor.friendly_name.trim() : "";
    return mentah || "Authenticator tanpa nama";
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

  function kodeGalat(galat) {
    if (galat && galat.code) return String(galat.code);
    if (galat && galat.cause && galat.cause.code) return String(galat.cause.code);
    return "";
  }

  function statusGalat(galat) {
    if (galat && typeof galat.status === "number") return galat.status;
    if (galat && galat.cause && typeof galat.cause.status === "number") return galat.cause.status;
    return null;
  }

  function sesiHabis(galat) {
    if (!galat) return false;
    const nama = galat.name ? String(galat.name) : "";
    const kode = kodeGalat(galat);
    return nama === "AuthSessionMissingError" || statusGalat(galat) === 401 || kode === "session_not_found";
  }

  function faktorTerverifikasi(data) {
    const totp = data && Array.isArray(data.totp) ? data.totp : [];
    return totp.filter((f) => f && f.status === "verified" && f.id);
  }

  function renderPilihan(daftar) {
    if (!E.daftar) return;
    E.daftar.textContent = "";
    const potongan = document.createDocumentFragment();
    for (const faktor of daftar) {
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.setAttribute("data-pilih-faktor-id", String(faktor.id));
      tombol.setAttribute("aria-label", "Pilih " + namaFaktor(faktor));

      const nama = document.createElement("span");
      nama.className = "pilih-nama";
      nama.textContent = namaFaktor(faktor);

      const meta = document.createElement("span");
      meta.className = "pilih-meta";
      const bagian = [];
      const tanggal = tanggalId(faktor.created_at);
      if (tanggal) bagian.push(tanggal);
      bagian.push("Aktif");
      meta.textContent = bagian.join(" \u00b7 ");

      tombol.appendChild(nama);
      tombol.appendChild(meta);
      potongan.appendChild(tombol);
    }
    E.daftar.appendChild(potongan);
  }

  function tampilkanKode(faktor, bolehGanti) {
    faktorTerpilih = { id: String(faktor.id), nama: namaFaktor(faktor) };
    if (E.faktorKode) E.faktorKode.textContent = faktorTerpilih.nama;
    if (E.ganti) E.ganti.hidden = !bolehGanti;
    if (E.input) E.input.value = "";
    tampilLayar("kode");
  }

  /* Dipanggil setelah sesi aal1 dipastikan butuh faktor kedua.
     Menerima: true (layar tantangan/daftar tampil), "gagal" (pesan tampil,
     tetap di layar sekarang), "sesi" (sesiTurun sudah dipanggil), "batal". */
  async function mulaiTantangan() {
    if (!db) return "batal";
    const nomor = ++urutanMuat;

    let hasil = null;
    try {
      hasil = await db.auth.mfa.listFactors();
    } catch (galat) {
      hasil = { error: galat };
    }
    if (nomor !== urutanMuat) return "batal";

    if (!hasil || hasil.error) {
      const galat = hasil ? hasil.error : null;
      if (sesiHabis(galat)) {
        sesiTurun("Sesi berakhir. Masuk lagi.");
        return "sesi";
      }
      D.pesanGalat(D.pesanGalatMfa(galat, "masuk"));
      return "gagal";
    }

    const totp = faktorTerverifikasi(hasil.data || {});
    if (totp.length === 0) {
      faktorTerpilih = null;
      butuhPendaftaran();
      return true;
    }

    daftarTersedia = totp;

    if (totp.length === 1) {
      tampilkanKode(totp[0], false);
      return true;
    }

    faktorTerpilih = null;
    renderPilihan(totp);
    tampilLayar("pemilih");
    return true;
  }

  async function kirimKode(kejadian) {
    kejadian.preventDefault();
    if (sibuk) return;

    const kolom = E.input;
    const kode = String(kolom ? kolom.value : "").trim();
    if (!/^[0-9]{6}$/.test(kode)) {
      if (E.input) E.input.value = "";
      D.pesanGalat("Kode harus 6 angka.");
      if (kolom) {
        kolom.focus();
        kolom.select();
      }
      return;
    }

    if (!faktorTerpilih || !faktorTerpilih.id) {
      const siap = await mulaiTantangan();
      if (E.input) E.input.value = "";
      if (siap === true || siap === "batal") {
        D.pesanGalat("Sesi kode sudah tidak berlaku. Pilih authenticator lagi.");
      }
      return;
    }

    const factorId = faktorTerpilih.id;
    sibuk = true;
    D.bersihkanPesan();
    aturSibuk(E.tombol, true);

    let galat = null;
    try {
      const hasil = await db.auth.mfa.challengeAndVerify({ factorId: factorId, code: kode });
      galat = hasil && hasil.error ? hasil.error : null;
    } catch (e) {
      galat = e;
    } finally {
      sibuk = false;
      aturSibuk(E.tombol, false);
      if (kolom) kolom.value = "";
    }

    if (!galat) {
      // Jangan percaya hasil challengeAndVerify saja: admin memeriksa ulang level sesi.
      try {
        await setelahVerifikasi();
      } catch (e) {
        // Admin menangani pesan/sesiTurun sendiri.
      }
      return;
    }

    if (kodeGalat(galat) === "mfa_factor_not_found") {
      faktorTerpilih = null;
      const siap = await mulaiTantangan();
      if (siap === true || siap === "batal") {
        D.pesanGalat(D.pesanGalatMfa(galat, "masuk"));
      }
      return;
    }

    if (sesiHabis(galat)) {
      sesiTurun("Sesi berakhir. Masuk lagi.");
      return;
    }

    D.pesanGalat(D.pesanGalatMfa(galat, "masuk"));
    if (kolom) {
      kolom.focus();
      kolom.select();
    }
  }

  function pilihFaktorDariTombol(tombol) {
    if (!tombol) return;
    const id = tombol.getAttribute("data-pilih-faktor-id") || "";
    const faktor = daftarTersedia.find((f) => f && String(f.id) === id);
    if (!faktor) return;
    tampilkanKode(faktor, true);
  }

  function bersihkan() {
    if (E.form) E.form.reset();
    if (E.input) E.input.value = "";
    if (E.daftar) E.daftar.textContent = "";
    if (E.faktorKode) E.faktorKode.textContent = "";
    if (E.ganti) E.ganti.hidden = true;
    faktorTerpilih = null;
    daftarTersedia = [];
    sibuk = false;
    urutanMuat++;
    aturSibuk(E.tombol, false);
  }

  function pasang(opsi) {
    db = opsi && opsi.db ? opsi.db : null;
    if (opsi && typeof opsi.tampil === "function") tampilLayar = opsi.tampil;
    if (opsi && typeof opsi.sesiTurun === "function") sesiTurun = opsi.sesiTurun;
    if (opsi && typeof opsi.butuhPendaftaran === "function") butuhPendaftaran = opsi.butuhPendaftaran;
    if (opsi && typeof opsi.setelahVerifikasi === "function") setelahVerifikasi = opsi.setelahVerifikasi;
    ambilUnsur();

    if (E.form) E.form.addEventListener("submit", kirimKode);
    if (E.ganti) {
      E.ganti.addEventListener("click", () => {
        if (daftarTersedia.length <= 1) {
          E.ganti.hidden = true;
          return;
        }
        faktorTerpilih = null;
        if (E.input) E.input.value = "";
        if (E.faktorKode) E.faktorKode.textContent = "";
        renderPilihan(daftarTersedia);
        tampilLayar("pemilih");
      });
    }
    if (E.daftar) {
      E.daftar.addEventListener("click", (kejadian) => {
        const sasaran = kejadian.target;
        const tombol = sasaran && sasaran.closest ? sasaran.closest("button[data-pilih-faktor-id]") : null;
        if (!tombol || !E.daftar.contains(tombol)) return;
        pilihFaktorDariTombol(tombol);
      });
    }
  }

  window.Aal2 = {
    pasang: pasang,
    mulaiTantangan: mulaiTantangan,
    bersihkan: bersihkan
  };
})();
