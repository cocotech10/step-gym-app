-- Create a table for progress evaluation templates that can be assigned to multiple students
-- This allows admin to create one evaluation and assign it to multiple students
CREATE TABLE public.progress_evaluations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  period_start_date DATE NOT NULL,
  period_end_date DATE NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create junction table to link progress evaluations to students
CREATE TABLE public.progress_evaluation_students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_evaluation_id UUID NOT NULL REFERENCES public.progress_evaluations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  progress_period_id UUID REFERENCES public.student_progress_periods(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_evaluation_id, student_id)
);

-- Enable Row Level Security
ALTER TABLE public.progress_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_evaluation_students ENABLE ROW LEVEL SECURITY;

-- Create policies for progress_evaluations
CREATE POLICY "Allow all access to progress_evaluations" 
ON public.progress_evaluations 
FOR ALL 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Staff can manage progress evaluations" 
ON public.progress_evaluations 
FOR ALL 
USING (is_staff_user()) 
WITH CHECK (is_staff_user());

CREATE POLICY "Staff can view progress evaluations" 
ON public.progress_evaluations 
FOR SELECT 
USING (is_staff_user());

-- Create policies for progress_evaluation_students
CREATE POLICY "Allow all access to progress_evaluation_students" 
ON public.progress_evaluation_students 
FOR ALL 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Staff can manage progress evaluation students" 
ON public.progress_evaluation_students 
FOR ALL 
USING (is_staff_user()) 
WITH CHECK (is_staff_user());

CREATE POLICY "Staff can view progress evaluation students" 
ON public.progress_evaluation_students 
FOR SELECT 
USING (is_staff_user());

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_progress_evaluations_updated_at
BEFORE UPDATE ON public.progress_evaluations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_progress_evaluation_students_evaluation ON public.progress_evaluation_students(progress_evaluation_id);
CREATE INDEX idx_progress_evaluation_students_student ON public.progress_evaluation_students(student_id);