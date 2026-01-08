-- Fix: remove legacy 1-5 constraints so 0 (unrated) is allowed
ALTER TABLE public.student_progress_social_emotional
  DROP CONSTRAINT IF EXISTS student_progress_social_emot_self_management_regulation_r_check;

ALTER TABLE public.student_progress_social_emotional
  DROP CONSTRAINT IF EXISTS student_progress_social_emotio_relationship_skills_rating_check;