-- =========================================================
-- 1. Drop all public-role "Allow all access" policies
-- =========================================================
DROP POLICY IF EXISTS "Allow all access to activities" ON public.activities;
DROP POLICY IF EXISTS "Allow all access to activity_domains" ON public.activity_domains;
DROP POLICY IF EXISTS "Allow all access to attendance_records" ON public.attendance_records;
DROP POLICY IF EXISTS "Allow all access to domains" ON public.domains;
DROP POLICY IF EXISTS "Allow all access to fms_categories" ON public.fms_categories;
DROP POLICY IF EXISTS "Allow all access to fms_sub_aspects" ON public.fms_sub_aspects;
DROP POLICY IF EXISTS "Allow all access to invoice_items" ON public.invoice_items;
DROP POLICY IF EXISTS "Allow all access to invoice_line_items" ON public.invoice_line_items;
DROP POLICY IF EXISTS "Allow all access to invoices" ON public.invoices;
DROP POLICY IF EXISTS "Allow all access to lesson_activities" ON public.lesson_activities;
DROP POLICY IF EXISTS "Allow all access to lessons" ON public.lessons;
DROP POLICY IF EXISTS "Allow all access to objective_sub_aspects" ON public.objective_sub_aspects;
DROP POLICY IF EXISTS "Allow all access to objectives" ON public.objectives;
DROP POLICY IF EXISTS "Allow all access to parent_details" ON public.parent_details;
DROP POLICY IF EXISTS "Allow all access to progress_evaluation_students" ON public.progress_evaluation_students;
DROP POLICY IF EXISTS "Allow all access to progress_evaluations" ON public.progress_evaluations;
DROP POLICY IF EXISTS "Allow all access to room_lessons" ON public.room_lessons;
DROP POLICY IF EXISTS "Allow all access to rooms" ON public.rooms;
DROP POLICY IF EXISTS "Allow all access to staff" ON public.staff;
DROP POLICY IF EXISTS "Allow all access to staff_rooms" ON public.staff_rooms;
DROP POLICY IF EXISTS "Allow all access to staff_schedules" ON public.staff_schedules;
DROP POLICY IF EXISTS "Allow all access to student_allergies" ON public.student_allergies;
DROP POLICY IF EXISTS "Allow all access to student_body_measurements" ON public.student_body_measurements;
DROP POLICY IF EXISTS "Allow all access to student_health_info" ON public.student_health_info;
DROP POLICY IF EXISTS "Allow all access to student_progress_body_management" ON public.student_progress_body_management;
DROP POLICY IF EXISTS "Allow all access to student_progress_category_notes" ON public.student_progress_category_notes;
DROP POLICY IF EXISTS "Allow all access to student_progress_locomotor_skills" ON public.student_progress_locomotor_skills;
DROP POLICY IF EXISTS "Allow all access to student_progress_object_control" ON public.student_progress_object_control;
DROP POLICY IF EXISTS "Allow all access to student_progress_periods" ON public.student_progress_periods;
DROP POLICY IF EXISTS "Allow all access to student_progress_ratings" ON public.student_progress_ratings;
DROP POLICY IF EXISTS "Allow all access to student_progress_records" ON public.student_progress_records;
DROP POLICY IF EXISTS "Allow all access to student_progress_social_emotional" ON public.student_progress_social_emotional;
DROP POLICY IF EXISTS "Allow all access to student_schedules" ON public.student_schedules;
DROP POLICY IF EXISTS "Allow all access to students" ON public.students;
DROP POLICY IF EXISTS "Allow full access to student_progress_reports" ON public.student_progress_reports;

-- =========================================================
-- 2. Add staff-scoped management policies for tables that
--    previously had ONLY admin-restricted or no auth policies.
--    This preserves dashboard functionality for ALL roles
--    (admin AND teacher) since both are recognized by is_staff_user().
-- =========================================================

-- activities (no auth policy existed)
CREATE POLICY "Staff can manage activities" ON public.activities
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- activity_domains
CREATE POLICY "Staff can manage activity_domains" ON public.activity_domains
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- domains
CREATE POLICY "Staff can manage domains" ON public.domains
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- objectives
CREATE POLICY "Staff can manage objectives" ON public.objectives
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- objective_sub_aspects
CREATE POLICY "Staff can manage objective_sub_aspects" ON public.objective_sub_aspects
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- invoice_items: previously only admins could manage. Allow all staff.
CREATE POLICY "Staff can manage invoice items" ON public.invoice_items
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- rooms: previously only admins could manage. Allow all staff.
CREATE POLICY "Staff can manage rooms" ON public.rooms
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- staff: previously only admins could manage. Allow all staff to keep dashboard working.
CREATE POLICY "Staff can manage staff" ON public.staff
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- staff_rooms: previously only admins. Allow all staff.
CREATE POLICY "Staff can manage staff_rooms" ON public.staff_rooms
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- staff_schedules: previously only admins could manage. Allow all staff.
CREATE POLICY "Staff can manage staff_schedules" ON public.staff_schedules
  FOR ALL TO authenticated USING (is_staff_user()) WITH CHECK (is_staff_user());

-- =========================================================
-- 3. Storage: tighten student-photos bucket
-- Remove public write policies. Keep public SELECT so photos
-- still load in <img> tags (used in reports/PDFs).
-- =========================================================
DROP POLICY IF EXISTS "Allow upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete student photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete student photos" ON storage.objects;

-- Ensure staff-scoped write policies exist for student-photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='Staff can upload student photos'
  ) THEN
    CREATE POLICY "Staff can upload student photos" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'student-photos' AND public.is_staff_user());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='Staff can update student photos'
  ) THEN
    CREATE POLICY "Staff can update student photos" ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'student-photos' AND public.is_staff_user())
      WITH CHECK (bucket_id = 'student-photos' AND public.is_staff_user());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='Staff can delete student photos'
  ) THEN
    CREATE POLICY "Staff can delete student photos" ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'student-photos' AND public.is_staff_user());
  END IF;
END $$;