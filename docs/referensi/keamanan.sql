-- Jalankan sekali di SQL Editor, setelah setup.sql. Aman dijalankan ulang.
-- Foto: hanya JPEG, maksimal 2 MB (admin.html selalu mengirim JPEG kecil).
update storage.buckets
set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg']
where id = 'foto';
