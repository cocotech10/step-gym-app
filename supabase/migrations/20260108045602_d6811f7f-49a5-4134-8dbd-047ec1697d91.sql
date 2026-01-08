-- Change default values from 1 to 0 for all rating columns in progress tables
-- This allows unrated sub-aspects to remain at 0 instead of defaulting to 1

-- Body Management
ALTER TABLE student_progress_body_management 
  ALTER COLUMN balance_static_rating SET DEFAULT 0,
  ALTER COLUMN balance_dynamic_rating SET DEFAULT 0,
  ALTER COLUMN rolling_rating SET DEFAULT 0,
  ALTER COLUMN hanging_rating SET DEFAULT 0,
  ALTER COLUMN posture_rating SET DEFAULT 0;

-- Locomotor Skills
ALTER TABLE student_progress_locomotor_skills 
  ALTER COLUMN running_rating SET DEFAULT 0,
  ALTER COLUMN jumping_rating SET DEFAULT 0,
  ALTER COLUMN hopping_rating SET DEFAULT 0,
  ALTER COLUMN skipping_rating SET DEFAULT 0;

-- Object Control
ALTER TABLE student_progress_object_control 
  ALTER COLUMN throwing_rating SET DEFAULT 0,
  ALTER COLUMN catching_rating SET DEFAULT 0,
  ALTER COLUMN kicking_rating SET DEFAULT 0,
  ALTER COLUMN visual_motor_coordination_rating SET DEFAULT 0;

-- Social Emotional
ALTER TABLE student_progress_social_emotional 
  ALTER COLUMN self_awareness_rating SET DEFAULT 0,
  ALTER COLUMN self_management_regulation_rating SET DEFAULT 0,
  ALTER COLUMN social_awareness_rating SET DEFAULT 0,
  ALTER COLUMN relationship_skills_rating SET DEFAULT 0;