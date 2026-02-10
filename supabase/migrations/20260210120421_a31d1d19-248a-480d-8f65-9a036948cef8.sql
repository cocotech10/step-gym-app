ALTER TABLE public.schedule_time_slots
ADD COLUMN custom_categories text[] NOT NULL DEFAULT '{}';