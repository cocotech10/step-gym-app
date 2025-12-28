-- Drop the old student_progress_evaluations table
DROP TABLE IF EXISTS public.student_progress_evaluations;

-- Create new table for 5-star rating evaluations
CREATE TABLE public.student_progress_evaluations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  aspect TEXT NOT NULL,
  sub_aspect TEXT NOT NULL,
  sub_aspect_description TEXT,
  rating INTEGER NOT NULL DEFAULT 1 CHECK (rating >= 1 AND rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_progress_evaluations ENABLE ROW LEVEL SECURITY;

-- Create RLS policy
CREATE POLICY "Allow all access to student_progress_evaluations" 
ON public.student_progress_evaluations 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_progress_evaluations_period ON public.student_progress_evaluations(progress_period_id);