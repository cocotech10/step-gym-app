CREATE TABLE public.room_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL,
  day_of_week INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  class_category TEXT NOT NULL,
  schedule_month INTEGER NOT NULL,
  schedule_year INTEGER NOT NULL,
  week_number INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, day_of_week, start_time, end_time, class_category, schedule_month, schedule_year, week_number)
);

CREATE INDEX idx_room_schedules_period ON public.room_schedules (schedule_year, schedule_month, week_number);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_schedules TO authenticated;
GRANT ALL ON public.room_schedules TO service_role;

ALTER TABLE public.room_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view room_schedules"
ON public.room_schedules FOR SELECT
TO authenticated
USING (is_staff_user());

CREATE POLICY "Staff can manage room_schedules"
ON public.room_schedules FOR ALL
TO authenticated
USING (is_staff_user())
WITH CHECK (is_staff_user());