-- Drop period date columns from progress_evaluations table
ALTER TABLE public.progress_evaluations DROP COLUMN period_start_date;
ALTER TABLE public.progress_evaluations DROP COLUMN period_end_date;