
-- Add new columns to staff_schedules
ALTER TABLE public.staff_schedules ADD COLUMN event_name TEXT;
ALTER TABLE public.staff_schedules ADD COLUMN event_color TEXT DEFAULT '#F59E0B';
ALTER TABLE public.staff_schedules ADD COLUMN sort_order INTEGER DEFAULT 0;
ALTER TABLE public.staff_schedules ADD COLUMN is_time_slot_marker BOOLEAN DEFAULT false;

-- Make staff_id nullable: drop FK, drop NOT NULL, re-add FK
ALTER TABLE public.staff_schedules DROP CONSTRAINT IF EXISTS staff_schedules_staff_id_fkey;
ALTER TABLE public.staff_schedules ALTER COLUMN staff_id DROP NOT NULL;
ALTER TABLE public.staff_schedules ADD CONSTRAINT staff_schedules_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE CASCADE;

-- Make class_category nullable (time slot markers and events don't need it)
ALTER TABLE public.staff_schedules ALTER COLUMN class_category DROP NOT NULL;

-- Make day_of_week nullable (time slot markers don't need it)
ALTER TABLE public.staff_schedules ALTER COLUMN day_of_week DROP NOT NULL;

-- Drop the old tables
DROP TABLE IF EXISTS public.schedule_events;
DROP TABLE IF EXISTS public.schedule_time_slots;
