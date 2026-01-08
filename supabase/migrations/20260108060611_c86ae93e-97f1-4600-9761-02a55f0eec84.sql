-- Fix: remove legacy 1-5 constraint so 0 (unrated) is allowed
ALTER TABLE public.student_progress_object_control
  DROP CONSTRAINT IF EXISTS student_progress_object_cont_visual_motor_coordination_ra_check;

-- Cleanup: remove duplicate 0-5 constraint added previously (keep the existing 0-5 constraint)
ALTER TABLE public.student_progress_object_control
  DROP CONSTRAINT IF EXISTS student_progress_object_control_visual_motor_check;