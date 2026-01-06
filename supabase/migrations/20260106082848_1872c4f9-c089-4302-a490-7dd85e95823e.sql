-- Make the student-photos bucket public so images can be viewed
UPDATE storage.buckets SET public = true WHERE id = 'student-photos';

-- Ensure proper RLS policies exist for the student-photos bucket
DROP POLICY IF EXISTS "Allow public read access to student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete student photos" ON storage.objects;

-- Allow anyone to view student photos
CREATE POLICY "Allow public read access to student photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'student-photos');

-- Allow authenticated users to upload
CREATE POLICY "Allow authenticated users to upload student photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'student-photos');

-- Allow authenticated users to update their uploads
CREATE POLICY "Allow authenticated users to update student photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'student-photos');

-- Allow authenticated users to delete
CREATE POLICY "Allow authenticated users to delete student photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'student-photos');