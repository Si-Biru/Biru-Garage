/* Stok mobil admin: daftar stok, form tambah/ubah, tandai terjual, dan hapus
   (tugas 3a, langkah 4). Foto diisi pada langkah berikutnya.
   Semua teks dari server ditulis lewat textContent; tidak ada HTML mentah. */
(function () {
  "use strict";

  const D = window.Dasar;
  if (!D) return;

  let db = null;
  let tampil = function () {};
  let sesiTurun = null;
  let pastikanAal2 = null;
  let mobil = [];
  let generasi = 0;
  let terpasang = false;
  let idAktif = null;
  let sibuk = false;

  const KOLOM = "id,nama,merek,tahun,harga,km,transmisi,bbm,warna,pajak_aktif,catatan,foto,terjual,dibuat";
  const PESAN_SIBUK = "Masih ada proses lain. Tunggu sebentar, lalu coba lagi.";

  function kelompokRibuan(teks) {
    return teks.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  /* Bulat dengan pemisah titik. Nilai yang bukan angka wajar ditampilkan apa adanya. */
  function formatAngka(nilai) {
    if (typeof nilai === "number") {
      if (!isFinite(nilai)) return String(nilai);
      return kelompokRibuan(String(Math.round(nilai)));
    }
    if (typeof nilai === "bigint") return kelompokRibuan(String(nilai));
    if (typeof nilai === "string") {
      const teks = nilai.trim();
      if (/^-?\d+$/.test(teks)) return kelompokRibuan(teks);
      return teks;
    }
    if (nilai === null || nilai === undefined) return "";
    return String(nilai);
  }

  function teksHarga(nilai) {
    if (nilai === null || nilai === undefined || nilai === "") return "Harga belum diisi";
    return "Rp " + formatAngka(nilai);
  }

  function teksPajak(nilai) {
    if (nilai === true) return "Pajak aktif";
    if (nilai === false) return "Pajak mati";
    return "Pajak belum diisi";
  }

  function teksFoto(nilai) {
    const jumlah = Array.isArray(nilai) ? nilai.length : 0;
    if (jumlah === 0) return "Belum ada foto";
    if (jumlah === 1) return "1 foto";
    return jumlah + " foto";
  }

  function namaMobil(data) {
    return typeof data.nama === "string" && data.nama.trim() !== "" ? data.nama : "mobil ini";
  }

  function ringkasMobil(data) {
    const bagian = [];
    if (data.tahun !== null && data.tahun !== undefined && data.tahun !== "") bagian.push(String(data.tahun));
    bagian.push(teksHarga(data.harga));
    if (data.km !== null && data.km !== undefined && data.km !== "") bagian.push(formatAngka(data.km) + " km");
    if (data.transmisi !== null && data.transmisi !== undefined && data.transmisi !== "") bagian.push(String(data.transmisi));
    if (data.bbm !== null && data.bbm !== undefined && data.bbm !== "") bagian.push(String(data.bbm));
    return bagian.join(" \u00b7 ");
  }

  function buatTombol(aksi, teks, label, id) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "mobil-tombol mobil-" + aksi;
    tombol.textContent = teks;
    tombol.setAttribute("data-aksi", aksi);
    if (id !== null && id !== undefined && id !== "") tombol.setAttribute("data-id", String(id));
    tombol.setAttribute("aria-label", label);
    return tombol;
  }

  function buatBaris(m) {
    const data = m && typeof m === "object" ? m : {};
    const nama = namaMobil(data);
    const sudahTerjual = data.terjual === true;

    const baris = document.createElement("li");
    baris.className = "mobil-baris";

    const info = document.createElement("div");
    info.className = "mobil-info";

    const judul = document.createElement("strong");
    judul.className = "mobil-nama";
    judul.textContent = typeof data.nama === "string" && data.nama !== "" ? data.nama : "Tanpa nama";
    info.appendChild(judul);

    const ringkas = document.createElement("p");
    ringkas.className = "mobil-ringkas";
    ringkas.textContent = ringkasMobil(data);
    info.appendChild(ringkas);

    const tanda = document.createElement("p");
    tanda.className = "mobil-tanda";
    tanda.textContent = (sudahTerjual ? "Terjual" : "Tersedia") + " \u00b7 " +
      teksPajak(data.pajak_aktif) + " \u00b7 " + teksFoto(data.foto);
    info.appendChild(tanda);

    baris.appendChild(info);

    const aksi = document.createElement("div");
    aksi.className = "mobil-aksi";
    aksi.appendChild(buatTombol("edit", "Edit", "Edit " + nama, data.id));
    aksi.appendChild(buatTombol(
      "terjual",
      sudahTerjual ? "Tandai tersedia" : "Tandai terjual",
      (sudahTerjual ? "Tandai tersedia " : "Tandai terjual ") + nama,
      data.id
    ));
    aksi.appendChild(buatTombol("hapus", "Hapus", "Hapus " + nama, data.id));
    baris.appendChild(aksi);

    return baris;
  }

  function kataCari() {
    const cari = D.el("cari-stok");
    if (!cari || typeof cari.value !== "string") return "";
    return cari.value.trim().toLowerCase();
  }

  function cocok(data, kata) {
    if (kata === "") return true;
    const nama = data && data.nama ? String(data.nama).toLowerCase() : "";
    const merek = data && data.merek ? String(data.merek).toLowerCase() : "";
    return nama.indexOf(kata) !== -1 || merek.indexOf(kata) !== -1;
  }

  /* Selalu menggambar ulang dari state; urutan tetap seperti dari server. */
  function render() {
    const semua = mobil;
    const kata = kataCari();
    const hasil = semua.filter(function (m) { return cocok(m, kata); });

    let tersedia = 0;
    let terjual = 0;
    let pajakMati = 0;
    for (const m of semua) {
      if (m && m.terjual === true) terjual++;
      else tersedia++;
      if (m && m.pajak_aktif === false) pajakMati++;
    }

    const jumlahTersedia = D.el("jumlah-tersedia");
    if (jumlahTersedia) jumlahTersedia.textContent = String(tersedia);
    const jumlahTerjual = D.el("jumlah-terjual");
    if (jumlahTerjual) jumlahTerjual.textContent = String(terjual);
    const jumlahPajakMati = D.el("jumlah-pajak-mati");
    if (jumlahPajakMati) jumlahPajakMati.textContent = String(pajakMati);

    const daftar = D.el("daftar-mobil");
    if (daftar) {
      daftar.textContent = "";
      const potongan = document.createDocumentFragment();
      for (const m of hasil) potongan.appendChild(buatBaris(m));
      daftar.appendChild(potongan);
    }

    const kosong = D.el("kosong-stok");
    if (kosong) {
      if (hasil.length === 0) {
        kosong.hidden = false;
        kosong.textContent = kata !== ""
          ? "Tidak ada mobil yang cocok dengan pencarian."
          : "Belum ada mobil. Tekan \u201cTambah mobil\u201d untuk mengisi stok pertama.";
      } else {
        kosong.hidden = true;
      }
    }

    const keterangan = D.el("keterangan-stok");
    if (keterangan) {
      if (kata !== "") keterangan.textContent = "Menampilkan " + hasil.length + " dari " + semua.length + " mobil.";
      else if (semua.length === 0) keterangan.textContent = "";
      else keterangan.textContent = semua.length + " mobil.";
    }
  }

  /* ---------- Form tambah/ubah ---------- */

  function kontrolForm(nama) {
    const form = D.el("form-mobil-isi");
    if (!form || !form.elements || typeof form.elements.namedItem !== "function") return null;
    return form.elements.namedItem(nama);
  }

  function nilaiForm(nama) {
    const kontrol = kontrolForm(nama);
    return kontrol && typeof kontrol.value === "string" ? kontrol.value : "";
  }

  function isiKontrol(nama, nilai) {
    const kontrol = kontrolForm(nama);
    if (kontrol) kontrol.value = nilai;
  }

  function teksAtauKosong(nilai) {
    if (nilai === null || nilai === undefined) return "";
    return String(nilai);
  }

  function terlihat(node) {
    if (!node) return false;
    if (node.offsetParent !== null) return true;
    let kini = node;
    while (kini) {
      if (kini.hidden === true) return false;
      kini = kini.parentElement;
    }
    return true;
  }

  function fokusKontrol(kontrol) {
    if (kontrol && typeof kontrol.focus === "function") kontrol.focus();
  }

  function fokusJudulForm() {
    const judul = D.el("judul-form");
    if (terlihat(judul)) fokusKontrol(judul);
  }

  function fokusJudulStok() {
    const judul = D.el("judul-stok");
    if (terlihat(judul)) fokusKontrol(judul);
  }

  function tampilkanForm() {
    const stok = D.el("stok");
    if (stok) stok.hidden = true;
    const form = D.el("form-mobil");
    if (form) form.hidden = false;
  }

  function tampilkanStok() {
    const form = D.el("form-mobil");
    if (form) form.hidden = true;
    const stok = D.el("stok");
    if (stok) stok.hidden = false;
  }

  function kembaliKeStok() {
    idAktif = null;
    tampilkanStok();
    fokusJudulStok();
  }

  function bukaTambah() {
    if (sibuk) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    D.bersihkanPesan();
    idAktif = null;
    const form = D.el("form-mobil-isi");
    if (form && typeof form.reset === "function") form.reset();
    const judul = D.el("judul-form");
    if (judul) judul.textContent = "Tambah mobil";
    const hapus = D.el("hapus-mobil");
    if (hapus) hapus.hidden = true;
    tampilkanForm();
    fokusJudulForm();
  }

  function bukaUbah(baris) {
    if (sibuk) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    if (!baris) return;
    idAktif = baris.id;
    isiKontrol("nama", teksAtauKosong(baris.nama));
    isiKontrol("merek", teksAtauKosong(baris.merek));
    isiKontrol("tahun", teksAtauKosong(baris.tahun));
    isiKontrol("harga", teksAtauKosong(baris.harga));
    isiKontrol("km", teksAtauKosong(baris.km));
    isiKontrol("warna", teksAtauKosong(baris.warna));
    isiKontrol("transmisi", teksAtauKosong(baris.transmisi));
    isiKontrol("bbm", teksAtauKosong(baris.bbm));
    isiKontrol("pajak_aktif", baris.pajak_aktif === true ? "true" : baris.pajak_aktif === false ? "false" : "");
    isiKontrol("terjual", baris.terjual === true ? "true" : "false");
    isiKontrol("catatan", teksAtauKosong(baris.catatan));
    const judul = D.el("judul-form");
    if (judul) judul.textContent = "Ubah " + namaMobil(baris);
    const hapus = D.el("hapus-mobil");
    if (hapus) hapus.hidden = false;
    tampilkanForm();
    fokusJudulForm();
  }

  function cariBaris(id) {
    const kunci = String(id);
    for (const m of mobil) {
      if (m && String(m.id) === kunci) return m;
    }
    return null;
  }

  /* ---------- Validasi klien (server tetap penentu) ---------- */

  function galatIsian(pesan, nama) {
    return { sah: false, pesan: pesan, kontrol: kontrolForm(nama) };
  }

  function bacaIsian() {
    const nama = nilaiForm("nama").trim();
    if (nama.length < 2 || nama.length > 120) {
      return galatIsian("Nama mobil wajib 2\u2013120 karakter.", "nama");
    }

    const merek = nilaiForm("merek").trim();
    if (merek.length < 2 || merek.length > 40) {
      return galatIsian("Merek wajib 2\u201340 karakter.", "merek");
    }

    const tahunTeks = nilaiForm("tahun");
    if (!/^\d+$/.test(tahunTeks)) {
      return galatIsian("Tahun harus angka bulat 1980\u20132100.", "tahun");
    }
    const tahun = Number(tahunTeks);
    if (!Number.isSafeInteger(tahun) || tahun < 1980 || tahun > 2100) {
      return galatIsian("Tahun harus angka bulat 1980\u20132100.", "tahun");
    }

    const hargaTeks = nilaiForm("harga");
    if (!/^\d+$/.test(hargaTeks)) {
      return galatIsian("Harga harus angka bulat lebih dari 0.", "harga");
    }
    const harga = Number(hargaTeks);
    if (!Number.isSafeInteger(harga) || harga <= 0) {
      return galatIsian("Harga harus angka bulat lebih dari 0.", "harga");
    }

    const kmTeks = nilaiForm("km");
    if (!/^\d+$/.test(kmTeks)) {
      return galatIsian("Kilometer harus angka bulat 0\u20132.000.000.", "km");
    }
    const km = Number(kmTeks);
    if (!Number.isSafeInteger(km) || km < 0 || km > 2000000) {
      return galatIsian("Kilometer harus angka bulat 0\u20132.000.000.", "km");
    }

    const transmisi = nilaiForm("transmisi");
    if (transmisi !== "Manual" && transmisi !== "Otomatis") {
      return galatIsian("Pilih Manual atau Otomatis.", "transmisi");
    }

    const bbm = nilaiForm("bbm");
    if (bbm !== "Bensin" && bbm !== "Diesel") {
      return galatIsian("Pilih Bensin atau Diesel.", "bbm");
    }

    const pajakTeks = nilaiForm("pajak_aktif");
    let pajak_aktif = null;
    if (pajakTeks === "true") pajak_aktif = true;
    else if (pajakTeks === "false") pajak_aktif = false;
    else if (pajakTeks !== "") return galatIsian("Pilih status pajak.", "pajak_aktif");

    const terjualTeks = nilaiForm("terjual");
    let terjual;
    if (terjualTeks === "true") terjual = true;
    else if (terjualTeks === "false") terjual = false;
    else return galatIsian("Pilih status jual.", "terjual");

    const warna = nilaiForm("warna").trim();
    const catatan = nilaiForm("catatan").trim();
    if ([...catatan].length > 2000) {
      return galatIsian("Catatan maksimal 2.000 karakter.", "catatan");
    }

    return {
      sah: true,
      payload: {
        nama: nama,
        merek: merek,
        tahun: tahun,
        harga: harga,
        km: km,
        transmisi: transmisi,
        bbm: bbm,
        warna: warna,
        pajak_aktif: pajak_aktif,
        catatan: catatan,
        terjual: terjual
      }
    };
  }

  /* ---------- Simpan, tandai terjual, hapus ---------- */

  function aturSibukForm(aktif) {
    const tombol = D.el("simpan-mobil");
    if (tombol) tombol.disabled = aktif;
    const hapus = D.el("hapus-mobil");
    if (hapus) hapus.disabled = aktif;
    const form = D.el("form-mobil-isi");
    if (form) {
      if (aktif) form.setAttribute("aria-busy", "true");
      else form.removeAttribute("aria-busy");
    }
  }

  function aturSibukDaftar(aktif) {
    const daftar = D.el("daftar-mobil");
    if (!daftar) return;
    if (aktif) daftar.setAttribute("aria-busy", "true");
    else daftar.removeAttribute("aria-busy");
    const tombol = daftar.querySelectorAll("button[data-aksi]");
    for (const t of tombol) t.disabled = aktif;
  }

  /* Pesan galat tulis; pesan mentah tidak pernah dipakai. */
  function tampilGalatTulis(galat, konteks) {
    if (D.galatSesiDb(galat)) {
      const pesan = D.pesanGalatDb(galat, konteks);
      if (typeof sesiTurun === "function") sesiTurun(pesan);
      else D.pesanGalat(pesan);
      return;
    }
    D.pesanGalat(D.pesanGalatDb(galat, konteks));
  }

  /* pastikanAal2 sudah menangani sesiTurun sendiri; hasil falsy = berhenti. */
  async function pastikanSah() {
    if (typeof pastikanAal2 !== "function") return true;
    try {
      return Boolean(await pastikanAal2());
    } catch (galat) {
      return false;
    }
  }

  async function dataHilang(nomor) {
    const sah = await pastikanSah();
    if (!sah) return;
    if (nomor !== generasi) return;
    D.pesanGalat("Perubahan tidak diterapkan. Periksa sesi, lalu muat ulang daftar.");
    const janji = muat();
    const nomorMuat = generasi;
    await janji;
    if (nomorMuat === generasi) fokusSetelahTulis(null);
  }

  async function jalankanTulis(buat) {
    try {
      return await buat();
    } catch (galat) {
      return { data: null, error: galat };
    }
  }

  function adaSatuBaris(data) {
    return Array.isArray(data) && data.length === 1;
  }

  function adaHasilInsert(data) {
    if (data === null || data === undefined) return false;
    if (Array.isArray(data)) return data.length === 1;
    return true;
  }

  function fokusSetelahTulis(idTerjual) {
    const formMobil = D.el("form-mobil");
    if (formMobil && formMobil.hidden === false) {
      const judulForm = D.el("judul-form");
      if (terlihat(judulForm)) fokusKontrol(judulForm);
      return;
    }
    if (idTerjual !== null && idTerjual !== undefined) {
      const kunci = String(idTerjual);
      const daftar = D.el("daftar-mobil");
      if (daftar) {
        const tombol = daftar.querySelectorAll('button[data-aksi="terjual"]');
        for (const t of tombol) {
          if (t.getAttribute("data-id") === kunci) {
            if (terlihat(t)) {
              fokusKontrol(t);
              return;
            }
            break;
          }
        }
      }
    }
    const judulStok = D.el("judul-stok");
    if (terlihat(judulStok)) fokusKontrol(judulStok);
  }

  async function simpanMobil(kejadian) {
    if (kejadian && typeof kejadian.preventDefault === "function") kejadian.preventDefault();
    if (sibuk) return;

    const isian = bacaIsian();
    if (!isian.sah) {
      D.pesanGalat(isian.pesan);
      fokusKontrol(isian.kontrol);
      return;
    }

    const ubah = idAktif !== null && idAktif !== undefined;
    const id = idAktif;
    const nomor = generasi;
    sibuk = true;
    aturSibukForm(true);

    try {
      const sah = await pastikanSah();
      if (!sah) return;

      const hasil = await jalankanTulis(function () {
        if (ubah) return db.from("mobil").update(isian.payload).eq("id", id).select("id");
        return db.from("mobil").insert(isian.payload).select("id").single();
      });

      // Aksi lain yang lebih baru membuat hasil ini basi: jangan sentuh tampilan.
      if (nomor !== generasi) return;

      const galat = hasil ? hasil.error : null;
      if (galat) {
        tampilGalatTulis(galat, "simpan");
        return;
      }

      const data = hasil ? hasil.data : null;
      if (!(ubah ? adaSatuBaris(data) : adaHasilInsert(data))) {
        await dataHilang(nomor);
        return;
      }

      idAktif = null;
      tampilkanStok();
      D.pesanStatus("Mobil disimpan.");
      const janji = muat();
      const nomorMuat = generasi;
      await janji;
      if (nomorMuat === generasi) fokusSetelahTulis(null);
    } finally {
      sibuk = false;
      aturSibukForm(false);
    }
  }

  async function tandaiTerjual(baris) {
    if (sibuk) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    if (!baris) return;
    const id = baris.id;
    const baru = !baris.terjual;
    const nomor = generasi;
    sibuk = true;
    aturSibukDaftar(true);

    try {
      const sah = await pastikanSah();
      if (!sah) return;

      const hasil = await jalankanTulis(function () {
        return db.from("mobil").update({ terjual: baru }).eq("id", id).select("id");
      });

      if (nomor !== generasi) return;

      const galat = hasil ? hasil.error : null;
      if (galat) {
        tampilGalatTulis(galat, "terjual");
        return;
      }

      const data = hasil ? hasil.data : null;
      if (!adaSatuBaris(data)) {
        await dataHilang(nomor);
        return;
      }

      D.pesanStatus("Status jual diperbarui.");
      const janji = muat();
      const nomorMuat = generasi;
      await janji;
      if (nomorMuat === generasi) fokusSetelahTulis(id);
    } finally {
      sibuk = false;
      aturSibukDaftar(false);
    }
  }

  function konfirmasiHapus(nama) {
    return window.confirm('Hapus mobil "' + nama + '"? Tindakan ini tidak bisa dibatalkan.');
  }

  async function hapusMobil(id, dariForm) {
    if (sibuk) return;
    const nomor = generasi;
    sibuk = true;
    if (dariForm) aturSibukForm(true);
    else aturSibukDaftar(true);

    try {
      const sah = await pastikanSah();
      if (!sah) return;

      const hasil = await jalankanTulis(function () {
        return db.from("mobil").delete().eq("id", id).select("id");
      });

      if (nomor !== generasi) return;

      const galat = hasil ? hasil.error : null;
      if (galat) {
        tampilGalatTulis(galat, "hapus");
        return;
      }

      const data = hasil ? hasil.data : null;
      if (!adaSatuBaris(data)) {
        await dataHilang(nomor);
        return;
      }

      if (dariForm) tampilkanStok();
      idAktif = null;
      D.pesanStatus("Mobil dihapus.");
      const janji = muat();
      const nomorMuat = generasi;
      await janji;
      if (nomorMuat === generasi) fokusSetelahTulis(null);
    } finally {
      sibuk = false;
      if (dariForm) aturSibukForm(false);
      else aturSibukDaftar(false);
    }
  }

  function hapusDariBaris(baris) {
    if (!baris) return;
    if (sibuk) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    if (!konfirmasiHapus(namaMobil(baris))) return;
    hapusMobil(baris.id, false);
  }

  function hapusDariForm() {
    if (sibuk) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    const baris = cariBaris(idAktif);
    if (!baris) {
      muat();
      return;
    }
    if (!konfirmasiHapus(namaMobil(baris))) return;
    hapusMobil(baris.id, true);
  }

  function klikDaftar(kejadian) {
    const target = kejadian.target;
    if (!target || typeof target.closest !== "function") return;
    const tombol = target.closest("button[data-aksi]");
    if (!tombol) return;
    const daftar = D.el("daftar-mobil");
    if (daftar && !daftar.contains(tombol)) return;

    const baris = cariBaris(tombol.getAttribute("data-id"));
    if (!baris) {
      muat();
      return;
    }

    const aksi = tombol.getAttribute("data-aksi");
    if (aksi === "edit") bukaUbah(baris);
    else if (aksi === "terjual") tandaiTerjual(baris);
    else if (aksi === "hapus") hapusDariBaris(baris);
  }

  function pasang(alat) {
    const sumber = alat || {};
    if (sumber.db) db = sumber.db;
    if (typeof sumber.tampil === "function") tampil = sumber.tampil;
    if (typeof sumber.sesiTurun === "function") sesiTurun = sumber.sesiTurun;
    if (typeof sumber.pastikanAal2 === "function") pastikanAal2 = sumber.pastikanAal2;

    if (terpasang) return;
    terpasang = true;
    const cari = D.el("cari-stok");
    if (cari) {
      cari.addEventListener("input", function () {
        render();
        aturSibukDaftar(sibuk);
      });
    }

    const tambah = D.el("tombol-tambah-mobil");
    if (tambah) tambah.addEventListener("click", bukaTambah);

    const kembali = D.el("kembali-stok");
    if (kembali) {
      kembali.addEventListener("click", function () {
        if (sibuk) {
          D.pesanGalat(PESAN_SIBUK);
          return;
        }
        D.bersihkanPesan();
        kembaliKeStok();
      });
    }

    const batal = D.el("batal-form");
    if (batal) {
      batal.addEventListener("click", function () {
        if (sibuk) {
          D.pesanGalat(PESAN_SIBUK);
          return;
        }
        D.bersihkanPesan();
        kembaliKeStok();
      });
    }

    const hapus = D.el("hapus-mobil");
    if (hapus) hapus.addEventListener("click", hapusDariForm);

    const form = D.el("form-mobil-isi");
    if (form) form.addEventListener("submit", simpanMobil);

    const daftar = D.el("daftar-mobil");
    if (daftar) daftar.addEventListener("click", klikDaftar);
  }

  async function muat() {
    if (!db) return;

    const nomor = ++generasi;

    const keterangan = D.el("keterangan-stok");
    if (keterangan) keterangan.textContent = "Memuat stok\u2026";
    const daftar = D.el("daftar-mobil");
    if (daftar) daftar.setAttribute("aria-busy", "true");

    let hasil = null;
    try {
      hasil = await db.from("mobil")
        .select(KOLOM)
        .order("terjual", { ascending: true })
        .order("dibuat", { ascending: false });
    } catch (galat) {
      hasil = { data: null, error: galat };
    }

    // Respons permintaan lama tidak boleh menimpa daftar yang lebih baru.
    if (nomor !== generasi) return;

    if (!hasil || hasil.error) {
      const galat = hasil ? hasil.error : null;
      if (daftar) daftar.removeAttribute("aria-busy");
      if (D.galatSesiDb(galat)) {
        const pesan = D.pesanGalatDb(galat, "daftar");
        if (typeof sesiTurun === "function") sesiTurun(pesan);
        else D.pesanGalat(pesan);
      } else {
        D.pesanGalat(D.pesanGalatDb(galat, "daftar"));
        if (keterangan) keterangan.textContent = "";
      }
      return;
    }

    mobil = Array.isArray(hasil.data) ? hasil.data : [];
    if (daftar) daftar.removeAttribute("aria-busy");
    render();
  }

  function bersihkan() {
    generasi++;
    mobil = [];
    idAktif = null;

    // Keluar panel selalu kembali ke daftar; form yang tertinggal tidak dibuka lagi.
    const formMobil = D.el("form-mobil");
    if (formMobil) formMobil.hidden = true;
    const stok = D.el("stok");
    if (stok) stok.hidden = false;

    const daftar = D.el("daftar-mobil");
    if (daftar) {
      daftar.textContent = "";
      daftar.removeAttribute("aria-busy");
    }
    const cari = D.el("cari-stok");
    if (cari) cari.value = "";
    const keterangan = D.el("keterangan-stok");
    if (keterangan) keterangan.textContent = "";
    const kosong = D.el("kosong-stok");
    if (kosong) kosong.hidden = true;
  }

  window.Stok = {
    pasang: pasang,
    muat: muat,
    bersihkan: bersihkan
  };
})();
