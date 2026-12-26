/* Stok mobil admin: daftar stok, form tambah/ubah, tandai terjual, hapus,
   dan kelola foto mobil (tugas 3a + 3b): pilih/periksa/perkecil, unggah
   berurutan, urutkan, hapus. Logika foto ada di foto.js (window.FotoMobil).
   Semua teks dari server ditulis lewat textContent; tidak ada HTML mentah. */
(function () {
  "use strict";

  const D = window.Dasar;
  const F = window.FotoMobil || null;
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
  let memprosesFoto = false;
  let fotoForm = [];
  let fotoDibuang = [];

  const KOLOM = "id,nama,merek,tahun,harga,km,transmisi,bbm,warna,pajak_aktif,catatan,foto,terjual,dibuat";
  const PESAN_SIBUK = "Masih ada proses lain. Tunggu sebentar, lalu coba lagi.";
  const PESAN_BERSIH_GAGAL = "Sebagian foto yang baru diunggah gagal dibersihkan dari penyimpanan. Hapus objeknya manual lewat Supabase > Storage > bucket foto.";
  const PESAN_TEMPEL_HARGA = "Tempelan harga ditolak. Gunakan angka bulat tanpa desimal, minus, atau satuan.";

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

  /* ---------- Input harga bertitik (teks, tanpa Number) ---------- */

  function hitungDigit(teks) {
    let jumlah = 0;
    for (let i = 0; i < teks.length; i++) {
      const kode = teks.charCodeAt(i);
      if (kode >= 48 && kode <= 57) jumlah++;
    }
    return jumlah;
  }

  function posisiSetelahDigit(teks, jumlah) {
    if (jumlah <= 0) return 0;
    let terhitung = 0;
    for (let i = 0; i < teks.length; i++) {
      const kode = teks.charCodeAt(i);
      if (kode >= 48 && kode <= 57) {
        terhitung++;
        if (terhitung >= jumlah) return i + 1;
      }
    }
    return teks.length;
  }

  function digitHarga(teks) {
    return String(teks === null || teks === undefined ? "" : teks)
      .replace(/\D+/g, "")
      .replace(/^0+(?=\d)/, "");
  }

  function aturNilaiHarga(kontrol, digit, digitKiri) {
    const teks = kelompokRibuan(digit);
    kontrol.value = teks;
    if (document.activeElement !== kontrol || typeof kontrol.setSelectionRange !== "function") return;
    const pos = posisiSetelahDigit(teks, digitKiri);
    try {
      kontrol.setSelectionRange(pos, pos);
    } catch (galat) {
      // Kolom tetap berisi format benar walau browser menolak memindah kursor.
    }
  }

  function formatHargaDariMentah(kontrol, mentah, posisiKursor) {
    const teks = typeof mentah === "string" ? mentah : "";
    const pos = typeof posisiKursor === "number" && isFinite(posisiKursor)
      ? Math.max(0, Math.min(teks.length, Math.floor(posisiKursor)))
      : teks.length;
    const digit = digitHarga(teks);
    let digitKiri = hitungDigit(teks.slice(0, pos));
    if (digitKiri > digit.length) digitKiri = digit.length;
    aturNilaiHarga(kontrol, digit, digitKiri);
  }

  function formatHargaKontrol(kontrol) {
    const mentah = typeof kontrol.value === "string" ? kontrol.value : "";
    const posisi = typeof kontrol.selectionStart === "number" ? kontrol.selectionStart : mentah.length;
    formatHargaDariMentah(kontrol, mentah, posisi);
  }

  /* Harga dari database ditampilkan bertitik sebagai teks; tidak lewat Number. */
  function formatHargaNilai(nilai) {
    if (nilai === null || nilai === undefined || nilai === "") return "";
    const teks = String(nilai).trim();
    if (!/^\d+$/.test(teks)) return teks;
    return kelompokRibuan(teks.replace(/^0+(?=\d)/, ""));
  }

  function tampilGalatHarga(pesan) {
    const kotak = D.el("harga-galat");
    if (!kotak) {
      D.pesanGalat(pesan);
      return;
    }
    kotak.textContent = pesan;
    kotak.hidden = false;
  }

  function sembunyikanGalatHarga() {
    const kotak = D.el("harga-galat");
    if (!kotak) return;
    kotak.textContent = "";
    kotak.hidden = true;
  }

  function hapusDigitDiHarga(kontrol, posisi, arah) {
    const nilai = typeof kontrol.value === "string" ? kontrol.value : "";
    const digit = digitHarga(nilai);
    const digitKiri = hitungDigit(nilai.slice(0, posisi));
    if (arah < 0) {
      if (digitKiri <= 0) return;
      aturNilaiHarga(kontrol, digit.slice(0, digitKiri - 1) + digit.slice(digitKiri), digitKiri - 1);
    } else {
      if (digitKiri >= digit.length) return;
      aturNilaiHarga(kontrol, digit.slice(0, digitKiri) + digit.slice(digitKiri + 1), digitKiri);
    }
  }

  /* Titik hanya tampilan: Backspace di kanan titik dan Delete di kiri titik
     langsung menghapus digit di sebelahnya supaya kursor tidak macet. */
  function hapusDiTitikHarga(kontrol, arah) {
    if (typeof kontrol.selectionStart !== "number" || kontrol.selectionStart !== kontrol.selectionEnd) return false;
    const nilai = typeof kontrol.value === "string" ? kontrol.value : "";
    const posisi = kontrol.selectionStart;
    if (arah === "mundur") {
      if (posisi <= 0 || nilai.charAt(posisi - 1) !== ".") return false;
      sembunyikanGalatHarga();
      hapusDigitDiHarga(kontrol, posisi, -1);
      return true;
    }
    if (posisi >= nilai.length || nilai.charAt(posisi) !== ".") return false;
    sembunyikanGalatHarga();
    hapusDigitDiHarga(kontrol, posisi, 1);
    return true;
  }

  function tanganiTombolHarga(kejadian) {
    if (!kejadian || kejadian.defaultPrevented) return;
    if (kejadian.ctrlKey || kejadian.metaKey || kejadian.altKey) return;
    const kontrol = kejadian.currentTarget;
    if (!kontrol) return;
    if (kejadian.key === "Backspace") {
      if (hapusDiTitikHarga(kontrol, "mundur")) kejadian.preventDefault();
    } else if (kejadian.key === "Delete") {
      if (hapusDiTitikHarga(kontrol, "maju")) kejadian.preventDefault();
    }
  }

  function tanganiSebelumInputHarga(kejadian) {
    if (!kejadian || kejadian.defaultPrevented) return;
    const kontrol = kejadian.currentTarget;
    if (!kontrol || typeof kejadian.inputType !== "string") return;
    if (kejadian.inputType === "deleteContentBackward") {
      if (hapusDiTitikHarga(kontrol, "mundur")) kejadian.preventDefault();
    } else if (kejadian.inputType === "deleteContentForward") {
      if (hapusDiTitikHarga(kontrol, "maju")) kejadian.preventDefault();
    }
  }

  function tanganiInputHarga(kejadian) {
    if (kejadian && kejadian.isComposing) return;
    const kontrol = kejadian ? kejadian.currentTarget : null;
    if (!kontrol) return;
    sembunyikanGalatHarga();
    formatHargaKontrol(kontrol);
  }

  /* Tempelan harga: ekor ",-" atau ",00" dibuang dulu; desimal lain, minus,
     dan satuan (jt/juta atau huruf lain) ditolak tanpa mengubah isi kolom. */
  function analisisTempelHarga(teks) {
    let s = String(teks === null || teks === undefined ? "" : teks).replace(/\u00a0/g, " ").trim();
    if (/,-$/.test(s)) s = s.slice(0, -2).trim();
    else s = s.replace(/,\s*00$/, "").trim();
    if (s === "") return { sah: false, digit: "" };
    if (/[-\u2212]/.test(s)) return { sah: false, digit: "" };
    s = s.replace(/^rp\.?\s*/i, "");
    if (/[a-zA-Z]/.test(s) || s.indexOf(",") !== -1) return { sah: false, digit: "" };
    const inti = s.replace(/\s+/g, "");
    if (!/^\d+$/.test(inti) && !/^\d{1,3}(?:\.\d{3})+$/.test(inti)) return { sah: false, digit: "" };
    const digit = inti.replace(/\./g, "").replace(/^0+(?=\d)/, "");
    if (digit === "") return { sah: false, digit: "" };
    return { sah: true, digit: digit };
  }

  function bacaTeksTransfer(data) {
    if (!data || typeof data.getData !== "function") return "";
    try {
      return data.getData("text/plain") || data.getData("text") || "";
    } catch (galat) {
      return "";
    }
  }

  function terapkanTeksHargaLuar(kontrol, teks) {
    const hasil = analisisTempelHarga(teks);
    if (!hasil.sah) {
      tampilGalatHarga(PESAN_TEMPEL_HARGA);
      return;
    }
    sembunyikanGalatHarga();
    const nilai = typeof kontrol.value === "string" ? kontrol.value : "";
    const awal = typeof kontrol.selectionStart === "number" ? kontrol.selectionStart : nilai.length;
    const akhir = typeof kontrol.selectionEnd === "number" ? kontrol.selectionEnd : nilai.length;
    const mentahBaru = nilai.slice(0, awal) + hasil.digit + nilai.slice(akhir);
    formatHargaDariMentah(kontrol, mentahBaru, awal + hasil.digit.length);
  }

  function tanganiTempelHarga(kejadian) {
    const kontrol = kejadian && kejadian.currentTarget;
    if (!kontrol) return;
    const teks = bacaTeksTransfer(kejadian.clipboardData || window.clipboardData);
    if (teks === "") return;
    if (typeof kejadian.preventDefault === "function") kejadian.preventDefault();
    terapkanTeksHargaLuar(kontrol, teks);
  }

  function tanganiJatuhHarga(kejadian) {
    const kontrol = kejadian && kejadian.currentTarget;
    if (!kontrol) return;
    const teks = bacaTeksTransfer(kejadian.dataTransfer);
    if (teks === "") return;
    if (typeof kejadian.preventDefault === "function") kejadian.preventDefault();
    terapkanTeksHargaLuar(kontrol, teks);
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
    sembunyikanGalatHarga();
    resetFoto();
    tampilkanStok();
    fokusJudulStok();
  }

  function bukaTambah() {
    if (terkunciForm()) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    D.bersihkanPesan();
    idAktif = null;
    const form = D.el("form-mobil-isi");
    if (form && typeof form.reset === "function") form.reset();
    sembunyikanGalatHarga();
    resetFoto();
    aturSibukForm(sibuk);
    const judul = D.el("judul-form");
    if (judul) judul.textContent = "Tambah mobil";
    const hapus = D.el("hapus-mobil");
    if (hapus) hapus.hidden = true;
    tampilkanForm();
    fokusJudulForm();
  }

  function bukaUbah(baris) {
    if (terkunciForm()) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    if (!baris) return;
    idAktif = baris.id;
    sembunyikanGalatHarga();
    isiKontrol("nama", teksAtauKosong(baris.nama));
    isiKontrol("merek", teksAtauKosong(baris.merek));
    isiKontrol("tahun", teksAtauKosong(baris.tahun));
    isiKontrol("harga", formatHargaNilai(baris.harga));
    isiKontrol("km", teksAtauKosong(baris.km));
    isiKontrol("warna", teksAtauKosong(baris.warna));
    isiKontrol("transmisi", teksAtauKosong(baris.transmisi));
    isiKontrol("bbm", teksAtauKosong(baris.bbm));
    isiKontrol("pajak_aktif", baris.pajak_aktif === true ? "true" : baris.pajak_aktif === false ? "false" : "");
    isiKontrol("terjual", baris.terjual === true ? "true" : "false");
    isiKontrol("catatan", teksAtauKosong(baris.catatan));
    isiFotoLama(baris.foto);
    aturSibukForm(sibuk);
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

  /* ---------- Foto mobil (tugas 3b) ---------- */

  function fotoTersedia() {
    return Boolean(F && D.el("input-foto") && D.el("daftar-foto"));
  }

  function pathFotoSah(path) {
    return Boolean(F && typeof F.pathSah === "function" && F.pathSah(path));
  }

  function terkunciForm() {
    return sibuk || memprosesFoto;
  }

  function aturStatusFoto(teks) {
    const kotak = D.el("foto-status");
    if (!kotak) return;
    kotak.classList.remove("galat-foto");
    kotak.setAttribute("role", "status");
    kotak.setAttribute("aria-live", "polite");
    kotak.textContent = teks;
    kotak.hidden = teks === "";
  }

  function gulirKeKotak(kotak) {
    if (!kotak || typeof kotak.scrollIntoView !== "function") return;
    try {
      kotak.scrollIntoView({ block: "nearest", inline: "nearest" });
    } catch (galat) {
      try {
        kotak.scrollIntoView();
      } catch (galatLagi) {
        // Best-effort; pesan tetap tampil walau browser menolak menggulir.
      }
    }
  }

  /* Pesan penolakan/galat unggah foto memakai #foto-status tepat di bawah input
     dengan role="alert", lalu digulirkan agar terlihat tanpa menggulir manual. */
  function tampilGalatFoto(pesan) {
    const kotak = D.el("foto-status");
    if (!kotak) {
      D.pesanGalat(pesan);
      return;
    }
    kotak.hidden = false;
    kotak.setAttribute("role", "alert");
    kotak.setAttribute("aria-live", "assertive");
    kotak.classList.add("galat-foto");
    kotak.textContent = pesan;
    if (pesan !== "") gulirKeKotak(kotak);
  }

  function buangUrlFoto(entri) {
    if (!entri || entri.sumber !== "baru" || !entri.url) return;
    try {
      URL.revokeObjectURL(entri.url);
    } catch (galat) {
      // Best-effort.
    }
    entri.url = "";
  }

  function lepasSemuaUrlFoto() {
    for (const entri of fotoForm) buangUrlFoto(entri);
  }

  function resetFoto() {
    lepasSemuaUrlFoto();
    fotoForm = [];
    fotoDibuang = [];
    const input = D.el("input-foto");
    if (input) input.value = "";
    renderFoto();
    aturStatusFoto("");
  }

  function isiFotoLama(foto) {
    lepasSemuaUrlFoto();
    fotoForm = [];
    fotoDibuang = [];
    if (Array.isArray(foto)) {
      for (const path of foto) {
        if (typeof path !== "string" || path === "") continue;
        if (pathFotoSah(path)) fotoForm.push({ sumber: "lama", path: path });
        else fotoForm.push({ sumber: "lama", tidakSah: true });
      }
    }
    renderFoto();
    aturStatusFoto("");
  }

  function perbaruiTombolFoto() {
    const daftar = D.el("daftar-foto");
    if (!daftar) return;
    const kunci = terkunciForm();
    const input = D.el("input-foto");
    if (input) input.disabled = kunci;
    const tombol = daftar.querySelectorAll("button[data-aksi-foto]");
    for (const t of tombol) {
      const aksi = t.getAttribute("data-aksi-foto");
      const i = Number(t.getAttribute("data-indeks"));
      let mati = kunci;
      if (!mati && aksi === "majukan") mati = !(i > 0);
      if (!mati && aksi === "mundurkan") mati = !(i >= 0 && i < fotoForm.length - 1);
      t.disabled = mati;
    }
  }

  function buatTombolFoto(aksi, teks, label, i) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "foto-" + aksi;
    tombol.textContent = teks;
    tombol.setAttribute("data-aksi-foto", aksi);
    tombol.setAttribute("data-indeks", String(i));
    tombol.setAttribute("aria-label", label);
    return tombol;
  }

  function renderFoto() {
    const daftar = D.el("daftar-foto");
    const kosong = D.el("foto-kosong");
    if (kosong) kosong.hidden = fotoForm.length > 0;
    if (!daftar) return;
    daftar.textContent = "";
    if (fotoForm.length === 0) return;
    const potongan = document.createDocumentFragment();
    for (let i = 0; i < fotoForm.length; i++) {
      const entri = fotoForm[i];
      const li = document.createElement("li");
      li.className = "foto-kartu";
      const urlLama = entri.sumber === "lama" && !entri.tidakSah ? (F ? F.urlPublik(db, entri.path) : "") : "";
      if (entri.sumber === "lama" && !urlLama) {
        const pengganti = document.createElement("span");
        pengganti.className = "foto-placeholder";
        pengganti.setAttribute("role", "img");
        pengganti.setAttribute("aria-label", "Foto " + (i + 1) + " tidak tersedia");
        pengganti.textContent = "Foto tidak tersedia";
        li.appendChild(pengganti);
      } else {
        const img = document.createElement("img");
        img.alt = "Foto " + (i + 1) + (i === 0 ? " (sampul)" : "");
        img.src = entri.sumber === "lama" ? urlLama : entri.url;
        li.appendChild(img);
      }
      const label = document.createElement("span");
      label.className = "foto-label";
      label.textContent = i === 0 ? "Sampul \u00b7 Foto 1" : "Foto " + (i + 1);
      li.appendChild(label);
      const aksi = document.createElement("div");
      aksi.className = "foto-aksi";
      aksi.appendChild(buatTombolFoto("majukan", "\u2039", "Majukan foto " + (i + 1), i));
      aksi.appendChild(buatTombolFoto("mundurkan", "\u203A", "Mundurkan foto " + (i + 1), i));
      aksi.appendChild(buatTombolFoto("hapus", "Hapus", "Hapus foto " + (i + 1), i));
      li.appendChild(aksi);
      potongan.appendChild(li);
    }
    daftar.appendChild(potongan);
    perbaruiTombolFoto();
  }

  function fokusFoto(indeks) {
    const daftar = D.el("daftar-foto");
    if (daftar && indeks >= 0) {
      const kandidat = daftar.querySelectorAll('button[data-indeks="' + indeks + '"]');
      for (const t of kandidat) {
        if (terlihat(t) && !t.disabled) {
          fokusKontrol(t);
          return;
        }
      }
    }
    const judul = D.el("judul-form");
    if (terlihat(judul)) fokusKontrol(judul);
  }

  function klikFoto(kejadian) {
    const target = kejadian.target;
    if (!target || typeof target.closest !== "function") return;
    const tombol = target.closest("button[data-aksi-foto]");
    if (!tombol) return;
    const daftar = D.el("daftar-foto");
    if (daftar && !daftar.contains(tombol)) return;
    if (terkunciForm()) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    const i = Number(tombol.getAttribute("data-indeks"));
    if (!Number.isInteger(i) || i < 0 || i >= fotoForm.length) return;
    const aksi = tombol.getAttribute("data-aksi-foto");
    if (aksi === "majukan" && i > 0) {
      const pindah = fotoForm[i];
      fotoForm[i] = fotoForm[i - 1];
      fotoForm[i - 1] = pindah;
      renderFoto();
      fokusFoto(i - 1);
    } else if (aksi === "mundurkan" && i < fotoForm.length - 1) {
      const pindah = fotoForm[i];
      fotoForm[i] = fotoForm[i + 1];
      fotoForm[i + 1] = pindah;
      renderFoto();
      fokusFoto(i + 1);
    } else if (aksi === "hapus") {
      const entri = fotoForm[i];
      if (entri.sumber === "lama") {
        if (!entri.tidakSah && fotoDibuang.indexOf(entri.path) === -1) fotoDibuang.push(entri.path);
      } else {
        buangUrlFoto(entri);
      }
      fotoForm.splice(i, 1);
      renderFoto();
      aturStatusFoto("");
      const berikut = i < fotoForm.length ? i : fotoForm.length - 1;
      if (berikut >= 0) fokusFoto(berikut);
      else {
        const input = D.el("input-foto");
        if (input) fokusKontrol(input);
      }
    }
  }

  async function pilihFoto(kejadian) {
    const input = kejadian && kejadian.target;
    if (!input || !input.files) return;
    const daftarBerkas = Array.from(input.files);
    input.value = "";
    if (daftarBerkas.length === 0) return;
    aturStatusFoto("");
    if (!fotoTersedia()) {
      D.pesanGalat("Fitur foto gagal dimuat. Muat ulang halaman.");
      return;
    }
    if (terkunciForm()) {
      tampilGalatFoto(PESAN_SIBUK);
      return;
    }
    if (fotoForm.length + daftarBerkas.length > F.BATAS_BERKAS) {
      tampilGalatFoto("Maksimal 30 foto per mobil. Hapus sebagian foto dulu.");
      fokusKontrol(input);
      return;
    }

    const nomor = generasi;
    memprosesFoto = true;
    aturSibukForm(true);
    aturStatusFoto("Memeriksa foto\u2026");
    const sementara = [];
    let tahapLanjut = false;
    try {
      for (let i = 0; i < daftarBerkas.length; i++) {
        aturStatusFoto("Memeriksa foto " + (i + 1) + " dari " + daftarBerkas.length + "\u2026");
        const periksa = await F.periksaBerkas(daftarBerkas[i]);
        if (!periksa.ok) {
          const galat = new Error(periksa.pesan);
          galat.pesanFoto = periksa.pesan;
          throw galat;
        }
      }
      for (let i = 0; i < daftarBerkas.length; i++) {
        aturStatusFoto("Memproses foto " + (i + 1) + " dari " + daftarBerkas.length + "\u2026");
        const blob = await F.kecilkanKeJpeg(daftarBerkas[i]);
        if (blob && typeof blob.tahapKecil === "number" && blob.tahapKecil > 1) tahapLanjut = true;
        if (nomor !== generasi) {
          for (const entri of sementara) buangUrlFoto(entri);
          return;
        }
        const url = URL.createObjectURL(blob);
        sementara.push({ sumber: "baru", blob: blob, url: url });
      }
      if (nomor !== generasi) {
        for (const entri of sementara) buangUrlFoto(entri);
        return;
      }
      const tambahan = sementara.slice();
      sementara.length = 0;
      for (const entri of tambahan) fotoForm.push(entri);
      renderFoto();
      aturStatusFoto(daftarBerkas.length + " foto ditambahkan." +
        (tahapLanjut ? " Sebagian foto diperkecil lebih dari satu tahap agar muat di bawah 2 MB." : "") +
        " Atur urutan lalu tekan Simpan.");
    } catch (galat) {
      for (const entri of sementara) buangUrlFoto(entri);
      if (nomor === generasi) {
        aturStatusFoto("");
        tampilGalatFoto(galat && galat.pesanFoto ? galat.pesanFoto : "Gagal memproses foto. Coba lagi.");
      }
    } finally {
      if (nomor === generasi) {
        memprosesFoto = false;
        aturSibukForm(sibuk);
        const aktif = document.activeElement;
        if ((!aktif || aktif === document.body || aktif === document.documentElement) && !input.disabled) {
          fokusKontrol(input);
        }
      }
    }
  }

  async function bersihkanObjekFoto(paths) {
    const daftar = Array.isArray(paths) ? paths.filter(pathFotoSah) : [];
    if (daftar.length === 0) return true;
    if (!F) return false;
    try {
      const hasil = await F.hapusFoto(db, daftar);
      return Boolean(hasil && !hasil.error);
    } catch (galat) {
      return false;
    }
  }

  function gabungPesanBersih(pesan, gagalBersih) {
    if (!gagalBersih) return pesan;
    return pesan + " " + PESAN_BERSIH_GAGAL;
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
    let hargaDigit = "";
    if (/^\d+$/.test(hargaTeks)) hargaDigit = hargaTeks;
    else if (/^\d{1,3}(?:\.\d{3})+$/.test(hargaTeks)) hargaDigit = hargaTeks.replace(/\./g, "");
    if (!/^\d+$/.test(hargaDigit)) {
      return galatIsian("Harga harus angka bulat lebih dari 0.", "harga");
    }
    const harga = Number(hargaDigit);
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
    perbaruiTombolFoto();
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
  function tampilGalatTulis(galat, konteks, gagalBersih, dekatFoto) {
    let pesan = galat && typeof galat.pesanFoto === "string" && galat.pesanFoto !== ""
      ? galat.pesanFoto
      : D.pesanGalatDb(galat, konteks);
    pesan = gabungPesanBersih(pesan, gagalBersih === true);
    if (galat && D.galatSesiDb(galat)) {
      if (typeof sesiTurun === "function") sesiTurun(pesan);
      else D.pesanGalat(pesan);
      return;
    }
    if (dekatFoto === true) {
      tampilGalatFoto(pesan);
      return;
    }
    D.pesanGalat(pesan);
    gulirKeKotak(D.el("galat"));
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

  async function dataHilang(nomor, gagalBersih) {
    const sah = await pastikanSah();
    if (!sah) return;
    if (nomor !== generasi) return;
    D.pesanGalat(gabungPesanBersih("Perubahan tidak diterapkan. Periksa sesi, lalu muat ulang daftar.", gagalBersih === true));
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
    if (memprosesFoto) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    sembunyikanGalatHarga();

    const isian = bacaIsian();
    if (!isian.sah) {
      D.pesanGalat(isian.pesan);
      fokusKontrol(isian.kontrol);
      return;
    }

    const ubah = idAktif !== null && idAktif !== undefined;
    const id = idAktif;
    const nomor = generasi;
    const pakaiFoto = fotoTersedia();
    const baru = pakaiFoto
      ? fotoForm.filter(function (entri) { return entri.sumber === "baru"; })
      : [];
    const dibuang = pakaiFoto ? fotoDibuang.slice() : [];
    const petaPath = new Map();
    const terunggah = [];
    aturStatusFoto("");
    sibuk = true;
    aturSibukForm(true);

    try {
      const sah = await pastikanSah();
      if (!sah) return;

      if (pakaiFoto) {
        for (let i = 0; i < baru.length; i++) {
          if (nomor !== generasi) {
            await bersihkanObjekFoto(terunggah);
            return;
          }
          aturStatusFoto("Mengunggah foto " + (i + 1) + " dari " + baru.length + "\u2026");
          let nama;
          try {
            nama = F.namaBaru();
          } catch (galatNama) {
            const bersih = await bersihkanObjekFoto(terunggah);
            if (nomor === generasi) {
              aturStatusFoto("");
              tampilGalatTulis(galatNama, "foto", !bersih, true);
            }
            return;
          }
          const unggah = await F.unggahFoto(db, baru[i].blob, nama);
          if (!unggah || unggah.error) {
            const bersih = await bersihkanObjekFoto(terunggah);
            if (nomor === generasi) {
              aturStatusFoto("");
              tampilGalatTulis(unggah ? unggah.error : new Error("unggah gagal"), "foto", !bersih, true);
            }
            return;
          }
          terunggah.push(nama);
          petaPath.set(baru[i], nama);
        }
        if (nomor !== generasi) {
          await bersihkanObjekFoto(terunggah);
          return;
        }
        aturStatusFoto("");
      }

      // Periksa ulang level sesi setelah unggahan sebelum menulis baris.
      const sahSetelahUnggah = await pastikanSah();
      if (!sahSetelahUnggah) {
        const bersih = await bersihkanObjekFoto(terunggah);
        if (nomor === generasi && !bersih) {
          const kotakGalat = D.el("galat");
          const pesanAda = kotakGalat && typeof kotakGalat.textContent === "string" && kotakGalat.textContent.trim() !== ""
            ? kotakGalat.textContent.trim()
            : "Perubahan tidak diterapkan. Periksa sesi, lalu muat ulang daftar.";
          D.pesanGalat(gabungPesanBersih(pesanAda, true));
        }
        return;
      }

      const payload = Object.assign({}, isian.payload);
      if (pakaiFoto) {
        payload.foto = fotoForm
          .filter(function (entri) { return !(entri.sumber === "lama" && entri.tidakSah); })
          .map(function (entri) {
            return entri.sumber === "lama" ? entri.path : petaPath.get(entri);
          });
      }

      const hasil = await jalankanTulis(function () {
        if (ubah) return db.from("mobil").update(payload).eq("id", id).select("id");
        return db.from("mobil").insert(payload).select("id").single();
      });

      // Baris tidak jadi ditulis (galat atau 0 baris) walau tampilan sudah basi:
      // objek baru tetap dibersihkan supaya tidak tertinggal tanpa pemilik.
      const galat = hasil ? hasil.error : null;
      const data = hasil ? hasil.data : null;
      const berhasil = !galat && (ubah ? adaSatuBaris(data) : adaHasilInsert(data));

      // Aksi lain yang lebih baru membuat hasil ini basi: jangan sentuh tampilan.
      if (nomor !== generasi) {
        if (berhasil) {
          if (dibuang.length > 0) await bersihkanObjekFoto(dibuang);
        } else {
          await bersihkanObjekFoto(terunggah);
        }
        return;
      }

      if (galat) {
        const bersih = await bersihkanObjekFoto(terunggah);
        aturStatusFoto("");
        tampilGalatTulis(galat, "simpan", !bersih);
        return;
      }

      if (!berhasil) {
        const bersih = await bersihkanObjekFoto(terunggah);
        aturStatusFoto("");
        await dataHilang(nomor, !bersih);
        return;
      }

      let gagalBersih = false;
      if (dibuang.length > 0) {
        gagalBersih = !(await bersihkanObjekFoto(dibuang));
      }

      idAktif = null;
      resetFoto();
      tampilkanStok();
      D.pesanStatus(gagalBersih
        ? "Mobil disimpan. Sebagian foto lama gagal dihapus dari penyimpanan."
        : "Mobil disimpan.");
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
    const baris = cariBaris(id);
    const paths = baris && Array.isArray(baris.foto)
      ? baris.foto.filter(pathFotoSah)
      : [];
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

      // Foto hanya dihapus setelah baris benar-benar terhapus; kegagalan storage tidak membatalkan hapus baris.
      let gagalBersih = false;
      if (paths.length > 0) {
        gagalBersih = !(await bersihkanObjekFoto(paths));
      }

      if (dariForm) {
        resetFoto();
        tampilkanStok();
      }
      idAktif = null;
      D.pesanStatus(gagalBersih
        ? "Mobil dihapus. Sebagian foto gagal dihapus dari penyimpanan."
        : "Mobil dihapus.");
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
    if (terkunciForm()) {
      D.pesanGalat(PESAN_SIBUK);
      return;
    }
    if (!konfirmasiHapus(namaMobil(baris))) return;
    hapusMobil(baris.id, false);
  }

  function hapusDariForm() {
    if (terkunciForm()) {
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

    const inputHarga = kontrolForm("harga");
    if (inputHarga) {
      inputHarga.addEventListener("input", tanganiInputHarga);
      inputHarga.addEventListener("keydown", tanganiTombolHarga);
      inputHarga.addEventListener("beforeinput", tanganiSebelumInputHarga);
      inputHarga.addEventListener("paste", tanganiTempelHarga);
      inputHarga.addEventListener("drop", tanganiJatuhHarga);
    }

    const kembali = D.el("kembali-stok");
    if (kembali) {
      kembali.addEventListener("click", function () {
        if (terkunciForm()) {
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
        if (terkunciForm()) {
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

    const inputFoto = D.el("input-foto");
    if (inputFoto) inputFoto.addEventListener("change", pilihFoto);
    const daftarFoto = D.el("daftar-foto");
    if (daftarFoto) daftarFoto.addEventListener("click", klikFoto);
    renderFoto();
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

  function bersihkanFotoForm() {
    memprosesFoto = false;
    resetFoto();
    aturSibukForm(sibuk);
  }

  function bersihkan() {
    generasi++;
    mobil = [];
    idAktif = null;
    bersihkanFotoForm();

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
