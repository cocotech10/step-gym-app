-- Add lesson_id column to room_lessons to reference existing lessons
ALTER TABLE public.room_lessons 
ADD COLUMN lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE;

-- Make title optional since we can get it from the lesson
ALTER TABLE public.room_lessons 
ALTER COLUMN title DROP NOT NULL;