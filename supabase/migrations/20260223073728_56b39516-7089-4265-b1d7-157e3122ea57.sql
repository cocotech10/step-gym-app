
-- Create FMS categories table
CREATE TABLE public.fms_categories (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.fms_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to fms_categories" ON public.fms_categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Staff can view fms_categories" ON public.fms_categories FOR SELECT USING (is_staff_user());
CREATE POLICY "Staff can manage fms_categories" ON public.fms_categories FOR ALL USING (is_staff_user()) WITH CHECK (is_staff_user());

-- Create FMS sub-aspects table
CREATE TABLE public.fms_sub_aspects (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.fms_categories(id) ON DELETE CASCADE,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.fms_sub_aspects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to fms_sub_aspects" ON public.fms_sub_aspects FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Staff can view fms_sub_aspects" ON public.fms_sub_aspects FOR SELECT USING (is_staff_user());
CREATE POLICY "Staff can manage fms_sub_aspects" ON public.fms_sub_aspects FOR ALL USING (is_staff_user()) WITH CHECK (is_staff_user());

-- Seed with existing hardcoded data
INSERT INTO public.fms_categories (key, label, sort_order) VALUES
  ('body_management', 'Body Management', 0),
  ('locomotor_skills', 'Locomotor Skills', 1),
  ('object_control', 'Object Control', 2),
  ('social_emotional', 'Social & Emotional', 3);

INSERT INTO public.fms_sub_aspects (key, label, category_id, sort_order) VALUES
  ('balance_static', 'Balance Static', (SELECT id FROM public.fms_categories WHERE key = 'body_management'), 0),
  ('balance_dynamic', 'Balance Dynamic', (SELECT id FROM public.fms_categories WHERE key = 'body_management'), 1),
  ('rolling', 'Rolling', (SELECT id FROM public.fms_categories WHERE key = 'body_management'), 2),
  ('hanging', 'Hanging', (SELECT id FROM public.fms_categories WHERE key = 'body_management'), 3),
  ('posture', 'Posture', (SELECT id FROM public.fms_categories WHERE key = 'body_management'), 4),
  ('running', 'Running', (SELECT id FROM public.fms_categories WHERE key = 'locomotor_skills'), 0),
  ('jumping', 'Jumping', (SELECT id FROM public.fms_categories WHERE key = 'locomotor_skills'), 1),
  ('hopping', 'Hopping', (SELECT id FROM public.fms_categories WHERE key = 'locomotor_skills'), 2),
  ('skipping', 'Skipping', (SELECT id FROM public.fms_categories WHERE key = 'locomotor_skills'), 3),
  ('throwing', 'Throwing', (SELECT id FROM public.fms_categories WHERE key = 'object_control'), 0),
  ('catching', 'Catching', (SELECT id FROM public.fms_categories WHERE key = 'object_control'), 1),
  ('kicking', 'Kicking', (SELECT id FROM public.fms_categories WHERE key = 'object_control'), 2),
  ('visual_motor_coordination', 'Visual Motor Coordination', (SELECT id FROM public.fms_categories WHERE key = 'object_control'), 3),
  ('self_awareness', 'Self-Awareness', (SELECT id FROM public.fms_categories WHERE key = 'social_emotional'), 0),
  ('self_management_regulation', 'Self-Management/Regulation', (SELECT id FROM public.fms_categories WHERE key = 'social_emotional'), 1),
  ('social_awareness', 'Social Awareness', (SELECT id FROM public.fms_categories WHERE key = 'social_emotional'), 2),
  ('relationship_skills', 'Relationship Skills', (SELECT id FROM public.fms_categories WHERE key = 'social_emotional'), 3);

-- Add update triggers
CREATE TRIGGER update_fms_categories_updated_at BEFORE UPDATE ON public.fms_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fms_sub_aspects_updated_at BEFORE UPDATE ON public.fms_sub_aspects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
