
-- Create staff_schedules table
CREATE TABLE public.staff_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  class_category TEXT NOT NULL CHECK (class_category IN ('BABY', 'TODDLER', 'KIDS', 'PRETEEN')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.staff_schedules ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Allow all access to staff_schedules"
ON public.staff_schedules FOR ALL
USING (true) WITH CHECK (true);

CREATE POLICY "Staff can view staff schedules"
ON public.staff_schedules FOR SELECT
USING (is_staff_user());

CREATE POLICY "Admins can manage staff schedules"
ON public.staff_schedules FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create schedule_time_slots table for managing available time slots
CREATE TABLE public.schedule_time_slots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.schedule_time_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to schedule_time_slots"
ON public.schedule_time_slots FOR ALL
USING (true) WITH CHECK (true);
