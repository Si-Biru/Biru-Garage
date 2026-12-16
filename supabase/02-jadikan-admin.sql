-- Biru Garage - jadikan user admin
--
-- Jalankan SETELAH user dibuat di Authentication > Users.
-- Email di bawah HARUS diganti dengan email admin yang sebenarnya.
-- JANGAN menjalankan berkas ini untuk email lain: query ini memberi role admin.
-- Tidak ada email asli yang disimpan di berkas ini.
--
-- Sebelum menjalankan, periksa tipe kolomnya:
--   select email, jsonb_typeof(raw_app_meta_data) from auth.users;
-- Hasilnya harus "object" atau "null". Tipe lain (mis. "string") berarti data
-- lama rusak dan harus diperbaiki dulu.
--
-- coalesce wajib: pada user baru raw_app_meta_data bisa NULL, dan NULL || jsonb
-- tetap NULL, sehingga role tidak pernah terpasang tanpa terlihat gagal.
--
-- Setelah menjalankan, admin harus keluar lalu masuk lagi. JWT lama masih
-- membawa role lama sampai sesi baru diterbitkan.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'ganti@email.com';
