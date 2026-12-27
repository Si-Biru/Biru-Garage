/* Beranda publik: baca stok lewat kunci publishable, render tanpa HTML mentah.
   Halaman ini sengaja tidak memakai dasar.js/admin agar tidak menyentuh sesi admin. */
(function () {
  "use strict";

  const KOLOM = "id,nama,merek,tahun,harga,km,transmisi,warna,foto,terjual,dibuat";
  const POLA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;
  const PESAN_WA_UMUM = "Halo admin Biru Garage, saya mau tanya soal mobil.";

  const $ = function (id) { return document.getElementById(id); };

  let db = null;
  let urutanMuat = 0;
  let tabTautan = [];
  let pitaDasar = "BIRU GARAGE ✦ ";
  let kartuMobil = [];
  let saring = { cari: "", merek: "", tahun: "", harga: "", transmisi: "semua" };
  let timerStatus = null;

  const TUNDA_STATUS = 300; /* ms saat mengetik */
  const BATAS_MUAT_FOTO = 12000; /* ms; setelah ini tawarkan coba lagi tanpa membuang gambar */
  const KECEPATAN_PITA = 55; /* px per detik */
  const LEBAR_PITA_CADANGAN = 1280;
  const SALINAN_PITA_CADANGAN = 8;
  const DURASI_PITA_CADANGAN = 24;

  function teks(nilai) {
    return nilai === null || nilai === undefined ? "" : String(nilai);
  }

  function angka(nilai) {
    const n = Number(nilai);
    return Number.isFinite(n) ? n : null;
  }

  function formatHarga(nilai) {
    const n = angka(nilai);
    if (n === null) return "Harga belum tersedia";
    if (n >= 1000000000) {
      return "Rp " + (n / 1000000000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " M";
    }
    if (n >= 1000000) {
      return "Rp " + (n / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt";
    }
    return "Rp " + n.toLocaleString("id-ID");
  }

  function formatKm(nilai) {
    const n = angka(nilai);
    return n === null ? "Kilometer belum tersedia" : n.toLocaleString("id-ID") + " km";
  }

  function pathSah(path) {
    return typeof path === "string" && POLA_PATH.test(path);
  }

  function fotoPertama(foto) {
    if (!Array.isArray(foto)) return "";
    for (let i = 0; i < foto.length; i += 1) {
      if (pathSah(foto[i])) return foto[i];
    }
    return "";
  }

  function urlFoto(path) {
    if (!db || !pathSah(path)) return "";
    try {
      const hasil = db.storage.from("foto").getPublicUrl(path);
      return hasil && hasil.data && typeof hasil.data.publicUrl === "string" ? hasil.data.publicUrl : "";
    } catch (galat) {
      return "";
    }
  }

  function nomorWa() {
    const wa = typeof KONTAK === "object" && KONTAK ? teks(KONTAK.wa).trim() : "";
    return /^62\d{6,}$/.test(wa) ? wa : "";
  }

  function pesanWaMobil(mobil) {
    const nama = teks(mobil && mobil.nama).trim() || "yang ada di website";
    const tahun = teks(mobil && mobil.tahun).trim();
    return "Halo admin Biru Garage, saya mau tanya mobil " + nama + (tahun ? " tahun " + tahun : "") + ".";
  }

  function setTautanWa(tautan, pesan) {
    const wa = nomorWa();
    if (!wa) {
      tautan.hidden = true;
      tautan.removeAttribute("href");
      return;
    }
    tautan.hidden = false;
    tautan.href = "https://wa.me/" + wa + "?text=" + encodeURIComponent(pesan);
    tautan.target = "_blank";
    tautan.rel = "noopener noreferrer";
  }

  function placeholderFoto(nama) {
    const kotak = document.createElement("div");
    kotak.className = "foto-kosong";
    kotak.setAttribute("role", "img");
    kotak.setAttribute("aria-label", "Foto " + nama + " belum tersedia");
    kotak.textContent = "Foto belum tersedia";
    return kotak;
  }

  function urlFotoUlang(url, percobaan) {
    if (!url || !(percobaan > 0)) return url;
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "ulang=" + percobaan;
  }

  function idSah(mobil) {
    const id = teks(mobil && mobil.id).trim();
    return /^[0-9]+$/.test(id) ? id : "";
  }

  function setTautanDetail(tautan, mobil) {
    if (!tautan) return;
    const id = idSah(mobil);
    const nama = (teks(mobil && mobil.nama).trim() || "Mobil") + (teks(mobil && mobil.tahun).trim() ? " " + teks(mobil && mobil.tahun).trim() : "");
    if (!id) {
      tautan.hidden = true;
      tautan.removeAttribute("href");
      tautan.removeAttribute("aria-label");
      return;
    }
    tautan.hidden = false;
    tautan.href = "/detail.html?id=" + id;
    tautan.setAttribute("aria-label", "Lihat detail " + nama);
  }

  function tampilStatusFoto(bingkai, keadaan, urlDasar, nama, percobaan, prioritas) {
    bingkai.removeAttribute("aria-busy");
    const lambat = keadaan === "lambat";
    const kelas = lambat ? "foto-lambat" : "foto-galat";
    const lama = bingkai.querySelector(".foto-lapisan.foto-lambat, .foto-lapisan.foto-galat");
    if (lama && lama.classList.contains(kelas)) return;
    if (lama) lama.remove();
    const lap = document.createElement("div");
    lap.className = "foto-lapisan " + kelas;
    const pesan = document.createElement("span");
    pesan.className = "foto-status-teks";
    pesan.setAttribute("role", lambat ? "status" : "alert");
    pesan.textContent = lambat ? "Foto masih dimuat..." : "Foto gagal dimuat";
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "tombol-coba-foto";
    tombol.textContent = "Coba lagi";
    tombol.addEventListener("click", function () {
      muatFotoBingkai(bingkai, urlDasar, nama, percobaan + 1, prioritas);
    });
    lap.append(pesan, tombol);
    bingkai.append(lap);
  }

  function muatFotoBingkai(bingkai, urlDasar, nama, percobaan, prioritas) {
    const token = (bingkai.__fotoToken || 0) + 1;
    bingkai.__fotoToken = token;
    function masih() { return bingkai.__fotoToken === token; }

    bingkai.replaceChildren();
    bingkai.setAttribute("aria-busy", "true");

    const gambar = document.createElement("img");
    gambar.className = "foto-mobil-gambar";
    gambar.alt = "Foto " + nama;
    gambar.loading = prioritas ? "eager" : "lazy";
    gambar.decoding = "async";

    const lapisan = document.createElement("div");
    lapisan.className = "foto-lapisan foto-memuat";
    const pesan = document.createElement("span");
    pesan.className = "foto-status-teks";
    pesan.setAttribute("role", "status");
    pesan.textContent = "Memuat foto...";
    lapisan.append(pesan);

    let selesai = false;
    let timer = null;

    function bersih() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function siap() {
      if (selesai || !masih()) return;
      selesai = true;
      bersih();
      gambar.classList.add("foto-siap");
      bingkai.removeAttribute("aria-busy");
      const semuaLapisan = bingkai.querySelectorAll(".foto-lapisan");
      for (let i = 0; i < semuaLapisan.length; i += 1) semuaLapisan[i].remove();
    }

    function gagal() {
      if (selesai || !masih()) return;
      selesai = true;
      bersih();
      if (gambar.parentNode === bingkai) gambar.remove();
      if (lapisan.parentNode === bingkai) lapisan.remove();
      tampilStatusFoto(bingkai, "galat", urlDasar, nama, percobaan, prioritas);
    }

    function lambat() {
      if (selesai || !masih()) return;
      /* Gambar tetap dibiarkan dimuat; tawarkan coba lagi dengan teks masih dimuat. */
      if (lapisan.parentNode === bingkai) lapisan.remove();
      tampilStatusFoto(bingkai, "lambat", urlDasar, nama, percobaan, prioritas);
    }

    gambar.addEventListener("load", siap);
    gambar.addEventListener("error", gagal);
    bingkai.append(gambar, lapisan);
    timer = setTimeout(lambat, BATAS_MUAT_FOTO);
    gambar.src = urlFotoUlang(urlDasar, percobaan);
    if (gambar.complete && gambar.naturalWidth > 0) siap();
  }

  function isiBingkai(bingkai, mobil, prioritas) {
    const nama = teks(mobil && mobil.nama).trim() || "Mobil";
    bingkai.__fotoToken = (bingkai.__fotoToken || 0) + 1;
    bingkai.replaceChildren();
    bingkai.removeAttribute("aria-busy");

    const path = fotoPertama(mobil && mobil.foto);
    const url = path ? urlFoto(path) : "";
    if (!url) {
      bingkai.append(placeholderFoto(nama));
      return;
    }
    muatFotoBingkai(bingkai, url, nama, 0, prioritas);
  }

  function buatBingkai(mobil, prioritas) {
    const bingkai = document.createElement("div");
    bingkai.className = "bingkai-foto";
    isiBingkai(bingkai, mobil, prioritas);
    return bingkai;
  }

  function buatPil(isi) {
    const pil = document.createElement("span");
    pil.className = "pil";
    pil.textContent = isi;
    return pil;
  }

  function buatKartu(mobil) {
    const kartu = document.createElement("article");
    kartu.className = "kartu-mobil" + (mobil.terjual ? " terjual" : "");

    const foto = document.createElement("div");
    foto.className = "kartu-foto";

    const tahun = document.createElement("span");
    tahun.className = "tahun-bayangan";
    tahun.setAttribute("aria-hidden", "true");
    tahun.textContent = teks(mobil.tahun);

    const tautanFoto = document.createElement("a");
    tautanFoto.className = "tautan-tutup";
    setTautanDetail(tautanFoto, mobil);

    const lencana = document.createElement("span");
    lencana.className = "lencana" + (mobil.terjual ? " lencana-terjual" : "");
    lencana.textContent = mobil.terjual ? "Terjual" : (teks(mobil.transmisi) || "Mobil");

    foto.append(tahun, tautanFoto, buatBingkai(mobil, false), lencana);

    const info = document.createElement("div");
    info.className = "info-kartu";

    const nama = document.createElement("h3");
    const namaTeks = teks(mobil.nama).trim() || "Mobil";
    const id = idSah(mobil);
    if (id) {
      const tautanNama = document.createElement("a");
      tautanNama.href = "/detail.html?id=" + id;
      tautanNama.textContent = namaTeks;
      nama.append(tautanNama);
    } else {
      nama.textContent = namaTeks;
    }

    const pil = document.createElement("div");
    pil.className = "pil-baris";
    [teks(mobil.tahun), formatKm(mobil.km), teks(mobil.transmisi)].forEach(function (isi) {
      if (isi) pil.append(buatPil(isi));
    });

    const hargaBaris = document.createElement("div");
    hargaBaris.className = "harga-baris";

    const harga = document.createElement("span");
    harga.className = "harga";
    harga.textContent = formatHarga(mobil.harga);

    hargaBaris.append(harga);
    if (!mobil.terjual) {
      const tautanWa = document.createElement("a");
      tautanWa.className = "tombol-kartu";
      tautanWa.textContent = "Tanya lewat WhatsApp";
      tautanWa.setAttribute("aria-label", "Tanya " + namaTeks + " lewat WhatsApp");
      setTautanWa(tautanWa, pesanWaMobil(mobil));
      hargaBaris.append(tautanWa);
    }

    info.append(nama, pil, hargaBaris);
    kartu.append(foto, info);
    return kartu;
  }

  function isiHero(mobil) {
    const unit = $("hero-unit");
    const kosong = $("hero-kosong");
    const tautan = $("hero-tautan");
    if (!mobil) {
      unit.hidden = true;
      kosong.hidden = false;
      setTautanDetail(tautan, null);
      return;
    }
    unit.hidden = false;
    kosong.hidden = true;
    setTautanDetail(tautan, mobil);
    isiBingkai($("hero-foto"), mobil, true);
    $("hero-nama").textContent = (teks(mobil.nama).trim() + " " + teks(mobil.tahun)).trim();
    $("hero-harga").textContent = formatHarga(mobil.harga);
  }

  function isiBaru(mobil) {
    const bagian = $("baru");
    if (!mobil) {
      bagian.hidden = true;
      setTautanDetail($("baru-foto-tautan"), null);
      $("baru-wa").hidden = true;
      $("baru-wa").removeAttribute("href");
      return;
    }
    bagian.hidden = false;
    setTautanDetail($("baru-foto-tautan"), mobil);
    isiBingkai($("baru-foto"), mobil, true);

    const judul = $("judul-baru");
    const teksJudul = (teks(mobil.nama).trim() + " " + teks(mobil.tahun)).trim();
    const id = idSah(mobil);
    if (id) {
      const tautanJudul = document.createElement("a");
      tautanJudul.href = "/detail.html?id=" + id;
      tautanJudul.textContent = teksJudul;
      judul.replaceChildren(tautanJudul);
    } else {
      judul.textContent = teksJudul;
    }

    const daftar = $("baru-spesifikasi");
    daftar.replaceChildren();
    [
      ["Tahun", teks(mobil.tahun)],
      ["Warna", teks(mobil.warna).trim() || "-"],
      ["Transmisi", teks(mobil.transmisi)],
      ["Harga", formatHarga(mobil.harga)]
    ].forEach(function (pasangan) {
      const kotak = document.createElement("div");
      const label = document.createElement("dt");
      const nilai = document.createElement("dd");
      label.textContent = pasangan[0];
      nilai.textContent = pasangan[1];
      kotak.append(label, nilai);
      daftar.append(kotak);
    });

    const tautanWa = $("baru-wa");
    if (mobil.terjual) {
      tautanWa.hidden = true;
      tautanWa.removeAttribute("href");
    } else {
      setTautanWa(tautanWa, pesanWaMobil(mobil));
    }
  }

  function aturUlangPita() {
    const pita = document.querySelector(".pita");
    const isi = $("pita-isi");
    if (!pita || !isi) return;
    const dasar = pitaDasar || "BIRU GARAGE ✦ ";
    isi.textContent = dasar;
    const lebarSatu = isi.getBoundingClientRect().width;
    const lebarPita = pita.clientWidth || window.innerWidth || LEBAR_PITA_CADANGAN;
    if (!(lebarSatu > 0)) {
      isi.textContent = dasar.repeat(SALINAN_PITA_CADANGAN);
      isi.style.animationDuration = DURASI_PITA_CADANGAN + "s";
      return;
    }
    const setengah = Math.max(1, Math.ceil(lebarPita / lebarSatu) + 1);
    isi.textContent = dasar.repeat(setengah * 2);
    const lebarPenuh = isi.getBoundingClientRect().width;
    if (!(lebarPenuh > 0)) {
      isi.style.animationDuration = DURASI_PITA_CADANGAN + "s";
      return;
    }
    const durasi = Math.max(lebarPenuh / 2 / KECEPATAN_PITA, 0.001);
    isi.style.animationDuration = durasi.toFixed(3) + "s";
  }

  function isiPita(daftar) {
    const merek = daftarMerek(daftar).map(function (item) { return item.nama; });
    pitaDasar = merek.length ? merek.join(" ✦ ") + " ✦ " : "BIRU GARAGE ✦ ";
    aturUlangPita();
  }

  function aturAlat(ada) {
    $("alat-stok").hidden = !ada;
  }

  /* Satu-satunya wilayah live: memuat, kosong, dan ringkasan hasil.
     Galat memakai fokus ke kotaknya agar dibacakan sekali, bukan live/alert. */
  function tulisStatus(pesan, sebagaiKotak) {
    const status = $("status-mobil");
    status.classList.toggle("kotak-kosong", Boolean(sebagaiKotak));
    status.hidden = !pesan;
    status.textContent = pesan;
  }

  function aturStatus(pesan, sebagaiKotak, tunda) {
    if (timerStatus !== null) {
      clearTimeout(timerStatus);
      timerStatus = null;
    }
    if (tunda) {
      timerStatus = setTimeout(function () {
        timerStatus = null;
        tulisStatus(pesan, sebagaiKotak);
      }, TUNDA_STATUS);
      return;
    }
    tulisStatus(pesan, sebagaiKotak);
  }

  function aturKontrol(ada) {
    $("kepala-alat").hidden = !ada;
    $("saring-stok").hidden = !ada;
  }

  function selesaiMemuat() {
    $("kerangka-mobil").hidden = true;
  }

  function tampilMemuat() {
    $("kerangka-mobil").hidden = false;
    $("daftar-mobil").hidden = true;
    $("galat-mobil").hidden = true;
    aturKontrol(false);
    aturStatus("Memuat stok mobil…", false);
    aturAlat(false);
  }

  function tampilKosong(pesan) {
    selesaiMemuat();
    $("hero-kosong").hidden = true;
    $("daftar-mobil").hidden = true;
    $("galat-mobil").hidden = true;
    aturKontrol(false);
    aturStatus(pesan, true);
    aturAlat(false);
  }

  function tampilGalat(pesan) {
    selesaiMemuat();
    aturStatus("", false);
    $("daftar-mobil").hidden = true;
    const galat = $("galat-mobil");
    $("teks-galat-mobil").textContent = pesan;
    galat.hidden = false;
    aturKontrol(false);
    aturAlat(false);
    try {
      galat.focus({ preventScroll: true });
    } catch (galatFokus) {
      galat.focus();
    }
  }

  function hitungRingkasan(daftar) {
    const tersedia = daftar.filter(function (mobil) { return !mobil.terjual; }).length;
    return { total: daftar.length, tersedia: tersedia, terjual: daftar.length - tersedia };
  }

  function ringkasan(daftar) {
    const hitung = hitungRingkasan(daftar);
    return hitung.tersedia + " mobil tersedia" + (hitung.terjual ? " · " + hitung.terjual + " sudah terjual" : "") + ".";
  }

  function ringkasanSaring(daftar) {
    const hitung = hitungRingkasan(daftar);
    return hitung.total + " mobil cocok: " + hitung.tersedia + " tersedia" + (hitung.terjual ? " · " + hitung.terjual + " sudah terjual" : "") + ".";
  }

  function normalTeks(nilai) {
    return teks(nilai).toLocaleLowerCase("id-ID").replace(/\s+/g, " ").trim();
  }

  function kunciMerek(nilai) {
    return normalTeks(nilai);
  }

  /* Satu sumber daftar merek untuk pita dan pilihan filter.
     Kunci digabung tanpa membedakan huruf besar/kecil; tampilan diawali
     huruf besar tanpa mengubah sisa huruf (BMW tetap BMW). */
  function daftarMerek(daftar) {
    const peta = new Map();
    daftar.forEach(function (mobil) {
      const bersih = teks(mobil && mobil.merek).replace(/\s+/g, " ").trim();
      const kunci = kunciMerek(bersih);
      if (!kunci) return;
      const adaBesar = bersih !== bersih.toLocaleLowerCase("id-ID");
      const adaLower = bersih !== bersih.toLocaleUpperCase("id-ID");
      const bobot = adaBesar && adaLower ? 2 : (adaBesar ? 1 : 0);
      const tampil = bersih.charAt(0).toLocaleUpperCase("id-ID") + bersih.slice(1);
      if (!peta.has(kunci) || bobot > peta.get(kunci).bobot) {
        peta.set(kunci, { nama: tampil, bobot: bobot });
      }
    });
    return Array.from(peta.entries()).map(function (pasangan) {
      return { kunci: pasangan[0], nama: pasangan[1].nama };
    }).sort(function (a, b) {
      return a.nama.localeCompare(b.nama, "id");
    });
  }

  function cocokCari(mobil, kueri) {
    const dicari = normalTeks(kueri);
    if (!dicari) return true;
    return normalTeks(teks(mobil.merek) + " " + teks(mobil.nama)).indexOf(dicari) !== -1;
  }

  function cocokHarga(harga, rentang) {
    if (!rentang) return true;
    if (harga === null || harga === undefined || teks(harga).trim() === "") return false;
    const n = angka(harga);
    if (n === null) return false;
    if (rentang === "bawah100") return n < 100000000;
    if (rentang === "100-200") return n >= 100000000 && n < 200000000;
    if (rentang === "200-300") return n >= 200000000 && n < 300000000;
    if (rentang === "mulai300") return n >= 300000000;
    return true;
  }

  function cocokMobil(mobil) {
    if (!cocokCari(mobil, saring.cari)) return false;
    if (saring.merek && kunciMerek(mobil.merek) !== saring.merek) return false;
    if (saring.tahun && teks(mobil.tahun).trim() !== saring.tahun) return false;
    if (!cocokHarga(mobil.harga, saring.harga)) return false;
    if (saring.transmisi !== "semua" && normalTeks(mobil.transmisi) !== saring.transmisi) return false;
    return true;
  }

  function adaFilterAktif() {
    return normalTeks(saring.cari) !== "" || saring.merek !== "" || saring.tahun !== "" || saring.harga !== "" || saring.transmisi !== "semua";
  }

  function isiSelect(select, labelAwal, opsi, terpilih) {
    select.replaceChildren();
    const awal = document.createElement("option");
    awal.value = "";
    awal.textContent = labelAwal;
    select.append(awal);
    opsi.forEach(function (item) {
      const option = document.createElement("option");
      option.value = item.nilai;
      option.textContent = item.teks;
      select.append(option);
    });
    const ada = opsi.some(function (item) { return item.nilai === terpilih; });
    select.value = ada ? terpilih : "";
    return select.value;
  }

  function bangunOpsiSaring(daftar) {
    const petaTahun = new Map();
    daftar.forEach(function (mobil) {
      const tahun = teks(mobil.tahun).trim();
      if (tahun && !petaTahun.has(tahun)) petaTahun.set(tahun, tahun);
    });

    const opsiMerek = daftarMerek(daftar).map(function (item) {
      return { nilai: item.kunci, teks: item.nama };
    });

    const opsiTahun = Array.from(petaTahun.values()).sort(function (a, b) {
      const na = Number(a);
      const nb = Number(b);
      const fa = Number.isFinite(na);
      const fb = Number.isFinite(nb);
      if (fa && fb) return nb - na;
      if (fa !== fb) return fa ? -1 : 1;
      return b.localeCompare(a, "id", { numeric: true });
    }).map(function (tahun) {
      return { nilai: tahun, teks: tahun };
    });

    saring.merek = isiSelect($("filter-merek"), "Semua merek", opsiMerek, saring.merek);
    saring.tahun = isiSelect($("filter-tahun"), "Semua tahun", opsiTahun, saring.tahun);
  }

  function perbaruiChipTransmisi() {
    document.querySelectorAll("[data-transmisi]").forEach(function (tombol) {
      tombol.setAttribute("aria-pressed", tombol.getAttribute("data-transmisi") === saring.transmisi ? "true" : "false");
    });
  }

  function perbaruiTombolHapus() {
    $("hapus-filter").disabled = !adaFilterAktif();
  }

  function terapkanSaring(opsi) {
    const tunda = Boolean(opsi && opsi.tunda);
    const tampil = [];
    kartuMobil.forEach(function (item) {
      const cocok = cocokMobil(item.mobil);
      item.elemen.hidden = !cocok;
      if (cocok) tampil.push(item.mobil);
    });

    const wadah = $("daftar-mobil");
    const adaHasil = tampil.length > 0;
    wadah.hidden = !adaHasil;
    if (adaHasil) wadah.scrollLeft = 0;
    aturAlat(adaHasil);
    perbaruiTombolHapus();

    if (!adaHasil) {
      aturStatus("Tidak ada mobil yang cocok. Ubah pencarian atau tanya admin.", true, tunda);
      return;
    }
    aturStatus(adaFilterAktif() ? ringkasanSaring(tampil) : ringkasan(tampil), false, tunda);
  }

  function pasangSaring() {
    const cari = $("cari-mobil");
    const merek = $("filter-merek");
    const tahun = $("filter-tahun");
    const harga = $("filter-harga");

    cari.addEventListener("input", function () {
      saring.cari = cari.value;
      terapkanSaring({ tunda: true });
    });
    merek.addEventListener("change", function () {
      saring.merek = merek.value;
      terapkanSaring();
    });
    tahun.addEventListener("change", function () {
      saring.tahun = tahun.value;
      terapkanSaring();
    });
    harga.addEventListener("change", function () {
      saring.harga = harga.value;
      terapkanSaring();
    });
    document.querySelectorAll("[data-transmisi]").forEach(function (tombol) {
      tombol.addEventListener("click", function () {
        saring.transmisi = tombol.getAttribute("data-transmisi") || "semua";
        perbaruiChipTransmisi();
        terapkanSaring();
      });
    });
    $("hapus-filter").addEventListener("click", function () {
      saring = { cari: "", merek: "", tahun: "", harga: "", transmisi: "semua" };
      cari.value = "";
      merek.value = "";
      tahun.value = "";
      harga.value = "";
      perbaruiChipTransmisi();
      terapkanSaring();
      try {
        cari.focus({ preventScroll: true });
      } catch (galatFokus) {
        cari.focus();
      }
    });

    perbaruiChipTransmisi();
    perbaruiTombolHapus();
  }

  function pesanGalat(error) {
    const status = error && typeof error.status === "number" ? error.status : null;
    const pesan = error && error.message ? String(error.message) : "";
    if (status === 0 || /Failed to fetch|NetworkError/i.test(pesan)) {
      return "Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.";
    }
    if (status === 429) {
      return "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.";
    }
    if (status !== null && status >= 500 && status <= 599) {
      return "Server sedang bermasalah. Coba lagi beberapa saat.";
    }
    if (status === 401 || status === 403) {
      return "Stok mobil tidak bisa dibuka saat ini. Hubungi admin.";
    }
    return "Stok mobil gagal dimuat. Muat ulang halaman atau hubungi admin.";
  }

  function waktuDibuat(mobil) {
    const waktu = Date.parse(teks(mobil && mobil.dibuat));
    return Number.isFinite(waktu) ? waktu : 0;
  }

  function render(data) {
    const daftar = Array.isArray(data) ? data.filter(function (mobil) {
      return mobil && typeof mobil === "object";
    }) : [];

    daftar.sort(function (a, b) {
      const selisih = Number(Boolean(a.terjual)) - Number(Boolean(b.terjual));
      return selisih !== 0 ? selisih : waktuDibuat(b) - waktuDibuat(a);
    });

    const tersedia = daftar.filter(function (mobil) { return !mobil.terjual; });
    const terbaru = tersedia.length ? tersedia[0] : null;

    isiHero(terbaru);
    isiBaru(terbaru);
    isiPita(daftar);

    const wadah = $("daftar-mobil");
    wadah.replaceChildren();
    kartuMobil = [];

    if (!daftar.length) {
      bangunOpsiSaring(daftar);
      aturKontrol(false);
      tampilKosong("Belum ada mobil di stok saat ini. Hubungi admin lewat WhatsApp untuk melihat unit yang tersedia.");
      return;
    }

    $("galat-mobil").hidden = true;
    bangunOpsiSaring(daftar);
    aturKontrol(true);
    daftar.forEach(function (mobil) {
      const kartu = buatKartu(mobil);
      wadah.append(kartu);
      kartuMobil.push({ mobil: mobil, elemen: kartu });
    });
    selesaiMemuat();
    terapkanSaring();
  }

  async function muatStok() {
    if (!db) return;
    const nomor = ++urutanMuat;
    tampilMemuat();
    try {
      const hasil = await db
        .from("mobil")
        .select(KOLOM)
        .order("terjual", { ascending: true })
        .order("dibuat", { ascending: false });
      if (nomor !== urutanMuat) return;
      if (hasil.error) throw hasil.error;
      render(hasil.data);
    } catch (galat) {
      if (nomor !== urutanMuat) return;
      tampilGalat(pesanGalat(galat));
    }
  }

  function pasangKontak() {
    document.querySelectorAll("[data-wa]").forEach(function (tautan) {
      setTautanWa(tautan, PESAN_WA_UMUM);
    });

    const ig = typeof KONTAK === "object" && KONTAK ? teks(KONTAK.ig).trim().replace(/^@+/, "") : "";
    const tiktok = typeof KONTAK === "object" && KONTAK ? teks(KONTAK.tiktok).trim().replace(/^@+/, "") : "";

    const tautanIg = $("tautan-ig");
    if (ig) {
      tautanIg.hidden = false;
      tautanIg.href = "https://instagram.com/" + encodeURIComponent(ig);
    } else {
      tautanIg.hidden = true;
      tautanIg.removeAttribute("href");
    }

    const tautanTt = $("tautan-tt");
    if (tiktok) {
      tautanTt.hidden = false;
      tautanTt.href = "https://www.tiktok.com/@" + encodeURIComponent(tiktok);
    } else {
      tautanTt.hidden = true;
      tautanTt.removeAttribute("href");
    }
  }

  function pasangLokasi() {
    const showroom = typeof SHOWROOM === "object" && SHOWROOM ? SHOWROOM : {};
    const alamat = teks(showroom.alamat).trim();
    const jam = teks(showroom.jam).trim();
    const maps = teks(showroom.maps).trim();
    const ada = alamat.length > 0;

    document.querySelectorAll("[data-lokasi]").forEach(function (node) {
      node.hidden = !ada;
    });

    if (!ada) return;

    $("alamat-lokasi").textContent = alamat;
    $("alamat-footer").textContent = alamat;

    const jamLokasi = $("jam-lokasi");
    jamLokasi.textContent = jam ? "Buka: " + jam : "";
    jamLokasi.hidden = !jam;

    const jamFooter = $("jam-footer");
    jamFooter.textContent = jam;
    jamFooter.hidden = !jam;

    const mapsTautan = $("tautan-maps");
    if (/^https:\/\//i.test(maps)) {
      mapsTautan.href = maps;
      mapsTautan.hidden = false;
    } else {
      mapsTautan.removeAttribute("href");
      mapsTautan.hidden = true;
    }
  }

  function perbaruiTab() {
    if (!tabTautan.length) return;
    const tab = $("tab-bawah");
    const posisi = window.scrollY + window.innerHeight * 0.45;
    let aktif = 0;

    tabTautan.forEach(function (tautan, index) {
      const tujuan = document.querySelector(tautan.getAttribute("href"));
      if (!tujuan) return;
      const atas = tujuan.getBoundingClientRect().top + window.scrollY;
      if (atas <= posisi) aktif = index;
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      aktif = tabTautan.length - 1;
    }

    tabTautan.forEach(function (tautan, index) {
      if (index === aktif) {
        tautan.setAttribute("aria-current", "location");
      } else {
        tautan.removeAttribute("aria-current");
      }
    });
    tab.style.setProperty("--tab-aktif", String(aktif));
  }

  function aturTab() {
    const tab = $("tab-bawah");
    tabTautan = Array.prototype.slice.call(tab.querySelectorAll("a")).filter(function (tautan) {
      return !tautan.hidden;
    });
    tab.style.setProperty("--jumlah-tab", String(tabTautan.length || 1));
    perbaruiTab();
  }

  function pasangGeser() {
    const daftar = $("daftar-mobil");
    const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)");

    function geser(arah) {
      const kartu = daftar.querySelector(".kartu-mobil");
      const jarak = kartu ? kartu.getBoundingClientRect().width : 352;
      const gap = parseFloat(window.getComputedStyle(daftar).columnGap) || 24;
      daftar.scrollBy({
        left: arah * (jarak + gap),
        behavior: kurangiGerak.matches ? "auto" : "smooth"
      });
    }

    $("geser-kiri").addEventListener("click", function () { geser(-1); });
    $("geser-kanan").addEventListener("click", function () { geser(1); });
  }

  function kunciRahasia(kunci) {
    if (/^sb_secret_/i.test(kunci)) return true;
    const bagian = kunci.split(".");
    if (bagian.length !== 3) return false;
    try {
      const dasar64 = bagian[1].replace(/-/g, "+").replace(/_/g, "/");
      const muatan = JSON.parse(atob(dasar64 + "===".slice((dasar64.length + 3) % 4)));
      return Boolean(muatan && muatan.role === "service_role");
    } catch (galat) {
      return false;
    }
  }

  function configSah() {
    const url = typeof SUPABASE_URL === "string" ? SUPABASE_URL : "";
    const kunci = typeof SUPABASE_KEY === "string" ? SUPABASE_KEY : "";
    return /^https:\/\//i.test(url) && url.indexOf("GANTI") === -1 && kunci.length > 0 && kunci.indexOf("GANTI") === -1 && !kunciRahasia(kunci);
  }

  function buatKlien() {
    if (typeof supabase === "undefined" || !supabase.createClient) return null;
    try {
      return supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      });
    } catch (galat) {
      return null;
    }
  }

  function mulai() {
    pasangKontak();
    pasangLokasi();
    aturTab();
    pasangGeser();
    pasangSaring();
    aturUlangPita();

    window.addEventListener("scroll", perbaruiTab, { passive: true });
    window.addEventListener("resize", function () {
      aturTab();
      aturUlangPita();
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(aturUlangPita, function () {});
    }
    $("coba-lagi").addEventListener("click", muatStok);

    if (!configSah()) {
      tampilGalat("Beranda belum tersambung. Hubungi admin untuk mengisi pengaturan situs.");
      return;
    }

    db = buatKlien();
    if (!db) {
      tampilGalat("Komponen data gagal dimuat. Periksa koneksi, lalu muat ulang halaman.");
      return;
    }

    muatStok();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mulai);
  } else {
    mulai();
  }
})();
