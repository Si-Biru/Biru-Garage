/* Detail mobil publik: satu baris data, galeri foto, dan pesan WhatsApp.
   Semua teks dari database dirender lewat textContent/createElement. */
(function () {
  "use strict";

  const KOLOM = "id,nama,merek,tahun,harga,km,transmisi,bbm,warna,pajak_aktif,catatan,foto,terjual";
  const POLA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;
  const POLA_ID = /^[0-9]+$/;
  const BATAS_ID = "9223372036854775807";
  const BATAS_MUAT_FOTO = 12000;

  const $ = function (id) { return document.getElementById(id); };

  let db = null;
  let urutanMuat = 0;
  let idDiminta = null;
  let namaMobil = "Mobil";
  let fotoSah = [];
  let indeksFoto = 0;
  let percobaanFoto = {};
  let tokenFoto = 0;
  let tokenDialog = 0;
  let fokusDialog = null;
  let sentuhX = null;
  let sentuhY = null;
  let dialogFoto = null;

  function teks(nilai) {
    return nilai === null || nilai === undefined ? "" : String(nilai);
  }

  function angka(nilai) {
    if (nilai === null || nilai === undefined || nilai === "") return null;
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

  function teksPajak(nilai) {
    if (nilai === true) return "Aktif";
    if (nilai === false) return "Tidak aktif";
    return "Belum diisi";
  }

  function pathSah(path) {
    return typeof path === "string" && POLA_PATH.test(path);
  }

  function daftarFoto(foto) {
    if (!Array.isArray(foto)) return [];
    const hasil = [];
    for (let i = 0; i < foto.length; i += 1) {
      if (pathSah(foto[i])) hasil.push(foto[i]);
    }
    return hasil;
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

  function urlFotoUlang(url, percobaan) {
    if (!url || !(percobaan > 0)) return url;
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "ulang=" + percobaan;
  }

  function idSah(nilai) {
    if (typeof nilai !== "string" || !POLA_ID.test(nilai)) return false;
    const tanpaNol = nilai.replace(/^0+(?=\d)/, "");
    if (tanpaNol.length > BATAS_ID.length) return false;
    if (tanpaNol.length === BATAS_ID.length && tanpaNol > BATAS_ID) return false;
    return true;
  }

  function nomorWa() {
    const wa = typeof KONTAK === "object" && KONTAK ? teks(KONTAK.wa).trim() : "";
    return /^62\d{6,}$/.test(wa) ? wa : "";
  }

  function tautanDetail(mobil) {
    const idData = teks(mobil && mobil.id).trim();
    const id = POLA_ID.test(idData) ? idData : (idDiminta || "");
    if (!id) return "";
    const origin = location.origin && location.origin !== "null" ? location.origin : "";
    return origin + "/mobil/" + encodeURIComponent(id);
  }

  function pesanWaMobil(mobil) {
    const nama = teks(mobil && mobil.nama).trim() || "Mobil";
    const tahun = teks(mobil && mobil.tahun).trim();
    const baris = [
      "Halo admin Biru Garage, saya tertarik dengan mobil ini:",
      "",
      nama + (tahun ? " (" + tahun + ")" : ""),
      "Harga: " + formatHarga(mobil && mobil.harga),
      "Transmisi: " + (teks(mobil && mobil.transmisi).trim() || "Belum diisi"),
      "Warna: " + (teks(mobil && mobil.warna).trim() || "Belum diisi"),
      "Kilometer: " + formatKm(mobil && mobil.km)
    ];
    const tautan = tautanDetail(mobil);
    if (tautan) baris.push("Detail: " + tautan);
    baris.push("", "Apakah masih tersedia?");
    return baris.join("\n");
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

  function pesanGalat(error) {
    const status = error && typeof error.status === "number" ? error.status : null;
    const pesan = error && error.message ? String(error.message) : "";
    if (status === 0 || /Failed to fetch|NetworkError/i.test(pesan)) {
      return { pesan: "Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.", bisaCoba: true };
    }
    if (status === 429) {
      return { pesan: "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.", bisaCoba: true };
    }
    if (status !== null && status >= 500 && status <= 599) {
      return { pesan: "Server sedang bermasalah. Coba lagi beberapa saat.", bisaCoba: true };
    }
    if (status === 401 || status === 403) {
      return { pesan: "Detail mobil tidak bisa dibuka saat ini. Hubungi admin.", bisaCoba: false };
    }
    return { pesan: "Detail mobil gagal dimuat. Muat ulang halaman atau hubungi admin.", bisaCoba: true };
  }

  function buatLapisanMemuat() {
    const lap = document.createElement("div");
    lap.className = "galeri-lapisan";
    const spin = document.createElement("span");
    spin.className = "galeri-spinner";
    spin.setAttribute("aria-hidden", "true");
    const p = document.createElement("p");
    p.className = "galeri-status-teks";
    p.setAttribute("role", "status");
    p.textContent = "Memuat foto...";
    lap.append(spin, p);
    return lap;
  }

  function buatLapisanStatus(saatCoba, keadaan) {
    const lambat = keadaan === "lambat";
    const lap = document.createElement("div");
    lap.className = "galeri-lapisan " + (lambat ? "lambat" : "galat");
    const p = document.createElement("p");
    p.className = "galeri-status-teks";
    p.setAttribute("role", lambat ? "status" : "alert");
    p.textContent = lambat ? "Foto masih dimuat..." : "Foto gagal dimuat";
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "tombol-coba-foto";
    tombol.textContent = "Coba lagi";
    tombol.addEventListener("click", function () { saatCoba(); });
    lap.append(p, tombol);
    return lap;
  }

  function tampilLapisanStatus(wadah, saatCoba, keadaan) {
    const lambat = keadaan === "lambat";
    const kelas = lambat ? "lambat" : "galat";
    const lama = wadah.querySelector(".galeri-lapisan.galat, .galeri-lapisan.lambat");
    if (lama && lama.classList.contains(kelas)) return;
    if (lama) lama.remove();
    wadah.append(buatLapisanStatus(saatCoba, keadaan));
  }

  function tampilkanFoto(wadah, url, alt, tokenValid, saatCoba) {
    wadah.replaceChildren();
    wadah.setAttribute("aria-busy", "true");
    const gambar = document.createElement("img");
    gambar.className = "galeri-gambar";
    gambar.alt = alt;
    gambar.decoding = "async";
    const lapisanMemuat = buatLapisanMemuat();
    let selesai = false;
    let timer = null;

    function bersih() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function siap() {
      if (selesai || !tokenValid()) return;
      selesai = true;
      bersih();
      gambar.classList.add("siap");
      wadah.removeAttribute("aria-busy");
      const lapisan = wadah.querySelectorAll(".galeri-lapisan");
      for (let i = 0; i < lapisan.length; i += 1) lapisan[i].remove();
    }

    function gagal() {
      if (selesai || !tokenValid()) return;
      selesai = true;
      bersih();
      wadah.removeAttribute("aria-busy");
      if (gambar.parentNode === wadah) gambar.remove();
      if (lapisanMemuat.parentNode === wadah) lapisanMemuat.remove();
      tampilLapisanStatus(wadah, saatCoba, "galat");
    }

    function lambat() {
      if (selesai || !tokenValid()) return;
      /* Jangan buang gambar yang masih bisa selesai dimuat; tawarkan coba lagi dengan teks masih dimuat. */
      wadah.removeAttribute("aria-busy");
      if (lapisanMemuat.parentNode === wadah) lapisanMemuat.remove();
      tampilLapisanStatus(wadah, saatCoba, "lambat");
    }

    gambar.addEventListener("load", siap);
    gambar.addEventListener("error", gagal);
    wadah.append(gambar, lapisanMemuat);
    timer = setTimeout(lambat, BATAS_MUAT_FOTO);
    gambar.src = url;
    if (gambar.complete && gambar.naturalWidth > 0) siap();
  }

  function tampilTanpaFoto(wadah) {
    wadah.replaceChildren();
    wadah.removeAttribute("aria-busy");
    const lap = document.createElement("div");
    lap.className = "galeri-lapisan kosong";
    lap.setAttribute("role", "img");
    lap.setAttribute("aria-label", "Foto " + namaMobil + " belum tersedia");
    const p = document.createElement("p");
    p.className = "galeri-status-teks";
    p.textContent = "Foto belum tersedia";
    lap.append(p);
    wadah.append(lap);
  }

  function muatFotoUtama() {
    const wadah = $("galeri-bingkai");
    const token = ++tokenFoto;
    wadah.replaceChildren();
    wadah.removeAttribute("aria-busy");
    if (!fotoSah.length) {
      tampilTanpaFoto(wadah);
      return;
    }
    const path = fotoSah[indeksFoto];
    const url0 = urlFoto(path);
    if (!url0) {
      tampilLapisanStatus(wadah, cobaUlangFoto, "galat");
      return;
    }
    const url = urlFotoUlang(url0, percobaanFoto[indeksFoto] || 0);
    const alt = "Foto " + namaMobil + " " + (indeksFoto + 1) + " dari " + fotoSah.length;
    tampilkanFoto(wadah, url, alt, function () { return token === tokenFoto; }, cobaUlangFoto);
  }

  function dialogTerbuka() {
    return Boolean(dialogFoto && (dialogFoto.open || dialogFoto.hasAttribute("open")));
  }

  function muatFotoDialog() {
    if (!dialogFoto) return;
    const wadah = $("dialog-panggung");
    const token = ++tokenDialog;
    wadah.replaceChildren();
    wadah.removeAttribute("aria-busy");
    if (!fotoSah.length) {
      tampilTanpaFoto(wadah);
      return;
    }
    const path = fotoSah[indeksFoto];
    const url0 = urlFoto(path);
    if (!url0) {
      tampilLapisanStatus(wadah, cobaUlangFoto, "galat");
      return;
    }
    const url = urlFotoUlang(url0, percobaanFoto[indeksFoto] || 0);
    const alt = "Foto " + namaMobil + " " + (indeksFoto + 1) + " dari " + fotoSah.length;
    tampilkanFoto(wadah, url, alt, function () { return token === tokenDialog; }, cobaUlangFoto);
  }

  function cobaUlangFoto() {
    if (!fotoSah.length) return;
    percobaanFoto[indeksFoto] = (percobaanFoto[indeksFoto] || 0) + 1;
    muatFotoUtama();
    if (dialogTerbuka()) muatFotoDialog();
  }

  function buatLabelThumb(nomor) {
    const span = document.createElement("span");
    span.className = "thumb-galat";
    span.textContent = "Foto " + nomor;
    return span;
  }

  function bangunThumb() {
    const wadah = $("galeri-thumb");
    wadah.replaceChildren();
    const total = fotoSah.length;
    if (total <= 1) return;
    fotoSah.forEach(function (path, i) {
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.className = "thumb-foto";
      tombol.setAttribute("aria-label", "Lihat foto " + (i + 1) + " dari " + total);
      tombol.addEventListener("click", function () { pilihFoto(i, true); });
      const url0 = urlFoto(path);
      if (url0) {
        const gambar = document.createElement("img");
        gambar.alt = "";
        gambar.loading = "lazy";
        gambar.decoding = "async";
        gambar.addEventListener("error", function () {
          gambar.replaceWith(buatLabelThumb(i + 1));
        }, { once: true });
        gambar.src = url0;
        tombol.append(gambar);
      } else {
        tombol.append(buatLabelThumb(i + 1));
      }
      wadah.append(tombol);
    });
  }

  function perbaruiThumbAktif(gulir) {
    const wadah = $("galeri-thumb");
    const tombol = wadah.querySelectorAll(".thumb-foto");
    for (let i = 0; i < tombol.length; i += 1) {
      if (i === indeksFoto) {
        tombol[i].setAttribute("aria-current", "true");
        if (gulir) {
          const kiri = tombol[i].offsetLeft;
          const kanan = kiri + tombol[i].offsetWidth;
          if (kiri < wadah.scrollLeft) wadah.scrollLeft = kiri;
          else if (kanan > wadah.scrollLeft + wadah.clientWidth) wadah.scrollLeft = kanan - wadah.clientWidth;
        }
      } else {
        tombol[i].removeAttribute("aria-current");
      }
    }
  }

  function perbaruiGaleri(muatUlang) {
    const total = fotoSah.length;
    const ada = total > 0;
    $("galeri-kontrol").hidden = !ada;
    $("foto-sebelumnya").hidden = total <= 1;
    $("foto-berikutnya").hidden = total <= 1;
    $("perbesar-foto").hidden = !ada;
    $("galeri-hitung").hidden = !ada;
    $("galeri-hitung").textContent = ada ? (indeksFoto + 1) + " / " + total : "";
    $("galeri-thumb").hidden = total <= 1;
    perbaruiThumbAktif(Boolean(muatUlang));
    if (!ada) {
      tampilTanpaFoto($("galeri-bingkai"));
      return;
    }
    if (muatUlang !== false) muatFotoUtama();
  }

  function aturKontrolDialog() {
    const total = fotoSah.length;
    $("dialog-hitung").textContent = total ? (indeksFoto + 1) + " / " + total : "";
    $("dialog-sebelumnya").hidden = total <= 1;
    $("dialog-berikutnya").hidden = total <= 1;
  }

  function pilihFoto(i, gulir) {
    if (!fotoSah.length || i < 0 || i >= fotoSah.length) return;
    indeksFoto = i;
    perbaruiGaleri(true);
    if (gulir) perbaruiThumbAktif(true);
    if (dialogTerbuka()) {
      aturKontrolDialog();
      muatFotoDialog();
    }
  }

  function gantiFoto(langkah) {
    if (fotoSah.length < 2) return;
    const total = fotoSah.length;
    pilihFoto((indeksFoto + langkah + total) % total, true);
  }

  function bukaDialog() {
    if (!fotoSah.length || !dialogFoto) return;
    fokusDialog = $("perbesar-foto");
    $("dialog-judul").textContent = "Foto " + namaMobil;
    aturKontrolDialog();
    if (typeof dialogFoto.showModal === "function") {
      if (!dialogFoto.open) dialogFoto.showModal();
    } else {
      dialogFoto.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
    muatFotoDialog();
  }

  function selesaiTutup() {
    if (document.body.style.overflow === "hidden") document.body.style.overflow = "";
    tokenDialog += 1;
    const tujuan = fokusDialog;
    fokusDialog = null;
    if (!tujuan) return;
    const target = document.contains(tujuan) && !tujuan.hidden ? tujuan : $("perbesar-foto");
    if (target && !target.hidden) {
      try {
        target.focus({ preventScroll: true });
      } catch (galat) {
        target.focus();
      }
    }
  }

  function tutupDialog() {
    if (!dialogFoto || !dialogTerbuka()) return;
    if (typeof dialogFoto.close === "function" && dialogFoto.open) {
      dialogFoto.close();
    } else {
      dialogFoto.removeAttribute("open");
      selesaiTutup();
    }
  }

  function pasangGaleri() {
    dialogFoto = $("dialog-foto");
    $("foto-sebelumnya").addEventListener("click", function () { gantiFoto(-1); });
    $("foto-berikutnya").addEventListener("click", function () { gantiFoto(1); });
    $("perbesar-foto").addEventListener("click", bukaDialog);
    $("dialog-sebelumnya").addEventListener("click", function () { gantiFoto(-1); });
    $("dialog-berikutnya").addEventListener("click", function () { gantiFoto(1); });
    $("tutup-dialog").addEventListener("click", tutupDialog);
    dialogFoto.addEventListener("close", selesaiTutup);
    dialogFoto.addEventListener("click", function (e) {
      if (e.target === dialogFoto) tutupDialog();
    });
    dialogFoto.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && typeof dialogFoto.showModal !== "function") {
        e.preventDefault();
        tutupDialog();
        return;
      }
      if (fotoSah.length < 2) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        gantiFoto(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        gantiFoto(1);
      } else if (e.key === "Home") {
        e.preventDefault();
        pilihFoto(0, true);
      } else if (e.key === "End") {
        e.preventDefault();
        pilihFoto(fotoSah.length - 1, true);
      }
    });

    $("galeri").addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (fotoSah.length < 2) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        gantiFoto(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        gantiFoto(1);
      } else if (e.key === "Home") {
        e.preventDefault();
        pilihFoto(0, true);
      } else if (e.key === "End") {
        e.preventDefault();
        pilihFoto(fotoSah.length - 1, true);
      }
    });

    const panggung = $("galeri-panggung");
    panggung.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) {
        sentuhX = null;
        return;
      }
      if (e.target && e.target.closest && e.target.closest("button, a")) {
        sentuhX = null;
        return;
      }
      sentuhX = e.touches[0].clientX;
      sentuhY = e.touches[0].clientY;
    }, { passive: true });
    panggung.addEventListener("touchend", function (e) {
      if (sentuhX === null) return;
      const t = e.changedTouches && e.changedTouches[0];
      const awalX = sentuhX;
      const awalY = sentuhY;
      sentuhX = null;
      sentuhY = null;
      if (!t) return;
      const dx = t.clientX - awalX;
      const dy = t.clientY - (awalY || 0);
      if (fotoSah.length > 1 && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        gantiFoto(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
    panggung.addEventListener("touchcancel", function () {
      sentuhX = null;
      sentuhY = null;
    }, { passive: true });
  }

  function isiSpesifikasi(mobil, tahun) {
    const daftar = $("spesifikasi-detail");
    daftar.replaceChildren();
    const item = [
      ["Tahun", tahun || "Belum diisi"],
      ["Kilometer", formatKm(mobil.km)],
      ["Pajak", teksPajak(mobil.pajak_aktif)],
      ["Transmisi", teks(mobil.transmisi).trim() || "Belum diisi"],
      ["Bahan bakar", teks(mobil.bbm).trim() || "Belum diisi"],
      ["Warna", teks(mobil.warna).trim() || "Belum diisi"],
      ["Status", mobil.terjual ? "Terjual" : "Tersedia"]
    ];
    item.forEach(function (pasangan) {
      const kotak = document.createElement("div");
      const label = document.createElement("dt");
      const nilai = document.createElement("dd");
      label.textContent = pasangan[0];
      nilai.textContent = pasangan[1];
      kotak.append(label, nilai);
      daftar.append(kotak);
    });
  }

  function isiWa(mobil) {
    const wadah = $("wa-detail");
    const tautan = $("wa-mobil");
    const pratinjau = $("pratinjau-wa");
    const catatanTerjual = $("catatan-terjual");

    if (mobil.terjual) {
      wadah.hidden = true;
      tautan.removeAttribute("href");
      pratinjau.textContent = "";
      catatanTerjual.hidden = false;
      return;
    }

    catatanTerjual.hidden = true;
    const nomor = nomorWa();
    if (!nomor) {
      wadah.hidden = true;
      tautan.removeAttribute("href");
      pratinjau.textContent = "";
      return;
    }
    const pesan = pesanWaMobil(mobil);
    tautan.href = "https://wa.me/" + nomor + "?text=" + encodeURIComponent(pesan);
    tautan.target = "_blank";
    tautan.rel = "noopener noreferrer";
    pratinjau.textContent = pesan;
    wadah.hidden = false;
  }

  function renderDetail(mobil) {
    namaMobil = teks(mobil.nama).trim() || "Mobil";
    const tahun = teks(mobil.tahun).trim();
    document.title = namaMobil + (tahun ? " " + tahun : "") + " | Biru Garage";

    $("judul-mobil").textContent = namaMobil;
    $("harga-mobil").textContent = formatHarga(mobil.harga);
    $("galeri-tahun").textContent = tahun;
    $("galeri-lencana").hidden = !mobil.terjual;
    isiSpesifikasi(mobil, tahun);

    const catatan = teks(mobil.catatan).trim();
    $("catatan-mobil").textContent = catatan || "Belum ada catatan untuk unit ini.";
    isiWa(mobil);

    fotoSah = daftarFoto(mobil.foto);
    indeksFoto = 0;
    percobaanFoto = {};
    bangunThumb();
    perbaruiGaleri(true);

    $("kerangka-detail").hidden = true;
    $("status-detail").hidden = true;
    $("status-detail").textContent = "";
    $("galat-detail").hidden = true;
    $("detail-isi").hidden = false;
  }

  function tampilMemuatDetail() {
    $("status-detail").hidden = false;
    $("status-detail").textContent = "Memuat detail mobil…";
    $("kerangka-detail").hidden = false;
    $("galat-detail").hidden = true;
    $("coba-lagi").hidden = true;
    $("detail-isi").hidden = true;
  }

  function tampilGalat(pesan, bisaCoba) {
    $("kerangka-detail").hidden = true;
    $("detail-isi").hidden = true;
    $("status-detail").hidden = true;
    $("status-detail").textContent = "";
    const kotak = $("galat-detail");
    $("teks-galat-detail").textContent = pesan;
    $("coba-lagi").hidden = !bisaCoba;
    kotak.hidden = false;
    try {
      kotak.focus({ preventScroll: true });
    } catch (galat) {
      kotak.focus();
    }
  }

  async function muatDetail() {
    if (!db || idDiminta === null) return;
    const nomor = ++urutanMuat;
    tampilMemuatDetail();
    try {
      const hasil = await db
        .from("mobil")
        .select(KOLOM)
        .eq("id", idDiminta)
        .maybeSingle();
      if (nomor !== urutanMuat) return;
      if (hasil && hasil.error) throw hasil.error;
      let mobil = hasil ? hasil.data : null;
      if (Array.isArray(mobil)) mobil = mobil[0] || null;
      if (!mobil || typeof mobil !== "object") {
        tampilGalat("Mobil tidak ditemukan. Mungkin sudah dihapus atau tautannya salah.", false);
        return;
      }
      renderDetail(mobil);
    } catch (galat) {
      if (nomor !== urutanMuat) return;
      const info = pesanGalat(galat);
      tampilGalat(info.pesan, info.bisaCoba);
    }
  }

  function bacaId() {
    try {
      const mentah = new URLSearchParams(location.search).get("id");
      return idSah(mentah) ? mentah : null;
    } catch (galat) {
      return null;
    }
  }

  function mulai() {
    pasangGaleri();
    idDiminta = bacaId();
    $("coba-lagi").addEventListener("click", function () {
      if (idDiminta !== null && db) muatDetail();
    });

    if (idDiminta === null) {
      tampilGalat("Alamat detail mobil tidak valid. Pilih mobil dari daftar stok.", false);
      return;
    }
    if (!configSah()) {
      tampilGalat("Halaman detail belum tersambung. Hubungi admin untuk mengisi pengaturan situs.", false);
      return;
    }
    db = buatKlien();
    if (!db) {
      tampilGalat("Komponen data gagal dimuat. Periksa koneksi, lalu muat ulang halaman.", false);
      return;
    }
    muatDetail();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mulai);
  } else {
    mulai();
  }
})();
