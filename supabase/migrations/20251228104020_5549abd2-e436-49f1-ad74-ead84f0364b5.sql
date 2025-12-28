-- Drop the existing evaluations table
DROP TABLE IF EXISTS public.student_progress_evaluations;

-- Create table for Physical Development
CREATE TABLE public.student_progress_physical_development (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  gross_motor_rating INTEGER NOT NULL DEFAULT 1 CHECK (gross_motor_rating >= 1 AND gross_motor_rating <= 5),
  fine_motor_rating INTEGER NOT NULL DEFAULT 1 CHECK (fine_motor_rating >= 1 AND fine_motor_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Cognitive Development
CREATE TABLE public.student_progress_cognitive_development (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  problem_solving_rating INTEGER NOT NULL DEFAULT 1 CHECK (problem_solving_rating >= 1 AND problem_solving_rating <= 5),
  memory_rating INTEGER NOT NULL DEFAULT 1 CHECK (memory_rating >= 1 AND memory_rating <= 5),
  attention_span_rating INTEGER NOT NULL DEFAULT 1 CHECK (attention_span_rating >= 1 AND attention_span_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Social Emotional Development
CREATE TABLE public.student_progress_social_emotional (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  self_regulation_rating INTEGER NOT NULL DEFAULT 1 CHECK (self_regulation_rating >= 1 AND self_regulation_rating <= 5),
  social_interaction_rating INTEGER NOT NULL DEFAULT 1 CHECK (social_interaction_rating >= 1 AND social_interaction_rating <= 5),
  emotional_expression_rating INTEGER NOT NULL DEFAULT 1 CHECK (emotional_expression_rating >= 1 AND emotional_expression_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Create table for Language Development
CREATE TABLE public.student_progress_language_development (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  progress_period_id UUID NOT NULL REFERENCES public.student_progress_periods(id) ON DELETE CASCADE,
  receptive_language_rating INTEGER NOT NULL DEFAULT 1 CHECK (receptive_language_rating >= 1 AND receptive_language_rating <= 5),
  expressive_language_rating INTEGER NOT NULL DEFAULT 1 CHECK (expressive_language_rating >= 1 AND expressive_language_rating <= 5),
  communication_skills_rating INTEGER NOT NULL DEFAULT 1 CHECK (communication_skills_rating >= 1 AND communication_skills_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(progress_period_id)
);

-- Enable RLS on all tables
ALTER TABLE public.student_progress_physical_development ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_cognitive_development ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_social_emotional ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_language_development ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow all access to student_progress_physical_development" ON public.student_progress_physical_development FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_cognitive_development" ON public.student_progress_cognitive_development FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_social_emotional" ON public.student_progress_social_emotional FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to student_progress_language_development" ON public.student_progress_language_development FOR ALL USING (true) WITH CHECK (true);

-- Create indexes for faster queries
CREATE INDEX idx_physical_dev_period ON public.student_progress_physical_development(progress_period_id);
CREATE INDEX idx_cognitive_dev_period ON public.student_progress_cognitive_development(progress_period_id);
CREATE INDEX idx_social_emotional_period ON public.student_progress_social_emotional(progress_period_id);
CREATE INDEX idx_language_dev_period ON public.student_progress_language_development(progress_period_id);

-- Create triggers for updated_at
CREATE TRIGGER update_physical_dev_updated_at BEFORE UPDATE ON public.student_progress_physical_development FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_cognitive_dev_updated_at BEFORE UPDATE ON public.student_progress_cognitive_development FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_social_emotional_updated_at BEFORE UPDATE ON public.student_progress_social_emotional FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_language_dev_updated_at BEFORE UPDATE ON public.student_progress_language_development FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();