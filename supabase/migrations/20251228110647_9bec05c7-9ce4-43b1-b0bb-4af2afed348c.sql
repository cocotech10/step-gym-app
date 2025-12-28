-- Create table for storing progress reports
CREATE TABLE public.student_progress_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  development_feedback_raw TEXT,
  development_feedback_enhanced TEXT,
  future_planning_raw TEXT,
  future_planning_enhanced TEXT,
  pdf_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Enable RLS
ALTER TABLE public.student_progress_reports ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Allow full access to student_progress_reports"
ON public.student_progress_reports
FOR ALL
USING (true)
WITH CHECK (true);

-- Create index
CREATE INDEX idx_student_progress_reports_period ON public.student_progress_reports(progress_period_id);
CREATE INDEX idx_student_progress_reports_student ON public.student_progress_reports(student_id);

-- Create trigger for updated_at
CREATE TRIGGER update_student_progress_reports_updated_at
BEFORE UPDATE ON public.student_progress_reports
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();