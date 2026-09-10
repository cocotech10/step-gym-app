-- Sub-aspect notes + raw score for auto-convert evaluations
ALTER TABLE public.student_progress_ratings
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS raw_score numeric;

COMMENT ON COLUMN public.student_progress_ratings.notes IS 'Optional evaluator notes for this sub-aspect; used as AI context for report generation';
COMMENT ON COLUMN public.student_progress_ratings.raw_score IS 'Numeric score entered before auto-converting to star rating';
