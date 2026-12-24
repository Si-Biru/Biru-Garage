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

  function isiBingkai(bingkai, mobil, prioritas) {
    const nama = teks(mobil && mobil.nama).trim() || "Mobil";
    bingkai.replaceChildren();

    const path = fotoPertama(mobil && mobil.foto);
    if (!path) {
      bingkai.append(placeholderFoto(nama));
      return;
    }

    const url = urlFoto(path);
    if (!url) {
      bingkai.append(placeholderFoto(nama));
      return;
    }

    const gambar = document.createElement("img");
    gambar.className = "foto-mobil-gambar";
    gambar.alt = "Foto " + nama;
    gambar.loading = prioritas ? "eager" : "lazy";
    gambar.decoding = "async";
    gambar.src = url;
    gambar.addEventListener("error", function () {
      gambar.replaceWith(placeholderFoto(nama));
    }, { once: true });
    bingkai.append(gambar);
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

    const lencana = document.createElement("span");
    lencana.className = "lencana" + (mobil.terjual ? " lencana-terjual" : "");
    lencana.textContent = mobil.terjual ? "Terjual" : (teks(mobil.transmisi) || "Mobil");

    foto.append(tahun, buatBingkai(mobil, false), lencana);

    const info = document.createElement("div");
    info.className = "info-kartu";

    const nama = document.createElement("h3");
    nama.textContent = teks(mobil.nama).trim() || "Mobil";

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

    const tautanWa = document.createElement("a");
    tautanWa.className = "tombol-kartu";
    tautanWa.textContent = "Tanya lewat WhatsApp";
    tautanWa.setAttribute("aria-label", "Tanya " + nama.textContent + " lewat WhatsApp");
    setTautanWa(tautanWa, pesanWaMobil(mobil));

    hargaBaris.append(harga, tautanWa);
    info.append(nama, pil, hargaBaris);
    kartu.append(foto, info);
    return kartu;
  }

  function isiHero(mobil) {
    const unit = $("hero-unit");
    const kosong = $("hero-kosong");
    if (!mobil) {
      unit.hidden = true;
      kosong.hidden = false;
      return;
    }
    unit.hidden = false;
    kosong.hidden = true;
    isiBingkai($("hero-foto"), mobil, true);
    $("hero-nama").textContent = (teks(mobil.nama).trim() + " " + teks(mobil.tahun)).trim();
    $("hero-harga").textContent = formatHarga(mobil.harga);
  }

  function isiBaru(mobil) {
    const bagian = $("baru");
    if (!mobil) {
      bagian.hidden = true;
      return;
    }
    bagian.hidden = false;
    isiBingkai($("baru-foto"), mobil, true);
    $("judul-baru").textContent = (teks(mobil.nama).trim() + " " + teks(mobil.tahun)).trim();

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

    setTautanWa($("baru-wa"), pesanWaMobil(mobil));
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
    const merek = [];
    daftar.forEach(function (mobil) {
      const nama = teks(mobil.merek).trim();
      if (nama && merek.indexOf(nama) === -1) merek.push(nama);
    });
    merek.sort(function (a, b) { return a.localeCompare(b, "id"); });
    pitaDasar = merek.length ? merek.join(" ✦ ") + " ✦ " : "BIRU GARAGE ✦ ";
    aturUlangPita();
  }

  function aturAlat(ada) {
    $("alat-stok").hidden = !ada;
  }

  /* Satu-satunya wilayah live: memuat, kosong, dan ringkasan hasil.
     Galat memakai fokus ke kotaknya agar dibacakan sekali, bukan live/alert. */
  function aturStatus(pesan, sebagaiKotak) {
    const status = $("status-mobil");
    status.classList.toggle("kotak-kosong", Boolean(sebagaiKotak));
    status.hidden = !pesan;
    status.textContent = pesan;
  }

  function selesaiMemuat() {
    $("kerangka-mobil").hidden = true;
  }

  function tampilMemuat() {
    $("kerangka-mobil").hidden = false;
    $("daftar-mobil").hidden = true;
    $("galat-mobil").hidden = true;
    aturStatus("Memuat stok mobil…", false);
    aturAlat(false);
  }

  function tampilKosong(pesan) {
    selesaiMemuat();
    $("hero-kosong").hidden = true;
    $("daftar-mobil").hidden = true;
    $("galat-mobil").hidden = true;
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
    aturAlat(false);
    try {
      galat.focus({ preventScroll: true });
    } catch (galatFokus) {
      galat.focus();
    }
  }

  function ringkasan(daftar) {
    const tersedia = daftar.filter(function (mobil) { return !mobil.terjual; }).length;
    const terjual = daftar.length - tersedia;
    return tersedia + " mobil tersedia" + (terjual ? " · " + terjual + " sudah terjual" : "") + ".";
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

    if (!daftar.length) {
      tampilKosong("Belum ada mobil di stok saat ini. Hubungi admin lewat WhatsApp untuk melihat unit yang tersedia.");
      return;
    }

    $("galat-mobil").hidden = true;
    wadah.hidden = false;
    daftar.forEach(function (mobil) {
      wadah.append(buatKartu(mobil));
    });
    aturAlat(true);
    selesaiMemuat();
    aturStatus(ringkasan(daftar), false);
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
