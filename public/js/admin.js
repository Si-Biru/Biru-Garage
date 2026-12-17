/* Admin tahap 2a: masuk dengan email + kata sandi, cek peran, keluar.
   Daftar authenticator (2b) ada di mfa.js; gerbang kode 6 angka (2c) belum ada. */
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

  // Hanya layar yang dikelola di sini; #kode dan #pemilih disimpan untuk 2c.
  const daftarLayar = ["memeriksa", "belum-config", "sdk-gagal", "masuk", "panel", "daftar"];
  const layar = {};
  for (const id of daftarLayar) layar[id] = D.el(id);

  const formMasuk = D.el("form-masuk");
  const tombolKeluar = D.el("keluar");
  const emailPanel = D.el("email-panel");

  let db = null;
  let timerJaga = null;
  let layarAktif = null;
  // Teks pesan yang sedang ditunggu supaya tidak ditimpa event SIGNED_OUT.
  let pesanTertunda = null;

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

  function tampil(idSection, bersihkan) {
    if (timerJaga) { clearTimeout(timerJaga); timerJaga = null; }
    for (const id of daftarLayar) {
      const bagian = layar[id];
      if (bagian) bagian.hidden = id !== idSection;
    }
    if (bersihkan !== false) D.bersihkanPesan();
    // Rahasia TOTP hanya boleh hidup di layar #daftar.
    if (idSection !== "daftar" && layarAktif !== idSection) {
      if (window.Mfa && typeof window.Mfa.bersihkanRahasia === "function") window.Mfa.bersihkanRahasia();
    }
    layarAktif = idSection;
    D.fokusKe(layar[idSection] || null);
  }

  /* Gerbang ini hanya tampilan; batas keamanan sebenarnya ada di RLS.
     Level aal2 belum diperiksa di 2b; gerbangnya menyusul di 2c. */
  async function putuskan(sesi) {
    const peran = sesi?.user?.app_metadata?.role; // peran hanya dari app_metadata; user_metadata bisa diubah user sendiri

    if (!sesi) {
      tampil("masuk");
      return;
    }

    if (peran !== "admin") {
      // Lingkup lokal: sesi perangkat lain milik akun non-admin tidak dicabut.
      await db.auth.signOut({ scope: "local" }).catch(() => {});
      tampil("masuk");
      D.pesanGalat("Akun ini bukan admin.");
      pesanTertunda = "Akun ini bukan admin.";
      return;
    }

    if (emailPanel) emailPanel.textContent = sesi.user.email || "";
    // Token disegarkan tiap jam: di panel atau #daftar cukup perbarui email.
    // Pindah ke panel hanya dari layar sebelum panel (atau saat pertama kali).
    const bolehPindah = layarAktif === null || layarAktif === "memeriksa" || layarAktif === "masuk";
    if (bolehPindah) {
      tampil("panel");
      if (window.Mfa && typeof window.Mfa.muatFaktor === "function") window.Mfa.muatFaktor();
    }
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

  async function keluar() {
    if (tombolKeluar) tombolKeluar.disabled = true;
    try {
      // Lingkup bawaan (global): logout mencabut sesi akun di semua perangkat.
      const hasil = await db.auth.signOut();
      if (hasil && hasil.error) throw hasil.error;
      D.pesanStatus("Anda sudah keluar.");
      // Pindah section eksplisit: jangan bergantung pada event SIGNED_OUT saja.
      tampil("masuk", false);
      pesanTertunda = "Anda sudah keluar.";
    } catch (galat) {
      // Gagal keluar: panel dibiarkan tampil, tidak berpura-pura sudah keluar.
      D.pesanGalat("Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.");
    } finally {
      if (tombolKeluar) tombolKeluar.disabled = false;
    }
  }

  function pasangPeristiwa() {
    db.auth.onAuthStateChange((peristiwa, sesi) => {
      if (peristiwa === "SIGNED_OUT") {
        // Ditunda: memanggil metode auth dari dalam callback bisa deadlock.
        setTimeout(() => {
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
        setTimeout(() => putuskan(sesi), 0);
      }
    });
    formMasuk?.addEventListener("submit", (kejadian) => {
      kejadian.preventDefault();
      masuk(formMasuk);
    });
    tombolKeluar?.addEventListener("click", () => keluar());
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
      window.Mfa.pasang({ db: db, tampil: tampil });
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
