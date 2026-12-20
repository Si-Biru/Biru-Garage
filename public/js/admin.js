/* Admin: masuk email + kata sandi (2a), kelola authenticator TOTP (2b),
   dan tantangan kode 6 angka sampai sesi aal2 sebelum panel (2c).
   Panel hanya tampil bila level sesi benar-benar aal2; gerbang ini gerbang
   tampilan, bukan batas keamanan data (batas data ada di RLS). */
(function () {
  "use strict";

  const D = window.Dasar;

  // dasar.js gagal dimuat: pulihkan dengan DOM biasa, jangan lewat D.
  if (!D) {
    for (const bagian of document.querySelectorAll("main section")) bagian.hidden = bagian.id !== "sdk-gagal";
    document.getElementById("muat-ulang")?.addEventListener("click", () => location.reload());
    document.querySelector("#sdk-gagal h1")?.focus();
    return;
  }

  const daftarLayar = ["memeriksa", "belum-config", "sdk-gagal", "masuk", "kode", "pemilih", "daftar", "panel"];
  const layar = {};
  for (const id of daftarLayar) layar[id] = D.el(id);

  const formMasuk = D.el("form-masuk");
  const emailPanel = D.el("email-panel");
  const muatPeriksa = D.el("memeriksa-muat");
  const cobaLagi = D.el("coba-periksa");

  let db = null;
  let timerJaga = null;
  let layarAktif = null;
  // Teks pesan yang sedang ditunggu supaya tidak ditimpa event SIGNED_OUT.
  let pesanTertunda = null;
  let levelAktif = null;
  let sesiTerakhir = null;
  let urutanPeriksa = 0;

  const PESAN_PERIKSA_GAGAL = "Status verifikasi belum bisa diperiksa. Periksa koneksi, lalu coba lagi.";

  function pasangMuatUlang() {
    D.el("muat-ulang")?.addEventListener("click", () => location.reload());
  }

  function pesanSekarang() {
    const galat = D.el("galat");
    const status = D.el("status");
    if (galat && !galat.hidden) return galat.textContent;
    return status && !status.hidden ? status.textContent : "";
  }

  function galatSedangTampil() {
    const galat = D.el("galat");
    return Boolean(galat && !galat.hidden);
  }

  function bersihkanAal2() {
    if (window.Aal2 && typeof window.Aal2.bersihkan === "function") window.Aal2.bersihkan();
  }

  function bersihkanRahasiaMfa() {
    if (window.Mfa && typeof window.Mfa.bersihkanRahasia === "function") window.Mfa.bersihkanRahasia();
  }

  function tampil(idSection, bersihkan) {
    if (timerJaga) { clearTimeout(timerJaga); timerJaga = null; }
    for (const id of daftarLayar) {
      const bagian = layar[id];
      if (bagian) bagian.hidden = id !== idSection;
    }
    if (idSection !== "panel" && window.Stok && typeof window.Stok.bersihkan === "function") window.Stok.bersihkan();
    document.body.classList.toggle("mode-panel", idSection === "panel");
    if (bersihkan !== false) D.bersihkanPesan();
    // Tantangan kode/pemilih menyimpan faktor terpilih dan isian di dalam Aal2.
    if (idSection !== "kode" && idSection !== "pemilih") bersihkanAal2();
    // Rahasia TOTP hanya boleh hidup di layar #daftar.
    if (idSection !== "daftar" && layarAktif !== idSection) bersihkanRahasiaMfa();
    layarAktif = idSection;
    D.fokusKe(layar[idSection] || null);
  }

  function sesiHabis(galat) {
    if (!galat) return false;
    const nama = galat.name ? String(galat.name) : "";
    const status = typeof galat.status === "number" ? galat.status : null;
    const akar = galat.cause;
    const statusAkar = akar && typeof akar.status === "number" ? akar.status : null;
    const kode = galat.code ? String(galat.code) : "";
    return nama === "AuthSessionMissingError" || status === 401 || statusAkar === 401 || kode === "session_not_found";
  }

  function tampilCobaLagi() {
    if (muatPeriksa) {
      muatPeriksa.hidden = true;
      muatPeriksa.removeAttribute("aria-busy");
    }
    if (cobaLagi) cobaLagi.hidden = false;
  }

  function tampilMemuat() {
    if (muatPeriksa) {
      muatPeriksa.hidden = false;
      muatPeriksa.setAttribute("aria-busy", "true");
    }
    if (cobaLagi) cobaLagi.hidden = true;
  }

  function gagalPeriksaLevel(galat) {
    if (sesiHabis(galat)) {
      sesiTurun("Sesi berakhir. Masuk lagi.");
      return;
    }
    if (layarAktif === "kode" || layarAktif === "pemilih" || layarAktif === "daftar") {
      D.pesanGalat(PESAN_PERIKSA_GAGAL);
      return;
    }
    // Layar pra-panel (termasuk #panel) tidak boleh tetap tampil tanpa aal2.
    tampil("memeriksa", false);
    tampilCobaLagi();
    D.pesanGalat(PESAN_PERIKSA_GAGAL);
  }

  async function bacaLevel() {
    try {
      const hasil = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!hasil || hasil.error) return { galat: hasil ? hasil.error || new Error("level gagal") : new Error("level gagal"), data: null };
      return { galat: null, data: hasil.data || null };
    } catch (galat) {
      return { galat: galat || new Error("level gagal"), data: null };
    }
  }

  async function pastikanAal2() {
    const { galat, data } = await bacaLevel();
    if (galat) {
      if (sesiHabis(galat)) {
        sesiTurun("Sesi berakhir. Masuk lagi.");
        return false;
      }
      D.pesanGalat(PESAN_PERIKSA_GAGAL);
      return false;
    }
    const level = data && typeof data.currentLevel === "string" ? data.currentLevel : "";
    if (level === "") {
      D.pesanGalat(PESAN_PERIKSA_GAGAL);
      return false;
    }
    if (level === "aal2") {
      levelAktif = "aal2";
      return true;
    }
    levelAktif = null;
    sesiTurun("Sesi tidak lagi memenuhi syarat dua langkah atau peran admin. Masuk lagi dengan kata sandi dan kode 6 angka.");
    return false;
  }

  async function putuskan(sesi) {
    const peran = sesi?.user?.app_metadata?.role; // peran hanya dari app_metadata; user_metadata bisa diubah user sendiri

    if (!sesi) {
      levelAktif = null;
      sesiTerakhir = null;
      tampil("masuk");
      return;
    }

    sesiTerakhir = sesi;

    if (peran !== "admin") {
      levelAktif = null;
      // Lingkup lokal: sesi perangkat lain milik akun non-admin tidak dicabut.
      try {
        const hasil = db.auth.signOut({ scope: "local" });
        if (hasil && typeof hasil.catch === "function") hasil.catch(() => {});
      } catch (galat) {
        // Best-effort.
      }
      tampil("masuk");
      D.pesanGalat("Akun ini bukan admin.");
      pesanTertunda = "Akun ini bukan admin.";
      return;
    }

    if (emailPanel) emailPanel.textContent = sesi.user.email || "";

    // Nomor urut: respons level yang lebih lama tidak boleh menimpa keputusan terbaru.
    const nomor = ++urutanPeriksa;
    const { galat, data } = await bacaLevel();
    if (nomor !== urutanPeriksa) return;

    const sekarang = data && typeof data.currentLevel === "string" ? data.currentLevel : null;
    const berikut = data && typeof data.nextLevel === "string" ? data.nextLevel : null;

    if (galat || !sekarang) {
      levelAktif = null;
      gagalPeriksaLevel(galat);
      return;
    }

    // Bukti aal2 hanya dari currentLevel, bukan nextLevel.
    if (sekarang === "aal2") {
      levelAktif = "aal2";
      if (layarAktif === "panel" || layarAktif === "daftar") return;
      bukaPanel();
      return;
    }

    if (sekarang === "aal1" && berikut === "aal2") {
      levelAktif = "aal1";
      if (layarAktif === "kode" || layarAktif === "pemilih") return;
      bersihkanRahasiaMfa();
      if (window.Aal2 && typeof window.Aal2.mulaiTantangan === "function") {
        const siap = await window.Aal2.mulaiTantangan();
        if (nomor !== urutanPeriksa) return;
        if (layarAktif === "panel") {
          tampil("memeriksa", false);
          tampilCobaLagi();
          return;
        }
        if (siap === "gagal") {
          if (layarAktif === "kode" || layarAktif === "pemilih" || layarAktif === "daftar") return;
          tampil("memeriksa", false);
          tampilCobaLagi();
        }
      } else if (layarAktif === "panel") {
        tampil("memeriksa", false);
        tampilCobaLagi();
      }
      return;
    }

    if (sekarang === "aal1" && berikut === "aal1") {
      levelAktif = "aal1";
      if (layarAktif === "daftar") return;
      if (window.Mfa && typeof window.Mfa.bukaDaftar === "function") {
        window.Mfa.bukaDaftar({ mode: "bootstrap" });
      } else if (layarAktif === "panel") {
        tampil("memeriksa", false);
        tampilCobaLagi();
      }
      return;
    }

    levelAktif = null;
    gagalPeriksaLevel(null);
  }

  async function masuk(form) {
    pesanTertunda = null;
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const kataSandi = String(data.get("password") || "");
    const kolomSandi = form.querySelector("input[name='password']");
    const tombol = form.querySelector("button[type='submit']");

    D.bersihkanPesan();
    form.setAttribute("aria-busy", "true");
    if (tombol) tombol.disabled = true;

    let galat = null;
    try {
      galat = (await db.auth.signInWithPassword({ email: email, password: kataSandi })).error;
    } catch (e) {
      galat = e;
    } finally {
      form.removeAttribute("aria-busy");
      if (tombol) tombol.disabled = false;
    }

    // Sukses tidak menampilkan panel di sini; event SIGNED_IN yang memutuskan.
    if (galat) {
      D.pesanGalat(D.pesanGalatAuth(galat));
      if (kolomSandi) kolomSandi.value = "";
      kolomSandi?.focus();
    }
  }

  function bukaPanel() {
    if (levelAktif !== "aal2") return;
    bersihkanAal2();
    bersihkanRahasiaMfa();
    tampil("panel");
    if (window.Mfa && typeof window.Mfa.muatFaktor === "function") window.Mfa.muatFaktor();
    if (window.Stok && typeof window.Stok.muat === "function") window.Stok.muat();
  }

  /* Dipanggil setelah verifikasi/penghapusan: panel hanya terbuka bila level aal2. */
  async function mintaPanel(pesanGagal) {
    const nomor = ++urutanPeriksa;
    const { galat, data } = await bacaLevel();
    if (nomor !== urutanPeriksa) return false;
    if (!galat && data && data.currentLevel === "aal2") {
      levelAktif = "aal2";
      bukaPanel();
      return true;
    }
    sesiTurun(typeof pesanGagal === "string" ? pesanGagal : "Verifikasi diterima, tetapi sesi belum naik ke verifikasi dua langkah. Masuk lagi.");
    return false;
  }

  function izinHapusAktif() {
    return layarAktif === "panel" && levelAktif === "aal2";
  }

  function butuhPendaftaran() {
    if (window.Mfa && typeof window.Mfa.bukaDaftar === "function") {
      window.Mfa.bukaDaftar({ mode: "bootstrap" });
    }
  }

  function setelahVerifikasi() {
    return mintaPanel();
  }

  /* Turunkan sesi ke #masuk tanpa menunggu server; signOut lokal best-effort. */
  function sesiTurun(pesan) {
    urutanPeriksa++;
    levelAktif = null;
    bersihkanRahasiaMfa();
    bersihkanAal2();
    pesanTertunda = typeof pesan === "string" ? pesan : "Sesi berakhir. Masuk lagi.";
    try {
      const hasil = db.auth.signOut({ scope: "local" });
      if (hasil && typeof hasil.catch === "function") hasil.catch(() => {});
    } catch (galat) {
      // Best-effort: tampilan tetap turun ke #masuk.
    }
    tampil("masuk", false);
    D.pesanStatus(pesanTertunda);
  }

  function tombolKeluarSemua() {
    return [D.el("keluar"), D.el("keluar-kode"), D.el("keluar-pemilih"), D.el("keluar-daftar")].filter(Boolean);
  }

  async function keluar() {
    urutanPeriksa++;
    const tombol = tombolKeluarSemua();
    for (const t of tombol) t.disabled = true;
    try {
      // Lingkup bawaan (global): logout mencabut sesi akun di semua perangkat.
      const hasil = await db.auth.signOut();
      if (hasil && hasil.error) throw hasil.error;
      levelAktif = null;
      D.pesanStatus("Anda sudah keluar.");
      // Pindah section eksplisit: jangan bergantung pada event SIGNED_OUT saja.
      tampil("masuk", false);
      pesanTertunda = "Anda sudah keluar.";
    } catch (galat) {
      // Gagal keluar: layar sekarang dibiarkan, tidak berpura-pura sudah keluar.
      D.pesanGalat("Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.");
    } finally {
      for (const t of tombol) t.disabled = false;
    }
  }

  function pasangPeristiwa() {
    db.auth.onAuthStateChange((peristiwa, sesi) => {
      if (peristiwa === "SIGNED_OUT") {
        urutanPeriksa++;
        // Ditunda: memanggil metode auth dari dalam callback bisa deadlock.
        setTimeout(() => {
          levelAktif = null;
          sesiTerakhir = null;
          // Pesan yang ditunggu, atau galat koneksi yang belum dibersihkan, menang.
          const tertunda = pesanTertunda !== null && pesanSekarang() === pesanTertunda;
          const galatTampil = galatSedangTampil();
          pesanTertunda = null;
          if (tertunda || galatTampil) {
            tampil("masuk", false);
            return;
          }
          tampil("masuk");
          D.pesanStatus("Sesi berakhir. Masuk lagi.");
        }, 0);
        return;
      }
      if (peristiwa === "INITIAL_SESSION" || peristiwa === "SIGNED_IN" ||
          peristiwa === "TOKEN_REFRESHED" || peristiwa === "USER_UPDATED") {
        // Ditunda dengan alasan yang sama seperti di atas.
        setTimeout(() => {
          const proses = putuskan(sesi);
          if (proses && typeof proses.catch === "function") proses.catch(() => {});
        }, 0);
      }
    });
    formMasuk?.addEventListener("submit", (kejadian) => {
      kejadian.preventDefault();
      masuk(formMasuk);
    });
    D.el("keluar")?.addEventListener("click", () => keluar());
    D.el("keluar-kode")?.addEventListener("click", () => keluar());
    D.el("keluar-pemilih")?.addEventListener("click", () => keluar());
    D.el("keluar-daftar")?.addEventListener("click", () => keluar());
    cobaLagi?.addEventListener("click", () => {
      if (timerJaga) { clearTimeout(timerJaga); timerJaga = null; }
      tampilMemuat();
      const proses = putuskan(sesiTerakhir);
      if (proses && typeof proses.catch === "function") proses.catch(() => {});
    });
  }

  function mulai() {
    if (!D.configSah()) {
      tampil("belum-config");
      return;
    }

    db = D.buatKlien();
    if (!db) {
      tampil("sdk-gagal");
      pasangMuatUlang();
      return;
    }

    if (window.Mfa && typeof window.Mfa.pasang === "function") {
      window.Mfa.pasang({
        db: db,
        tampil: tampil,
        mintaPanel: mintaPanel,
        izinHapusAktif: izinHapusAktif,
        sesiTurun: sesiTurun
      });
    }
    if (window.Aal2 && typeof window.Aal2.pasang === "function") {
      window.Aal2.pasang({
        db: db,
        tampil: tampil,
        sesiTurun: sesiTurun,
        butuhPendaftaran: butuhPendaftaran,
        setelahVerifikasi: setelahVerifikasi
      });
    }
    if (window.Stok && typeof window.Stok.pasang === "function") {
      window.Stok.pasang({
        db: db,
        tampil: tampil,
        sesiTurun: sesiTurun,
        pastikanAal2: pastikanAal2
      });
    }

    // Batas waktu dipasang lebih dulu: kegagalan memasang peristiwa di bawah
    // tidak boleh meninggalkan pengguna terkunci di #memeriksa selamanya.
    timerJaga = setTimeout(() => {
      timerJaga = null;
      tampil("sdk-gagal");
      pasangMuatUlang();
    }, 8000);

    // Tetap di #memeriksa sampai keadaan pertama datang dari onAuthStateChange.
    try {
      pasangPeristiwa();
    } catch (e) {
      tampil("sdk-gagal");
      pasangMuatUlang();
    }
  }

  mulai();
})();
