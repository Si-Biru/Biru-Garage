create table public.mobil (
  id bigint generated always as identity primary key,
  nama text not null, tahun int not null, harga bigint not null, km int not null default 0,
  transmisi text not null check (transmisi in ('Manual','Otomatis')),
  bbm text not null default 'Bensin', warna text default '', catatan text default '',
  foto text[] not null default '{}', terjual boolean not null default false,
  dibuat timestamptz not null default now()
);
alter table public.mobil enable row level security;
grant select on public.mobil to anon, authenticated;
grant insert, update, delete on public.mobil to authenticated;

create policy "semua bisa lihat" on public.mobil for select using (true);
create policy "admin kelola" on public.mobil for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');

insert into storage.buckets (id, name, public) values ('foto','foto',true);
create policy "admin kelola foto" on storage.objects for all to authenticated
  using (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin');
