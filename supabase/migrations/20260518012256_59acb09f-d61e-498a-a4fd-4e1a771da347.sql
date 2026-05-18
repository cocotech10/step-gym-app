-- Add week_number to staff_schedules to support per-week schedules within a month
ALTER TABLE public.staff_schedules
ADD COLUMN IF NOT EXISTS week_number integer NOT NULL DEFAULT 1;

-- Backfill: duplicate existing rows across weeks 2..5 so existing monthly schedules
-- appear in every week tab (preserving current behavior). Existing rows already default to week 1.
INSERT INTO public.staff_schedules (
  staff_id, day_of_week, start_time, end_time, class_category, notes,
  event_name, event_color, sort_order, is_time_slot_marker,
  schedule_month, schedule_year, week_number
)
SELECT
  staff_id, day_of_week, start_time, end_time, class_category, notes,
  event_name, event_color, sort_order, is_time_slot_marker,
  schedule_month, schedule_year, w.week_number
FROM public.staff_schedules s
CROSS JOIN (VALUES (2),(3),(4),(5)) AS w(week_number)
WHERE s.week_number = 1;

CREATE INDEX IF NOT EXISTS idx_staff_schedules_month_year_week
ON public.staff_schedules (schedule_year, schedule_month, week_number);