-- Wajibkan kode 6 digit (aal2) untuk mengubah data. Jalankan SETELAH admin berhasil mendaftarkan authenticator.
alter policy "admin kelola" on public.mobil
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');
alter policy "admin kelola foto" on storage.objects
  using (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2')
  with check (bucket_id = 'foto' and (auth.jwt()->'app_metadata'->>'role') = 'admin' and (auth.jwt()->>'aal') = 'aal2');

-- HP hilang? Hapus authenticator lama, lalu login untuk daftar ulang:
-- delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'ganti@email.com');
