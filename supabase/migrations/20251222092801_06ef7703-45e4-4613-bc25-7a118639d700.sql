-- Create sequence for employee code
CREATE SEQUENCE IF NOT EXISTS employee_code_seq START 1;

-- Create staff table
CREATE TABLE public.staff (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone_number TEXT,
  date_of_birth DATE,
  gender TEXT,
  address TEXT,
  role TEXT NOT NULL DEFAULT 'teacher',
  status TEXT NOT NULL DEFAULT 'active',
  employee_code TEXT UNIQUE,
  joining_date DATE DEFAULT CURRENT_DATE,
  photo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create staff_rooms junction table for many-to-many relationship
CREATE TABLE public.staff_rooms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(staff_id, room_id)
);

-- Enable Row Level Security
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_rooms ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for staff
CREATE POLICY "Allow all access to staff" 
ON public.staff 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Create RLS policies for staff_rooms
CREATE POLICY "Allow all access to staff_rooms" 
ON public.staff_rooms 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Create function to auto-generate employee code
CREATE OR REPLACE FUNCTION public.generate_employee_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.employee_code IS NULL OR NEW.employee_code = '' THEN
    NEW.employee_code := 'EMP-' || LPAD(nextval('employee_code_seq')::TEXT, 3, '0');
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for auto-generating employee code
CREATE TRIGGER generate_staff_employee_code
BEFORE INSERT ON public.staff
FOR EACH ROW
EXECUTE FUNCTION public.generate_employee_code();

-- Create trigger for updating updated_at column
CREATE TRIGGER update_staff_updated_at
BEFORE UPDATE ON public.staff
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();