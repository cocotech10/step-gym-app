
-- Generic table for storing progress ratings dynamically
CREATE TABLE public.student_progress_ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  sub_aspect_key TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id, category_key, sub_aspect_key)
);

-- Generic table for storing notes per category per progress period
CREATE TABLE public.student_progress_category_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id, category_key)
);

-- Enable RLS
ALTER TABLE public.student_progress_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_category_notes ENABLE ROW LEVEL SECURITY;

-- RLS policies for ratings
CREATE POLICY "Allow all access to student_progress_ratings"
  ON public.student_progress_ratings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Staff can manage student progress ratings"
  ON public.student_progress_ratings FOR ALL
  USING (is_staff_user()) WITH CHECK (is_staff_user());
CREATE POLICY "Staff can view student progress ratings"
  ON public.student_progress_ratings FOR SELECT
  USING (is_staff_user());

-- RLS policies for category notes
CREATE POLICY "Allow all access to student_progress_category_notes"
  ON public.student_progress_category_notes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Staff can manage student progress category notes"
  ON public.student_progress_category_notes FOR ALL
  USING (is_staff_user()) WITH CHECK (is_staff_user());
CREATE POLICY "Staff can view student progress category notes"
  ON public.student_progress_category_notes FOR SELECT
  USING (is_staff_user());

-- Indexes
CREATE INDEX idx_progress_ratings_period ON public.student_progress_ratings(progress_period_id);
CREATE INDEX idx_progress_ratings_category ON public.student_progress_ratings(category_key);
CREATE INDEX idx_progress_category_notes_period ON public.student_progress_category_notes(progress_period_id);

-- Triggers for updated_at
CREATE TRIGGER update_student_progress_ratings_updated_at
  BEFORE UPDATE ON public.student_progress_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_progress_category_notes_updated_at
  BEFORE UPDATE ON public.student_progress_category_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Migrate existing data from the 4 hardcoded tables to the generic tables

-- Body Management
INSERT INTO public.student_progress_ratings (progress_period_id, category_key, sub_aspect_key, rating, created_at, updated_at)
SELECT progress_period_id, 'body_management', 'balance_static', balance_static_rating, created_at, updated_at FROM public.student_progress_body_management WHERE balance_static_rating > 0
UNION ALL
SELECT progress_period_id, 'body_management', 'balance_dynamic', balance_dynamic_rating, created_at, updated_at FROM public.student_progress_body_management WHERE balance_dynamic_rating > 0
UNION ALL
SELECT progress_period_id, 'body_management', 'rolling', rolling_rating, created_at, updated_at FROM public.student_progress_body_management WHERE rolling_rating > 0
UNION ALL
SELECT progress_period_id, 'body_management', 'hanging', hanging_rating, created_at, updated_at FROM public.student_progress_body_management WHERE hanging_rating > 0
UNION ALL
SELECT progress_period_id, 'body_management', 'posture', posture_rating, created_at, updated_at FROM public.student_progress_body_management WHERE posture_rating > 0;

INSERT INTO public.student_progress_category_notes (progress_period_id, category_key, notes, created_at, updated_at)
SELECT progress_period_id, 'body_management', notes, created_at, updated_at FROM public.student_progress_body_management WHERE notes IS NOT NULL AND notes != '';

-- Locomotor Skills
INSERT INTO public.student_progress_ratings (progress_period_id, category_key, sub_aspect_key, rating, created_at, updated_at)
SELECT progress_period_id, 'locomotor_skills', 'running', running_rating, created_at, updated_at FROM public.student_progress_locomotor_skills WHERE running_rating > 0
UNION ALL
SELECT progress_period_id, 'locomotor_skills', 'jumping', jumping_rating, created_at, updated_at FROM public.student_progress_locomotor_skills WHERE jumping_rating > 0
UNION ALL
SELECT progress_period_id, 'locomotor_skills', 'hopping', hopping_rating, created_at, updated_at FROM public.student_progress_locomotor_skills WHERE hopping_rating > 0
UNION ALL
SELECT progress_period_id, 'locomotor_skills', 'skipping', skipping_rating, created_at, updated_at FROM public.student_progress_locomotor_skills WHERE skipping_rating > 0;

INSERT INTO public.student_progress_category_notes (progress_period_id, category_key, notes, created_at, updated_at)
SELECT progress_period_id, 'locomotor_skills', notes, created_at, updated_at FROM public.student_progress_locomotor_skills WHERE notes IS NOT NULL AND notes != '';

-- Object Control
INSERT INTO public.student_progress_ratings (progress_period_id, category_key, sub_aspect_key, rating, created_at, updated_at)
SELECT progress_period_id, 'object_control', 'throwing', throwing_rating, created_at, updated_at FROM public.student_progress_object_control WHERE throwing_rating > 0
UNION ALL
SELECT progress_period_id, 'object_control', 'catching', catching_rating, created_at, updated_at FROM public.student_progress_object_control WHERE catching_rating > 0
UNION ALL
SELECT progress_period_id, 'object_control', 'kicking', kicking_rating, created_at, updated_at FROM public.student_progress_object_control WHERE kicking_rating > 0
UNION ALL
SELECT progress_period_id, 'object_control', 'visual_motor_coordination', visual_motor_coordination_rating, created_at, updated_at FROM public.student_progress_object_control WHERE visual_motor_coordination_rating > 0;

INSERT INTO public.student_progress_category_notes (progress_period_id, category_key, notes, created_at, updated_at)
SELECT progress_period_id, 'object_control', notes, created_at, updated_at FROM public.student_progress_object_control WHERE notes IS NOT NULL AND notes != '';

-- Social & Emotional
INSERT INTO public.student_progress_ratings (progress_period_id, category_key, sub_aspect_key, rating, created_at, updated_at)
SELECT progress_period_id, 'social_emotional', 'self_awareness', self_awareness_rating, created_at, updated_at FROM public.student_progress_social_emotional WHERE self_awareness_rating > 0
UNION ALL
SELECT progress_period_id, 'social_emotional', 'self_management_regulation', self_management_regulation_rating, created_at, updated_at FROM public.student_progress_social_emotional WHERE self_management_regulation_rating > 0
UNION ALL
SELECT progress_period_id, 'social_emotional', 'social_awareness', social_awareness_rating, created_at, updated_at FROM public.student_progress_social_emotional WHERE social_awareness_rating > 0
UNION ALL
SELECT progress_period_id, 'social_emotional', 'relationship_skills', relationship_skills_rating, created_at, updated_at FROM public.student_progress_social_emotional WHERE relationship_skills_rating > 0;

INSERT INTO public.student_progress_category_notes (progress_period_id, category_key, notes, created_at, updated_at)
SELECT progress_period_id, 'social_emotional', notes, created_at, updated_at FROM public.student_progress_social_emotional WHERE notes IS NOT NULL AND notes != '';
