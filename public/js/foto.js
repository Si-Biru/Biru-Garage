/* Foto mobil admin (tugas 3b): validasi berkas, perkecil lewat canvas ke JPEG,
   nama objek acak, dan bantu unggah/hapus di bucket `foto`.
   Validasi tipe di sini hanya kenyamanan klien; pengaman sebenarnya adalah
   bucket (hanya image/jpeg, maks 2 MB) dan hasil canvas yang selalu JPEG. */
(function () {
  "use strict";

  const BATAS_BERKAS = 30;
  const BATAS_UKURAN_SUMBER = 40 * 1024 * 1024;
  const BATAS_DIMENSI_SUMBER = 8000;
  const SISI_MAKS = 1200;
  const BATAS_HASIL = 2097152;
  const KUALITAS_AWAL = 0.75;
  const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const POLA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;

  function galatFoto(pesan) {
    const galat = new Error(pesan);
    galat.pesanFoto = pesan;
    return galat;
  }

  /* Path objek foto yang sah hanya nama UUID + ".jpg" tanpa folder atau URL. */
  function pathSah(path) {
    return typeof path === "string" && POLA_PATH.test(path);
  }

  function jenisDariByte(byte) {
    if (byte && byte.length >= 3 && byte[0] === 0xFF && byte[1] === 0xD8 && byte[2] === 0xFF) {
      return "image/jpeg";
    }
    if (byte && byte.length >= 8 &&
        byte[0] === 0x89 && byte[1] === 0x50 && byte[2] === 0x4E && byte[3] === 0x47 &&
        byte[4] === 0x0D && byte[5] === 0x0A && byte[6] === 0x1A && byte[7] === 0x0A) {
      return "image/png";
    }
    return "";
  }

  async function bacaPotongan(file, mulai, panjang) {
    const hasil = await file.slice(mulai, mulai + panjang).arrayBuffer();
    return new Uint8Array(hasil);
  }

  function markerSof(marker) {
    return marker >= 0xC0 && marker <= 0xCF &&
      marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
  }

  async function dimensiPng(file) {
    const byte = await bacaPotongan(file, 0, 24);
    if (byte.length < 24) return null;
    const lebar = ((byte[16] << 24) | (byte[17] << 16) | (byte[18] << 8) | byte[19]) >>> 0;
    const tinggi = ((byte[20] << 24) | (byte[21] << 16) | (byte[22] << 8) | byte[23]) >>> 0;
    if (lebar < 1 || tinggi < 1) return null;
    return { lebar: lebar, tinggi: tinggi };
  }

  async function dimensiJpeg(file) {
    let pos = 2;
    let langkah = 0;
    while (pos + 1 < file.size && langkah < 10000) {
      langkah++;
      const dua = await bacaPotongan(file, pos, 2);
      if (dua.length < 2 || dua[0] !== 0xFF) return null;
      const marker = dua[1];
      if (marker === 0xFF) {
        pos += 1;
        continue;
      }
      pos += 2;
      if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) continue;
      if (marker === 0xD9 || marker === 0xDA) return null;

      const panjangByte = await bacaPotongan(file, pos, 2);
      if (panjangByte.length < 2) return null;
      const panjang = (panjangByte[0] << 8) | panjangByte[1];
      if (panjang < 2) return null;

      if (markerSof(marker)) {
        const seg = await bacaPotongan(file, pos + 2, 5);
        if (seg.length < 5) return null;
        const tinggi = (seg[1] << 8) | seg[2];
        const lebar = (seg[3] << 8) | seg[4];
        if (lebar < 1 || tinggi < 1) return null;
        return { lebar: lebar, tinggi: tinggi };
      }
      if (pos + panjang > file.size) return null;
      pos += panjang;
    }
    return null;
  }

  async function bacaDimensi(file, jenis) {
    if (jenis === "image/png") return dimensiPng(file);
    if (jenis === "image/jpeg") return dimensiJpeg(file);
    return null;
  }

  /* Pemeriksaan awal sebelum decode berat: ukuran sumber, byte awal, dimensi header. */
  async function periksaBerkas(file) {
    if (!file || typeof file.size !== "number" || file.size <= 0) {
      return { ok: false, pesan: "File kosong atau tidak bisa dibaca." };
    }
    if (file.size > BATAS_UKURAN_SUMBER) {
      return { ok: false, pesan: "Ukuran foto lebih dari 40 MB. Pilih foto yang lebih kecil." };
    }

    let awal;
    try {
      awal = await bacaPotongan(file, 0, 8);
    } catch (galat) {
      return { ok: false, pesan: "File tidak bisa dibaca. Coba pilih ulang fotonya." };
    }
    const jenis = jenisDariByte(awal);
    if (jenis === "") {
      return { ok: false, pesan: "Hanya foto JPG atau PNG yang didukung." };
    }

    let dimensi = null;
    try {
      dimensi = await bacaDimensi(file, jenis);
    } catch (galat) {
      dimensi = null;
    }
    if (!dimensi) {
      return { ok: false, pesan: "File tidak bisa dibaca sebagai foto JPG atau PNG." };
    }
    if (Math.max(dimensi.lebar, dimensi.tinggi) > BATAS_DIMENSI_SUMBER) {
      return {
        ok: false,
        pesan: "Dimensi foto melebihi 8000 px di sisi terpanjang. Perkecil dulu fotonya."
      };
    }
    return { ok: true, jenis: jenis, lebar: dimensi.lebar, tinggi: dimensi.tinggi };
  }

  function keBlob(canvas, kualitas) {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (blob) {
          if (!blob) reject(galatFoto("Gagal memproses foto. Coba lagi."));
          else resolve(blob);
        }, "image/jpeg", kualitas);
      } catch (galat) {
        reject(galatFoto("Gagal memproses foto. Coba lagi."));
      }
    });
  }

  async function bukaBitmap(file) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (galat) {
      try {
        return await createImageBitmap(file);
      } catch (galatLagi) {
        throw galatFoto("File tidak bisa dibaca sebagai foto JPG atau PNG.");
      }
    }
  }

  /* Selalu menggambar ulang piksel ke canvas lalu encode JPEG: EXIF/GPS hilang,
     latar transparan menjadi putih, sisi terpanjang maksimal 1200 px. */
  async function kecilkanKeJpeg(file) {
    const bitmap = await bukaBitmap(file);
    try {
      if (Math.max(bitmap.width, bitmap.height) > BATAS_DIMENSI_SUMBER) {
        throw galatFoto("Dimensi foto melebihi 8000 px di sisi terpanjang. Perkecil dulu fotonya.");
      }
      const skalaAwal = Math.min(1, SISI_MAKS / Math.max(bitmap.width, bitmap.height));
      const rencana = [
        { skala: skalaAwal, kualitas: KUALITAS_AWAL },
        { skala: skalaAwal, kualitas: 0.65 },
        { skala: skalaAwal, kualitas: 0.55 },
        { skala: skalaAwal * 0.8, kualitas: 0.55 },
        { skala: skalaAwal * 0.6, kualitas: 0.5 },
        { skala: skalaAwal * 0.45, kualitas: 0.45 }
      ];

      for (let i = 0; i < rencana.length; i++) {
        const coba = rencana[i];
        const lebar = Math.max(1, Math.round(bitmap.width * coba.skala));
        const tinggi = Math.max(1, Math.round(bitmap.height * coba.skala));
        const canvas = document.createElement("canvas");
        canvas.width = lebar;
        canvas.height = tinggi;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw galatFoto("Gagal memproses foto. Coba lagi.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, lebar, tinggi);
        ctx.drawImage(bitmap, 0, 0, lebar, tinggi);
        const blob = await keBlob(canvas, coba.kualitas);
        if (blob.type === "image/jpeg" && blob.size > 0 && blob.size <= BATAS_HASIL) {
          try {
            blob.tahapKecil = i + 1;
          } catch (galat) {
            // Hanya penanda untuk pesan admin; kegagalan menempel tidak fatal.
          }
          return blob;
        }
      }
      throw galatFoto("Foto masih lebih dari 2 MB setelah diperkecil. Pilih foto lain.");
    } finally {
      if (typeof bitmap.close === "function") bitmap.close();
    }
  }

  function formatUuidV4(byte) {
    byte[6] = (byte[6] & 0x0f) | 0x40;
    byte[8] = (byte[8] & 0x3f) | 0x80;
    const hex = [];
    for (let i = 0; i < 16; i++) hex.push((byte[i] + 0x100).toString(16).slice(1));
    return hex.slice(0, 4).join("") + "-" + hex.slice(4, 6).join("") + "-" +
      hex.slice(6, 8).join("") + "-" + hex.slice(8, 10).join("") + "-" +
      hex.slice(10, 16).join("");
  }

  /* crypto.randomUUID bila ada; cadangan crypto.getRandomValues lalu Math.random
     agar nama objek tetap UUID v4 di browser lama atau konteks non-secure. */
  function uuidAcak() {
    if (typeof crypto !== "undefined" && crypto) {
      if (typeof crypto.randomUUID === "function") {
        try {
          const uuid = crypto.randomUUID();
          if (typeof uuid === "string" && POLA_UUID.test(uuid)) return uuid;
        } catch (galat) {
          // Lanjut ke cadangan.
        }
      }
      if (typeof crypto.getRandomValues === "function") {
        try {
          const byte = new Uint8Array(16);
          crypto.getRandomValues(byte);
          return formatUuidV4(byte);
        } catch (galat) {
          // Lanjut ke cadangan.
        }
      }
    }
    const byte = new Uint8Array(16);
    for (let i = 0; i < 16; i++) byte[i] = Math.floor(Math.random() * 256);
    return formatUuidV4(byte);
  }

  function namaBaru() {
    let uuid;
    try {
      uuid = uuidAcak();
    } catch (galat) {
      throw galatFoto("Gagal membuat nama foto. Coba lagi.");
    }
    if (typeof uuid !== "string" || !POLA_UUID.test(uuid)) {
      throw galatFoto("Gagal membuat nama foto. Coba lagi.");
    }
    return uuid.toLowerCase() + ".jpg";
  }

  function urlPublik(db, path) {
    if (!pathSah(path)) return "";
    try {
      const hasil = db.storage.from("foto").getPublicUrl(path);
      return hasil && hasil.data && typeof hasil.data.publicUrl === "string" ? hasil.data.publicUrl : "";
    } catch (galat) {
      return "";
    }
  }

  async function unggahFoto(db, blob, nama) {
    try {
      const hasil = await db.storage.from("foto").upload(nama, blob, {
        contentType: "image/jpeg",
        cacheControl: "31536000"
      });
      return hasil || { data: null, error: new Error("unggah gagal") };
    } catch (galat) {
      return { data: null, error: galat };
    }
  }

  async function hapusFoto(db, paths) {
    const daftar = Array.isArray(paths)
      ? paths.filter(pathSah)
      : [];
    if (!db || daftar.length === 0) return { data: [], error: null };
    try {
      const hasil = await db.storage.from("foto").remove(daftar);
      return hasil || { data: null, error: new Error("hapus gagal") };
    } catch (galat) {
      return { data: null, error: galat };
    }
  }

  window.FotoMobil = {
    BATAS_BERKAS: BATAS_BERKAS,
    BATAS_UKURAN_SUMBER: BATAS_UKURAN_SUMBER,
    BATAS_DIMENSI_SUMBER: BATAS_DIMENSI_SUMBER,
    SISI_MAKS: SISI_MAKS,
    BATAS_HASIL: BATAS_HASIL,
    jenisDariByte: jenisDariByte,
    pathSah: pathSah,
    periksaBerkas: periksaBerkas,
    kecilkanKeJpeg: kecilkanKeJpeg,
    namaBaru: namaBaru,
    urlPublik: urlPublik,
    unggahFoto: unggahFoto,
    hapusFoto: hapusFoto
  };
})();
