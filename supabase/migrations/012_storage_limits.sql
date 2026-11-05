drop policy if exists enrolled_material_files on storage.objects;
-- Learners receive watermarked copies through the authenticated file endpoint.
-- Originals remain accessible only to teachers and the server service role.
update storage.buckets set file_size_limit=26214400,allowed_mime_types=array['application/pdf','text/plain','image/jpeg','image/png','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation'] where id in ('course-materials','submissions');
update storage.buckets set file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'] where id='public-assets';
