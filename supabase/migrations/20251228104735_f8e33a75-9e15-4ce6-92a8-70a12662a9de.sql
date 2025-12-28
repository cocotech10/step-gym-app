-- Drop the existing tables
DROP TABLE IF EXISTS public.student_progress_physical_development;
DROP TABLE IF EXISTS public.student_progress_cognitive_development;
DROP TABLE IF EXISTS public.student_progress_social_emotional;
DROP TABLE IF EXISTS public.student_progress_language_development;

-- Create table for Body Management
CREATE TABLE public.student_progress_body_management (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  balance_static_rating INTEGER NOT NULL DEFAULT 1 CHECK (balance_static_rating >= 1 AND balance_static_rating <= 5),
  balance_dynamic_rating INTEGER NOT NULL DEFAULT 1 CHECK (balance_dynamic_rating >= 1 AND balance_dynamic_rating <= 5),
  rolling_rating INTEGER NOT NULL DEFAULT 1 CHECK (rolling_rating >= 1 AND rolling_rating <= 5),
  hanging_rating INTEGER NOT NULL DEFAULT 1 CHECK (hanging_rating >= 1 AND hanging_rating <= 5),
  posture_rating INTEGER NOT NULL DEFAULT 1 CHECK (posture_rating >= 1 AND posture_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Locomotor Skills
CREATE TABLE public.student_progress_locomotor_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  running_rating INTEGER NOT NULL DEFAULT 1 CHECK (running_rating >= 1 AND running_rating <= 5),
  jumping_rating INTEGER NOT NULL DEFAULT 1 CHECK (jumping_rating >= 1 AND jumping_rating <= 5),
  hopping_rating INTEGER NOT NULL DEFAULT 1 CHECK (hopping_rating >= 1 AND hopping_rating <= 5),
  skipping_rating INTEGER NOT NULL DEFAULT 1 CHECK (skipping_rating >= 1 AND skipping_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Object Control
CREATE TABLE public.student_progress_object_control (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  throwing_rating INTEGER NOT NULL DEFAULT 1 CHECK (throwing_rating >= 1 AND throwing_rating <= 5),
  catching_rating INTEGER NOT NULL DEFAULT 1 CHECK (catching_rating >= 1 AND catching_rating <= 5),
  kicking_rating INTEGER NOT NULL DEFAULT 1 CHECK (kicking_rating >= 1 AND kicking_rating <= 5),
  visual_motor_coordination_rating INTEGER NOT NULL DEFAULT 1 CHECK (visual_motor_coordination_rating >= 1 AND visual_motor_coordination_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Social & Emotional
CREATE TABLE public.student_progress_social_emotional (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  self_awareness_rating INTEGER NOT NULL DEFAULT 1 CHECK (self_awareness_rating >= 1 AND self_awareness_rating <= 5),
  self_management_regulation_rating INTEGER NOT NULL DEFAULT 1 CHECK (self_management_regulation_rating >= 1 AND self_management_regulation_rating <= 5),
  social_awareness_rating INTEGER NOT NULL DEFAULT 1 CHECK (social_awareness_rating >= 1 AND social_awareness_rating <= 5),
  relationship_skills_rating INTEGER NOT NULL DEFAULT 1 CHECK (relationship_skills_rating >= 1 AND relationship_skills_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Enable RLS on all tables
ALTER TABLE public.student_progress_body_management ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_locomotor_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_object_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_social_emotional ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow all access to student_progress_body_management" ON public.student_progress_body_management FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_locomotor_skills" ON public.student_progress_locomotor_skills FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_object_control" ON public.student_progress_object_control FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_social_emotional" ON public.student_progress_social_emotional FOR ALL USING (true) WITH CHECK (true);

-- Create indexes
CREATE INDEX idx_body_management_period ON public.student_progress_body_management(progress_period_id);
CREATE INDEX idx_locomotor_skills_period ON public.student_progress_locomotor_skills(progress_period_id);
CREATE INDEX idx_object_control_period ON public.student_progress_object_control(progress_period_id);
CREATE INDEX idx_social_emotional_period ON public.student_progress_social_emotional(progress_period_id);

-- Create triggers for updated_at
CREATE TRIGGER update_body_management_updated_at BEFORE UPDATE ON public.student_progress_body_management FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_locomotor_skills_updated_at BEFORE UPDATE ON public.student_progress_locomotor_skills FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_object_control_updated_at BEFORE UPDATE ON public.student_progress_object_control FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_social_emotional_updated_at BEFORE UPDATE ON public.student_progress_social_emotional FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();