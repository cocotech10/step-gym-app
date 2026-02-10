
-- Add month and year columns to staff_schedules for month-specific schedules
ALTER TABLE public.staff_schedules ADD COLUMN schedule_month INTEGER DEFAULT EXTRACT(MONTH FROM now());
ALTER TABLE public.staff_schedules ADD COLUMN schedule_year INTEGER DEFAULT EXTRACT(YEAR FROM now());

-- Add index for efficient month/year filtering
CREATE INDEX idx_staff_schedules_month_year ON public.staff_schedules (schedule_year, schedule_month);
