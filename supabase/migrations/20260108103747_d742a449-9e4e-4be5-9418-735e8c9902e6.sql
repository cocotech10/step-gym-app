-- Add columns to store linked lesson information
ALTER TABLE public.progress_evaluations 
ADD COLUMN room_lesson_id uuid REFERENCES public.room_lessons(id) ON DELETE SET NULL;

-- Add index for the foreign key
CREATE INDEX idx_progress_evaluations_room_lesson_id ON public.progress_evaluations(room_lesson_id);