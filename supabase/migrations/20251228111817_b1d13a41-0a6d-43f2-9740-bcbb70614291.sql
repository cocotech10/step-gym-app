-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'teacher', 'parent');

-- Create user_roles table
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles (prevents recursive RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to check if user is authenticated admin or teacher
CREATE OR REPLACE FUNCTION public.is_staff_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('admin', 'teacher')
  )
$$;

-- RLS policies for user_roles table
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Make student-photos bucket private
UPDATE storage.buckets SET public = false WHERE id = 'student-photos';

-- Drop existing public policies on student-photos
DROP POLICY IF EXISTS "Student photos are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete student photos" ON storage.objects;

-- Create secure storage policies for student-photos
CREATE POLICY "Staff can view student photos"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'student-photos' AND public.is_staff_user());

CREATE POLICY "Staff can upload student photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'student-photos' AND public.is_staff_user());

CREATE POLICY "Staff can update student photos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'student-photos' AND public.is_staff_user());

CREATE POLICY "Staff can delete student photos"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'student-photos' AND public.is_staff_user());

-- Add RLS policies for main tables (students, staff, etc.)
-- Students table
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view all students"
ON public.students
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage students"
ON public.students
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Staff table
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view all staff"
ON public.staff
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Admins can manage staff"
ON public.staff
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Rooms table
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view rooms"
ON public.rooms
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Admins can manage rooms"
ON public.rooms
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Attendance records table
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view attendance"
ON public.attendance_records
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage attendance"
ON public.attendance_records
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Invoices table
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view invoices"
ON public.invoices
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage invoices"
ON public.invoices
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Invoice items table
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view invoice items"
ON public.invoice_items
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Admins can manage invoice items"
ON public.invoice_items
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Invoice line items table
ALTER TABLE public.invoice_line_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view invoice line items"
ON public.invoice_line_items
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage invoice line items"
ON public.invoice_line_items
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Lessons table
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view lessons"
ON public.lessons
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage lessons"
ON public.lessons
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Lesson activities table
ALTER TABLE public.lesson_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view lesson activities"
ON public.lesson_activities
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage lesson activities"
ON public.lesson_activities
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Room lessons table
ALTER TABLE public.room_lessons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view room lessons"
ON public.room_lessons
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage room lessons"
ON public.room_lessons
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Staff rooms table
ALTER TABLE public.staff_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view staff rooms"
ON public.staff_rooms
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Admins can manage staff rooms"
ON public.staff_rooms
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Parent details table
ALTER TABLE public.parent_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view parent details"
ON public.parent_details
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage parent details"
ON public.parent_details
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student allergies table
ALTER TABLE public.student_allergies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student allergies"
ON public.student_allergies
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student allergies"
ON public.student_allergies
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student body measurements table
ALTER TABLE public.student_body_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student body measurements"
ON public.student_body_measurements
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student body measurements"
ON public.student_body_measurements
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student health info table
ALTER TABLE public.student_health_info ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student health info"
ON public.student_health_info
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student health info"
ON public.student_health_info
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student schedules table
ALTER TABLE public.student_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student schedules"
ON public.student_schedules
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student schedules"
ON public.student_schedules
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress periods table
ALTER TABLE public.student_progress_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress periods"
ON public.student_progress_periods
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress periods"
ON public.student_progress_periods
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress records table
ALTER TABLE public.student_progress_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress records"
ON public.student_progress_records
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress records"
ON public.student_progress_records
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress reports table
ALTER TABLE public.student_progress_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress reports"
ON public.student_progress_reports
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress reports"
ON public.student_progress_reports
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress body management table
ALTER TABLE public.student_progress_body_management ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress body management"
ON public.student_progress_body_management
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress body management"
ON public.student_progress_body_management
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress locomotor skills table
ALTER TABLE public.student_progress_locomotor_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress locomotor skills"
ON public.student_progress_locomotor_skills
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress locomotor skills"
ON public.student_progress_locomotor_skills
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress object control table
ALTER TABLE public.student_progress_object_control ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress object control"
ON public.student_progress_object_control
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress object control"
ON public.student_progress_object_control
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

-- Student progress social emotional table
ALTER TABLE public.student_progress_social_emotional ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view student progress social emotional"
ON public.student_progress_social_emotional
FOR SELECT
TO authenticated
USING (public.is_staff_user());

CREATE POLICY "Staff can manage student progress social emotional"
ON public.student_progress_social_emotional
FOR ALL
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());