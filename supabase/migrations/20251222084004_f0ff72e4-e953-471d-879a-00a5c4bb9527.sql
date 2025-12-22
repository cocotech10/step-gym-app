-- Create body measurements table
CREATE TABLE public.student_body_measurements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  measurement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  height_cm NUMERIC(5,2) NULL,
  weight_kg NUMERIC(5,2) NULL,
  height_sitting_cm NUMERIC(5,2) NULL,
  arm_length_cm NUMERIC(5,2) NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_body_measurements ENABLE ROW LEVEL SECURITY;

-- Create policy for all access
CREATE POLICY "Allow all access to student_body_measurements"
ON public.student_body_measurements
FOR ALL
USING (true)
WITH CHECK (true);

-- Add trigger for updated_at
CREATE TRIGGER update_student_body_measurements_updated_at
BEFORE UPDATE ON public.student_body_measurements
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_student_body_measurements_student_id ON public.student_body_measurements(student_id);
CREATE INDEX idx_student_body_measurements_date ON public.student_body_measurements(measurement_date DESC);