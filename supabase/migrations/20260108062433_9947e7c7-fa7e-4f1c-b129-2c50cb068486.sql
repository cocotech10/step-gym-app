-- First, clean up any existing orphan records
DELETE FROM objective_sub_aspects 
WHERE objective_id NOT IN (SELECT id FROM objectives);

-- Add foreign key constraint with cascade delete
ALTER TABLE objective_sub_aspects
ADD CONSTRAINT fk_objective_sub_aspects_objective
FOREIGN KEY (objective_id) 
REFERENCES objectives(id) 
ON DELETE CASCADE;