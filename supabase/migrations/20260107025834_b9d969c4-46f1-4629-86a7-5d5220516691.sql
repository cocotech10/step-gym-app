-- Create table to store objective sub-aspects associations
CREATE TABLE public.objective_sub_aspects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  objective_id UUID NOT NULL REFERENCES objectives(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  sub_aspect_key TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(objective_id, sub_aspect_key)
);

-- Enable RLS
ALTER TABLE public.objective_sub_aspects ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for full access (matching other objective tables)
CREATE POLICY "Allow all access to objective_sub_aspects"
ON public.objective_sub_aspects
FOR ALL
USING (true)
WITH CHECK (true);