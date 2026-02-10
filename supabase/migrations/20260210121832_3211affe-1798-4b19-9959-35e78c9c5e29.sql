
-- Create schedule_events table for day-wide or time-specific events
CREATE TABLE public.schedule_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  day_of_week integer NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  class_category text, -- nullable = day-wide event
  staff_ids uuid[] NOT NULL DEFAULT '{}',
  color text NOT NULL DEFAULT '#FCD34D',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.schedule_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to schedule_events" ON public.schedule_events FOR ALL USING (true) WITH CHECK (true);
