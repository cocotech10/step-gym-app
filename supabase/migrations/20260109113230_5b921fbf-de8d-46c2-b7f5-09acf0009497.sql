-- Add media_urls column to objectives table
ALTER TABLE public.objectives
ADD COLUMN media_urls TEXT[] DEFAULT '{}';

-- Create storage bucket for objective media
INSERT INTO storage.buckets (id, name, public)
VALUES ('objective-media', 'objective-media', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to objective-media bucket
CREATE POLICY "Authenticated users can upload objective media"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'objective-media');

-- Allow public read access to objective media
CREATE POLICY "Public can view objective media"
ON storage.objects
FOR SELECT
USING (bucket_id = 'objective-media');

-- Allow authenticated users to delete their uploads
CREATE POLICY "Authenticated users can delete objective media"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'objective-media');