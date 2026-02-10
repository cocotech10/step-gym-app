
-- Create schedule_events table for events like "MEETING/SHARING SESSION"
CREATE TABLE public.schedule_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  day_of_week INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  class_categories TEXT[] NOT NULL DEFAULT '{}',
  color TEXT NOT NULL DEFAULT '#F59E0B',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.schedule_events ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Allow all access to schedule_events"
ON public.schedule_events FOR ALL
USING (true)
WITH CHECK (true);

CREATE POLICY "Admins can manage schedule events"
ON public.schedule_events FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Staff can view schedule events"
ON public.schedule_events FOR SELECT
USING (is_staff_user());
