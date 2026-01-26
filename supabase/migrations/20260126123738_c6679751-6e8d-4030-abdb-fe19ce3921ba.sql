-- Create storage bucket for progress reports
INSERT INTO storage.buckets (id, name, public)
VALUES ('progress-reports', 'progress-reports', true)
ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for the progress-reports bucket
CREATE POLICY "Allow public read access to progress reports"
ON storage.objects FOR SELECT
USING (bucket_id = 'progress-reports');

CREATE POLICY "Allow authenticated upload to progress reports"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'progress-reports');

CREATE POLICY "Allow authenticated update to progress reports"
ON storage.objects FOR UPDATE
USING (bucket_id = 'progress-reports');

CREATE POLICY "Allow authenticated delete to progress reports"
ON storage.objects FOR DELETE
USING (bucket_id = 'progress-reports');