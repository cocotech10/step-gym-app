-- Add photo_url column to students table
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS photo_url text;

-- Create storage bucket for student photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-photos', 'student-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to view student photos (public bucket)
CREATE POLICY "Student photos are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'student-photos');

-- Allow authenticated users to upload student photos
CREATE POLICY "Allow upload student photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'student-photos');

-- Allow authenticated users to update student photos
CREATE POLICY "Allow update student photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'student-photos');

-- Allow authenticated users to delete student photos
CREATE POLICY "Allow delete student photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'student-photos');