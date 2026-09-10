-- Add auto star-rating conversion settings to FMS sub-aspects
ALTER TABLE public.fms_sub_aspects
  ADD COLUMN IF NOT EXISTS auto_convert boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS score_unit text,
  ADD COLUMN IF NOT EXISTS star_thresholds jsonb;

COMMENT ON COLUMN public.fms_sub_aspects.auto_convert IS 'When true, numeric scores are converted to 1-5 star ratings';
COMMENT ON COLUMN public.fms_sub_aspects.score_unit IS 'Shared unit for all star thresholds (e.g. detik, menit, jam, cm)';
COMMENT ON COLUMN public.fms_sub_aspects.star_thresholds IS 'JSON array of {star, min, max} thresholds for stars 1-5';
