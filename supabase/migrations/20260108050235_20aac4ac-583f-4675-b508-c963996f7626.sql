-- Drop existing check constraints that require 1-5 and recreate them to allow 0-5
-- This allows unrated sub-aspects to be stored as 0

-- Body Management
ALTER TABLE student_progress_body_management 
  DROP CONSTRAINT IF EXISTS student_progress_body_management_balance_static_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_body_management_balance_dynamic_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_body_management_rolling_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_body_management_hanging_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_body_management_posture_rating_check;

ALTER TABLE student_progress_body_management 
  ADD CONSTRAINT student_progress_body_management_balance_static_rating_check CHECK (balance_static_rating >= 0 AND balance_static_rating <= 5),
  ADD CONSTRAINT student_progress_body_management_balance_dynamic_rating_check CHECK (balance_dynamic_rating >= 0 AND balance_dynamic_rating <= 5),
  ADD CONSTRAINT student_progress_body_management_rolling_rating_check CHECK (rolling_rating >= 0 AND rolling_rating <= 5),
  ADD CONSTRAINT student_progress_body_management_hanging_rating_check CHECK (hanging_rating >= 0 AND hanging_rating <= 5),
  ADD CONSTRAINT student_progress_body_management_posture_rating_check CHECK (posture_rating >= 0 AND posture_rating <= 5);

-- Locomotor Skills
ALTER TABLE student_progress_locomotor_skills 
  DROP CONSTRAINT IF EXISTS student_progress_locomotor_skills_running_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_locomotor_skills_jumping_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_locomotor_skills_hopping_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_locomotor_skills_skipping_rating_check;

ALTER TABLE student_progress_locomotor_skills 
  ADD CONSTRAINT student_progress_locomotor_skills_running_rating_check CHECK (running_rating >= 0 AND running_rating <= 5),
  ADD CONSTRAINT student_progress_locomotor_skills_jumping_rating_check CHECK (jumping_rating >= 0 AND jumping_rating <= 5),
  ADD CONSTRAINT student_progress_locomotor_skills_hopping_rating_check CHECK (hopping_rating >= 0 AND hopping_rating <= 5),
  ADD CONSTRAINT student_progress_locomotor_skills_skipping_rating_check CHECK (skipping_rating >= 0 AND skipping_rating <= 5);

-- Object Control
ALTER TABLE student_progress_object_control 
  DROP CONSTRAINT IF EXISTS student_progress_object_control_throwing_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_object_control_catching_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_object_control_kicking_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_object_control_visual_motor_coordination_ra_check;

ALTER TABLE student_progress_object_control 
  ADD CONSTRAINT student_progress_object_control_throwing_rating_check CHECK (throwing_rating >= 0 AND throwing_rating <= 5),
  ADD CONSTRAINT student_progress_object_control_catching_rating_check CHECK (catching_rating >= 0 AND catching_rating <= 5),
  ADD CONSTRAINT student_progress_object_control_kicking_rating_check CHECK (kicking_rating >= 0 AND kicking_rating <= 5),
  ADD CONSTRAINT student_progress_object_control_visual_motor_coordination_ra_check CHECK (visual_motor_coordination_rating >= 0 AND visual_motor_coordination_rating <= 5);

-- Social Emotional
ALTER TABLE student_progress_social_emotional 
  DROP CONSTRAINT IF EXISTS student_progress_social_emotional_self_awareness_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_social_emotional_self_management_regulation_check,
  DROP CONSTRAINT IF EXISTS student_progress_social_emotional_social_awareness_rating_check,
  DROP CONSTRAINT IF EXISTS student_progress_social_emotional_relationship_skills_rating_check;

ALTER TABLE student_progress_social_emotional 
  ADD CONSTRAINT student_progress_social_emotional_self_awareness_rating_check CHECK (self_awareness_rating >= 0 AND self_awareness_rating <= 5),
  ADD CONSTRAINT student_progress_social_emotional_self_management_regulation_check CHECK (self_management_regulation_rating >= 0 AND self_management_regulation_rating <= 5),
  ADD CONSTRAINT student_progress_social_emotional_social_awareness_rating_check CHECK (social_awareness_rating >= 0 AND social_awareness_rating <= 5),
  ADD CONSTRAINT student_progress_social_emotional_relationship_skills_rating_check CHECK (relationship_skills_rating >= 0 AND relationship_skills_rating <= 5);