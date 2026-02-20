
-- Convert class_category from text to text[] (array)
-- First, update existing data: wrap single values in an array
ALTER TABLE public.staff 
  ALTER COLUMN class_category TYPE text[] 
  USING CASE 
    WHEN class_category IS NOT NULL THEN ARRAY[class_category]
    ELSE NULL
  END;
