-- Create table for student progress records
CREATE TABLE public.student_progress_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  observation_date DATE NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_progress_records ENABLE ROW LEVEL SECURITY;

-- Create policy for access
CREATE POLICY "Allow all access to student_progress_records" 
ON public.student_progress_records 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Create trigger for updated_at
CREATE TRIGGER update_student_progress_records_updated_at
BEFORE UPDATE ON public.student_progress_records
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create table for generated progress reports
CREATE TABLE public.student_progress_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  report_title TEXT NOT NULL,
  report_content TEXT NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_progress_reports ENABLE ROW LEVEL SECURITY;

-- Create policy for access
CREATE POLICY "Allow all access to student_progress_reports" 
ON public.student_progress_reports 
FOR ALL 
USING (true) 
WITH CHECK (true);