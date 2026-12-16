// /mobil/:id : kartu pratinjau (foto, nama, harga) untuk WhatsApp, lalu pindah ke detail di website
const bersih = v => String(v).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

export default async (req) => {
  const { origin, pathname } = new URL(req.url);
  const id = pathname.split("/")[2];
  const keBeranda = () => Response.redirect(origin + "/", 302);
  if (!/^\d+$/.test(id)) return keBeranda();

  // URL dan publishable key dibaca dari config.js, jadi cukup diisi di satu tempat
  const config = await (await fetch(origin + "/config.js")).text();
  const ambil = nama => config.match(new RegExp(nama + '\\s*=\\s*"([^"]+)"'))?.[1];
  const res = await fetch(`${ambil("SUPABASE_URL")}/rest/v1/mobil?id=eq.${id}&select=nama,tahun,harga,foto,terjual`,
    { headers: { apikey: ambil("SUPABASE_KEY") } });
  const m = res.ok ? (await res.json())[0] : null;
  if (!m) return keBeranda();

  const judul = bersih(`${m.nama} (${m.tahun})`);
  const harga = m.terjual ? "Terjual" : "Rp " + Number(m.harga).toLocaleString("id-ID");
  const foto = m.foto?.[0];
  return new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>${judul} | Biru Garage</title>
<meta property="og:type" content="website">
<meta property="og:title" content="${judul}">
<meta property="og:description" content="${harga} · Biru Garage">
<meta property="og:url" content="${origin}/mobil/${id}">
${foto ? `<meta property="og:image" content="${bersih(foto)}">` : ""}
</head><body><a href="/#mobil-${id}">Lihat ${judul}</a>
<script>location.replace("/#mobil-${id}")</script></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } });
};

export const config = { path: "/mobil/:id" };
