-- JANGAN dijalankan sekarang; jalankan setelah admin berhasil mendaftarkan
-- authenticator (tugas 2). Sebelum authenticator terdaftar, berkas ini akan
-- mengunci admin dari fitur kelola stok (syarat kunci dua langkah tak terpenuhi).
--
-- Jalankan setelah 01-skema.sql dan 02-jadikan-admin.sql. Idempoten.
alter policy "admin kelola" on public.mobil
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');

alter policy "admin kelola foto" on storage.objects
  using (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');

-- HP hilang? Hapus faktor TOTP lama, lalu login untuk mendaftarkan ulang.
-- Ganti email di bawah dengan email admin yang sebenarnya.
-- delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'ganti@email.com');
