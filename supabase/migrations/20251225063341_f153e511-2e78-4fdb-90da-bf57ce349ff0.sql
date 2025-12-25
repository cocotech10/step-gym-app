-- Create a table for room lessons (schedule)
CREATE TABLE public.room_lessons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  lesson_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.room_lessons ENABLE ROW LEVEL SECURITY;

-- Create policy for access
CREATE POLICY "Allow all access to room_lessons" 
ON public.room_lessons 
FOR ALL 
USING (true)
WITH CHECK (true);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_room_lessons_updated_at
BEFORE UPDATE ON public.room_lessons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();