/* Pembantu bersama untuk beranda, detail, dan admin.
   Hanya yang sudah dipakai sekarang; helper format belum ada. */
(function () {
  "use strict";

  function configSah() {
    const url = typeof SUPABASE_URL === "string" ? SUPABASE_URL : "";
    const kunci = typeof SUPABASE_KEY === "string" ? SUPABASE_KEY : "";
    return url.indexOf("https://") === 0 && kunci.length > 0 && kunci.indexOf("GANTI") === -1;
  }

  function buatKlien() {
    if (typeof supabase === "undefined") return null;
    try {
      return supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      });
    } catch (galat) {
      return null;
    }
  }

  function el(id) { return document.getElementById(id); }

  function tampilkan(node) { if (node) node.hidden = false; }

  function sembunyikan(node) { if (node) node.hidden = true; }

  /* Menyetel satu kotak pesan selalu mengosongkan kotak yang lain. */
  function isi(kotak, teks) {
    if (!kotak) return;
    kotak.textContent = teks;
    kotak.hidden = teks === "";
  }

  function pesanGalat(teks) {
    isi(el("galat"), teks);
    isi(el("status"), "");
  }

  function pesanStatus(teks) {
    isi(el("status"), teks);
    isi(el("galat"), "");
  }

  function bersihkanPesan() {
    isi(el("galat"), "");
    isi(el("status"), "");
  }

  function fokusKe(section) {
    if (!section) return;
    const judul = section.querySelector("h1[tabindex='-1']");
    if (judul) judul.focus();
  }

  /* Satu-satunya tempat galat Supabase diterjemahkan. Pesan mentah tidak pernah dipakai. */
  function pesanGalatAuth(error) {
    const status = error && typeof error.status === "number" ? error.status : null;
    const kode = error && error.code ? String(error.code) : "";
    const nama = error && error.name ? String(error.name) : "";
    const pesan = error && error.message ? String(error.message) : "";

    if (status === 429 || kode === "over_request_rate_limit" || kode === "over_email_send_rate_limit") {
      return "Terlalu banyak percobaan masuk. Tunggu beberapa menit, lalu coba lagi.";
    }
    if (status === 0 || nama === "AuthRetryableFetchError" || pesan.indexOf("Failed to fetch") !== -1 || pesan.indexOf("NetworkError") !== -1) {
      return "Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.";
    }
    if (kode === "invalid_credentials" || kode === "email_not_confirmed" || kode === "invalid_grant" || status === 400) {
      return "Email atau kata sandi salah.";
    }
    return "Gagal masuk. Coba lagi. Bila tetap gagal, hubungi pemilik akun.";
  }

  function statusDari(error) {
    if (error && typeof error.status === "number") return error.status;
    const akar = error && error.cause;
    if (akar && typeof akar.status === "number") return akar.status;
    return null;
  }

  function teksDari(error, kunci) {
    if (error && error[kunci]) return String(error[kunci]);
    const akar = error && error.cause;
    if (akar && akar[kunci]) return String(akar[kunci]);
    return "";
  }

  /* Terjemahan galat MFA (Supabase). Pesan mentah tidak pernah dipakai.
     konteks: "masuk" (tantangan kode), "panel" (kelola perangkat),
     kosong/undefined (pendaftaran, perilaku 2b). */
  function pesanGalatMfa(error, konteks) {
    const status = statusDari(error);
    const kode = teksDari(error, "code");
    const nama = teksDari(error, "name");
    const pesan = teksDari(error, "message");

    if (kode === "mfa_verification_failed") {
      return "Kode salah atau sudah kedaluwarsa. Ketik kode terbaru dari aplikasi, lalu coba lagi.";
    }
    if (kode === "mfa_challenge_expired") {
      return "Kode verifikasi sudah kedaluwarsa. Coba lagi dengan kode terbaru dari aplikasi.";
    }
    if (status === 429 || kode === "over_request_rate_limit") {
      return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
    }
    if (status === 0 || nama === "AuthRetryableFetchError" || pesan.indexOf("Failed to fetch") !== -1 || pesan.indexOf("NetworkError") !== -1) {
      return "Tidak bisa menghubungi server. Periksa koneksi, lalu coba lagi.";
    }
    if (kode === "mfa_factor_not_found") {
      if (konteks === "masuk") return "Authenticator yang dipilih sudah tidak terdaftar. Pilih authenticator lain, atau masuk lagi bila tidak ada yang tersisa.";
      if (konteks === "panel") return "Authenticator sudah tidak terdaftar. Masuk lagi untuk memeriksa keadaan akun.";
      return "Kode pendaftaran sudah tidak berlaku. Tekan \u201cBuat kode baru\u201d, lalu coba lagi.";
    }
    if (kode === "mfa_factor_name_conflict") {
      return "Nama perangkat sudah dipakai. Pilih nama lain.";
    }
    if (kode === "insufficient_aal") {
      return "Sesi belum terverifikasi dua langkah. Masuk lagi dengan kata sandi dan kode 6 angka, lalu coba lagi.";
    }
    if (kode === "too_many_enrolled_mfa_factors") {
      return "Batas jumlah authenticator sudah tercapai. Gunakan perangkat yang sudah terdaftar.";
    }
    if (kode === "mfa_ip_address_mismatch") {
      return "Koneksi berubah saat verifikasi. Coba lagi.";
    }
    if (kode === "mfa_verification_rejected") {
      return "Verifikasi ditolak server. Coba lagi atau hubungi pemilik akun.";
    }
    if (kode === "mfa_totp_enroll_disabled" || kode === "mfa_totp_verify_disabled") {
      return "Pendaftaran atau verifikasi authenticator sedang dinonaktifkan di server Supabase.";
    }
    if (nama === "AuthSessionMissingError" || status === 401 || kode === "session_not_found") {
      return "Sesi berakhir. Masuk lagi.";
    }
    return "Gagal memproses authenticator. Coba lagi. Bila tetap gagal, hubungi pemilik akun.";
  }

  window.Dasar = {
    configSah: configSah,
    buatKlien: buatKlien,
    el: el,
    tampilkan: tampilkan,
    sembunyikan: sembunyikan,
    pesanGalat: pesanGalat,
    pesanStatus: pesanStatus,
    bersihkanPesan: bersihkanPesan,
    fokusKe: fokusKe,
    pesanGalatAuth: pesanGalatAuth,
    pesanGalatMfa: pesanGalatMfa
  };
})();
