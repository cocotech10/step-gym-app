-- Create table for progress periods (main progress record)
CREATE TABLE public.student_progress_periods (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  period_start_date DATE NOT NULL,
  period_end_date DATE NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for aspect evaluations
CREATE TABLE public.student_progress_evaluations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  aspect TEXT NOT NULL,
  sub_aspect TEXT NOT NULL,
  sub_aspect_description TEXT,
  is_achieved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.student_progress_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_evaluations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for student_progress_periods
CREATE POLICY "Allow all access to student_progress_periods"
ON public.student_progress_periods
FOR ALL
USING (true)
WITH CHECK (true);

-- Create RLS policies for student_progress_evaluations
CREATE POLICY "Allow all access to student_progress_evaluations"
ON public.student_progress_evaluations
FOR ALL
USING (true)
WITH CHECK (true);

-- Add trigger for updated_at
CREATE TRIGGER update_student_progress_periods_updated_at
BEFORE UPDATE ON public.student_progress_periods
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster queries
CREATE INDEX idx_student_progress_periods_student_id ON public.student_progress_periods(student_id);
CREATE INDEX idx_student_progress_evaluations_period_id ON public.student_progress_evaluations(progress_period_id);

-- Update student_progress_reports to link to progress_period
ALTER TABLE public.student_progress_reports 
ADD COLUMN progress_period_id UUID REFERENCES public.student_progress_periods(id) ON DELETE SET NULL;