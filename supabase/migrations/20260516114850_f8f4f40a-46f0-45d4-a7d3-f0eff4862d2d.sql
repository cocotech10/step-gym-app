ALTER TABLE public.progress_evaluations
ADD COLUMN IF NOT EXISTS staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_progress_evaluations_staff_id ON public.progress_evaluations(staff_id);