/* Pratinjau /mobil/:id untuk kartu WhatsApp: judul, harga, dan foto.
   Membaca public/config.js sebagai teks (tanpa eval/new Function), lalu
   memanggil REST Supabase dengan publishable key. Semua teks database
   di-escape sebelum masuk ke HTML. */

const POLA_ID = /^\d+$/;
const BATAS_ID = "9223372036854775807";
const POLA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;
const BATAS_WAKTU = 5000;

function esc(nilai) {
  return String(nilai === null || nilai === undefined ? "" : nilai)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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
  if (n === null || n < 0) return "Harga belum tersedia";
  if (n >= 1000000000) {
    return "Rp " + (n / 1000000000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " M";
  }
  if (n >= 1000000) {
    return "Rp " + (n / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt";
  }
  return "Rp " + n.toLocaleString("id-ID");
}

function idSah(idMentah) {
  if (!POLA_ID.test(idMentah)) return null;
  const id = idMentah.replace(/^0+(?=\d)/, "");
  if (id.length > BATAS_ID.length) return null;
  if (id.length === BATAS_ID.length && id > BATAS_ID) return null;
  return id;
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

/* Mengambil satu konstanta string dari config.js tanpa menjalankan kode. */
function bacaKonstantaString(teksConfig, nama) {
  const baris = String(teksConfig).split(/\r?\n/);
  for (let i = 0; i < baris.length; i += 1) {
    const cocok = baris[i].match(/^\s*(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(.+?)\s*;?\s*$/);
    if (!cocok || cocok[1] !== nama) continue;
    const nilai = cocok[2].trim();
    if (nilai.length >= 2 && nilai[0] === '"' && nilai[nilai.length - 1] === '"') {
      try {
        return JSON.parse(nilai);
      } catch (galat) {
        return null;
      }
    }
    if (nilai.length >= 2 && nilai[0] === "'" && nilai[nilai.length - 1] === "'") {
      return nilai.slice(1, -1).replace(/\\(['"\\])/g, "$1");
    }
    return null;
  }
  return null;
}

function uraiConfig(teksConfig) {
  const url = bacaKonstantaString(teksConfig, "SUPABASE_URL");
  const kunci = bacaKonstantaString(teksConfig, "SUPABASE_KEY");
  if (!url || !kunci) return null;
  if (url.indexOf("GANTI") !== -1 || kunci.indexOf("GANTI") !== -1) return null;
  if (kunciRahasia(kunci)) return null;
  let alamat;
  try {
    alamat = new URL(url);
  } catch (galat) {
    return null;
  }
  if (alamat.protocol !== "https:") return null;
  return { supabaseUrl: alamat.origin, supabaseKey: kunci };
}

async function ambil(url, opsi) {
  const pengendali = new AbortController();
  const pewaktu = setTimeout(function () { pengendali.abort(); }, BATAS_WAKTU);
  try {
    const gabung = Object.assign({}, opsi || {}, { signal: pengendali.signal });
    return await fetch(url, gabung);
  } finally {
    clearTimeout(pewaktu);
  }
}

function cspPratinjau(originSupabase) {
  const sumberGambar = originSupabase ? "'self' " + originSupabase : "'self'";
  return "default-src 'none'; img-src " + sumberGambar + "; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
}

function headerKeamanan(csp, cache) {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": cache,
    "Content-Security-Policy": csp,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "X-Robots-Tag": "noindex"
  };
}

function halamanGalat(status, judul, pesan, csp) {
  const html = '<!doctype html>\n' +
    '<html lang="id">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<meta name="robots" content="noindex">\n' +
    '<title>' + esc(judul) + ' | Biru Garage</title>\n' +
    '</head>\n<body>\n' +
    '<main>\n' +
    '<h1>' + esc(judul) + '</h1>\n' +
    '<p>' + esc(pesan) + '</p>\n' +
    '<p><a href="/">Kembali ke beranda</a></p>\n' +
    '</main>\n</body>\n</html>';
  return new Response(html, { status: status, headers: headerKeamanan(csp, "no-store") });
}

function respons404(csp) {
  return halamanGalat(404, "Mobil tidak ditemukan", "Mobil yang Anda cari tidak tersedia atau sudah tidak ada di stok.", csp);
}

function respons503(csp) {
  return halamanGalat(503, "Pratinjau belum bisa dimuat", "Pratinjau mobil sedang tidak tersedia. Coba lagi beberapa saat lagi.", csp);
}

function responsPratinjau(origin, id, mobil, config, csp) {
  const nama = teks(mobil.nama).trim() || "Mobil";
  const tahun = teks(mobil.tahun).trim();
  const judul = tahun ? nama + " (" + tahun + ")" : nama;
  const terjual = mobil.terjual === true;
  const deskripsi = (terjual ? "Terjual" : formatHarga(mobil.harga)) + " · Biru Garage";
  const foto = fotoPertama(mobil.foto);
  const gambar = foto
    ? new URL("/storage/v1/object/public/foto/" + encodeURIComponent(foto), config.supabaseUrl).toString()
    : new URL("/aset/logo-profil.png", origin).toString();
  const urlHalaman = origin + "/mobil/" + id;
  const urlDetail = "/detail.html?id=" + id;
  const judulAman = esc(judul);
  const deskripsiAman = esc(deskripsi);
  const html = '<!doctype html>\n' +
    '<html lang="id">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<meta name="robots" content="noindex">\n' +
    '<title>' + judulAman + ' | Biru Garage</title>\n' +
    '<meta name="description" content="' + deskripsiAman + '">\n' +
    '<meta property="og:type" content="website">\n' +
    '<meta property="og:site_name" content="Biru Garage">\n' +
    '<meta property="og:title" content="' + judulAman + '">\n' +
    '<meta property="og:description" content="' + deskripsiAman + '">\n' +
    '<meta property="og:url" content="' + esc(urlHalaman) + '">\n' +
    '<meta property="og:image" content="' + esc(gambar) + '">\n' +
    '<meta property="og:image:alt" content="' + esc(nama) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta http-equiv="refresh" content="0;url=' + esc(urlDetail) + '">\n' +
    '</head>\n<body>\n' +
    '<p><a href="' + esc(urlDetail) + '">Lihat detail ' + judulAman + '</a></p>\n' +
    '</body>\n</html>';
  return new Response(html, { status: 200, headers: headerKeamanan(csp, "public, max-age=0, must-revalidate") });
}

export default async function (req) {
  let csp = cspPratinjau(null);
  try {
    const { origin, pathname } = new URL(req.url);
    const cocok = pathname.match(/^\/mobil\/([^/]+)\/?$/);
    let idMentah = "";
    if (cocok) {
      try {
        idMentah = decodeURIComponent(cocok[1]);
      } catch (galat) {
        idMentah = "";
      }
    }
    const id = idSah(idMentah);
    if (!id) return respons404(csp);

    const resConfig = await ambil(origin + "/config.js", {
      cache: "no-store",
      headers: { Accept: "text/javascript, text/plain, */*" }
    });
    if (!resConfig || !resConfig.ok) return respons503(csp);
    const teksConfig = await resConfig.text();
    const config = uraiConfig(teksConfig);
    if (!config) return respons503(csp);
    csp = cspPratinjau(config.supabaseUrl);

    const urlApi = new URL("/rest/v1/mobil", config.supabaseUrl);
    urlApi.searchParams.set("id", "eq." + id);
    urlApi.searchParams.set("select", "nama,tahun,harga,foto,terjual");
    const resData = await ambil(urlApi.toString(), {
      cache: "no-store",
      headers: {
        apikey: config.supabaseKey,
        Authorization: "Bearer " + config.supabaseKey,
        Accept: "application/json"
      }
    });
    if (!resData || !resData.ok) return respons503(csp);
    let data;
    try {
      data = await resData.json();
    } catch (galat) {
      return respons503(csp);
    }
    if (!Array.isArray(data)) return respons503(csp);
    if (data.length === 0) return respons404(csp);
    const mobil = data[0];
    if (!mobil || typeof mobil !== "object") return respons503(csp);
    return responsPratinjau(origin, id, mobil, config, csp);
  } catch (galat) {
    return respons503(csp);
  }
}

export const config = { path: "/mobil/:id" };
