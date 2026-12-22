-- Sudah dijalankan pemilik pada 2026-12-18 (diverifikasi lewat pg_policies).
-- Berkas ini idempoten; jangan dijalankan ulang kecuali pemilik meminta.
-- Efeknya: tulis ke tabel mobil dan bucket foto hanya diizinkan untuk sesi aal2
-- (login kata sandi + kode dari authenticator).
--
-- Urutan asal: 01-skema.sql, 02-jadikan-admin.sql, lalu berkas ini.
alter policy "admin kelola" on public.mobil
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');

alter policy "admin kelola foto" on storage.objects
  using (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');

-- HP hilang? Hapus faktor TOTP lama, lalu login untuk mendaftarkan ulang.
-- Ganti email di bawah dengan email admin yang sebenarnya.
-- delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'ganti@email.com');
