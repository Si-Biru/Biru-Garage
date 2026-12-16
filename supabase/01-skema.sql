-- Biru Garage - skema database
--
-- Tujuan: membuat tabel `mobil`, index, RLS beserta policy, dan bucket `foto`
--         beserta batasnya. Berkas ini idempoten: aman dijalankan berulang kali.
--
-- Urutan menjalankan di SQL Editor Supabase:
--   01-skema.sql        -> sekali di awal (berkas ini)
--   02-jadikan-admin.sql-> setelah user admin dibuat di Authentication > Users
--   03 (berkas kunci dua langkah) -> HANYA setelah authenticator admin terdaftar (tugas 2)

-- Tabel katalog mobil. Belum ada data, jadi pembuatan tabel, index, dan policy
-- digabung dalam satu berkas.
create table if not exists public.mobil (
  id          bigint generated always as identity primary key,
  nama        text   not null check (length(btrim(nama)) between 2 and 120),
  merek       text   not null check (length(btrim(merek)) between 2 and 40),
  tahun       int    not null check (tahun between 1980 and 2100),
  harga       bigint not null check (harga > 0),
  km          int    not null default 0 check (km between 0 and 2000000),
  transmisi   text   not null check (transmisi in ('Manual','Otomatis')),
  bbm         text   not null default 'Bensin' check (bbm in ('Bensin','Diesel')),
  warna       text   not null default '',
  -- null = status pajak belum diisi admin; true = aktif; false = tidak aktif.
  pajak_aktif boolean,
  catatan     text   not null default '' check (length(catatan) <= 2000),
  -- Path objek di bucket `foto` (mis. `uuid.jpg`), bukan URL penuh.
  foto        text[] not null default '{}' check (cardinality(foto) <= 30),
  terjual     boolean not null default false,
  -- Waktu posting; dipakai sebagai urutan katalog (terbaru lebih dulu).
  dibuat      timestamptz not null default now()
);

-- Index: urutan katalog, filter merek, filter harga.
create index if not exists mobil_urut  on public.mobil (terjual, dibuat desc);
create index if not exists mobil_merek on public.mobil (merek);
create index if not exists mobil_harga on public.mobil (harga);

-- RLS dan hak akses: baca publik, tulis hanya admin.
alter table public.mobil enable row level security;
revoke all on public.mobil from anon, authenticated;
grant select on public.mobil to anon, authenticated;
grant insert, update, delete on public.mobil to authenticated;

-- Policy ditulis dengan drop lebih dulu supaya berkas bisa dijalankan ulang.
drop policy if exists "semua bisa lihat" on public.mobil;
create policy "semua bisa lihat" on public.mobil for select using (true);

drop policy if exists "admin kelola" on public.mobil;
create policy "admin kelola" on public.mobil for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');

-- Bucket foto: publik dibaca, hanya JPEG maksimal 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto','foto',true, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

-- Foto dibaca publik lewat URL `/storage/v1/object/public/foto/<nama>`, sehingga
-- tidak perlu policy select untuk anon. Jalur itu tidak membuka daftar objek,
-- jadi isi bucket tidak bisa dienumerasi.
drop policy if exists "admin kelola foto" on storage.objects;
create policy "admin kelola foto" on storage.objects for all to authenticated
  using (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin');
