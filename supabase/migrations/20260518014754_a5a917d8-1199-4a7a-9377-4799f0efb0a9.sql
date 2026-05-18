-- 1. Normalize time format (strip seconds → HH:MM)
UPDATE public.staff_schedules
SET start_time = substring(start_time from 1 for 5)
WHERE length(start_time) > 5;

UPDATE public.staff_schedules
SET end_time = substring(end_time from 1 for 5)
WHERE length(end_time) > 5;

-- 2. Deduplicate staff assignments (keep oldest row per unique combo)
DELETE FROM public.staff_schedules s
USING public.staff_schedules s2
WHERE s.staff_id IS NOT NULL
  AND s.event_name IS NULL
  AND s.is_time_slot_marker = false
  AND s2.staff_id IS NOT NULL
  AND s2.event_name IS NULL
  AND s2.is_time_slot_marker = false
  AND s.id > s2.id
  AND s.staff_id = s2.staff_id
  AND s.day_of_week = s2.day_of_week
  AND s.start_time = s2.start_time
  AND s.end_time = s2.end_time
  AND s.class_category IS NOT DISTINCT FROM s2.class_category
  AND s.week_number = s2.week_number
  AND s.schedule_month = s2.schedule_month
  AND s.schedule_year = s2.schedule_year;

-- 3. Deduplicate events (keep oldest per unique combo)
DELETE FROM public.staff_schedules s
USING public.staff_schedules s2
WHERE s.event_name IS NOT NULL
  AND s.is_time_slot_marker = false
  AND s2.event_name IS NOT NULL
  AND s2.is_time_slot_marker = false
  AND s.id > s2.id
  AND s.event_name = s2.event_name
  AND s.day_of_week = s2.day_of_week
  AND s.start_time = s2.start_time
  AND s.end_time = s2.end_time
  AND s.class_category IS NOT DISTINCT FROM s2.class_category
  AND s.week_number = s2.week_number
  AND s.schedule_month = s2.schedule_month
  AND s.schedule_year = s2.schedule_year;

-- 4. Delete orphan rows (staff assignments / events with no matching time slot marker in same month+year)
DELETE FROM public.staff_schedules s
WHERE s.is_time_slot_marker = false
  AND NOT EXISTS (
    SELECT 1 FROM public.staff_schedules m
    WHERE m.is_time_slot_marker = true
      AND m.start_time = s.start_time
      AND m.end_time = s.end_time
      AND m.schedule_month = s.schedule_month
      AND m.schedule_year = s.schedule_year
  );

-- 5. Unique index for staff assignments
CREATE UNIQUE INDEX IF NOT EXISTS staff_schedules_staff_unique_idx
ON public.staff_schedules (
  staff_id, day_of_week, start_time, end_time, class_category,
  week_number, schedule_month, schedule_year
)
WHERE staff_id IS NOT NULL AND event_name IS NULL AND is_time_slot_marker = false;

-- 6. Unique index for events
CREATE UNIQUE INDEX IF NOT EXISTS staff_schedules_event_unique_idx
ON public.staff_schedules (
  event_name, day_of_week, start_time, end_time, class_category,
  week_number, schedule_month, schedule_year
)
WHERE event_name IS NOT NULL AND is_time_slot_marker = false;

-- 7. Support index for orphan / cascade-delete checks
CREATE INDEX IF NOT EXISTS staff_schedules_slot_lookup_idx
ON public.staff_schedules (schedule_month, schedule_year, start_time, end_time, is_time_slot_marker);