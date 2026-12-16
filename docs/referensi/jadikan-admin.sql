-- Jalankan SETELAH membuat user di Authentication > Users. Ganti emailnya.
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
where email = 'ganti@email.com';
