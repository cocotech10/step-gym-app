-- Drop and recreate the check constraint for visual_motor_coordination_rating
ALTER TABLE student_progress_object_control DROP CONSTRAINT IF EXISTS student_progress_object_cont_visual_motor_coord_ination_ra_check;
ALTER TABLE student_progress_object_control DROP CONSTRAINT IF EXISTS student_progress_object_control_visual_motor_coordination_check;
ALTER TABLE student_progress_object_control DROP CONSTRAINT IF EXISTS visual_motor_coordination_rating_check;

-- Add the constraint with the correct range (0-5 to allow unrated)
ALTER TABLE student_progress_object_control ADD CONSTRAINT student_progress_object_control_visual_motor_check CHECK (visual_motor_coordination_rating >= 0 AND visual_motor_coordination_rating <= 5);