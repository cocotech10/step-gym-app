-- Create activities table
CREATE TABLE public.activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exercise_raw TEXT NOT NULL,
  exercise_enhanced TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create activity_domains junction table
CREATE TABLE public.activity_domains (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  domain_id UUID NOT NULL REFERENCES public.domains(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(activity_id, domain_id)
);

-- Enable RLS
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_domains ENABLE ROW LEVEL SECURITY;

-- Create policies for activities
CREATE POLICY "Allow read access to activities" ON public.activities FOR SELECT USING (true);
CREATE POLICY "Allow insert access to activities" ON public.activities FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update access to activities" ON public.activities FOR UPDATE USING (true);
CREATE POLICY "Allow delete access to activities" ON public.activities FOR DELETE USING (true);

-- Create policies for activity_domains
CREATE POLICY "Allow read access to activity_domains" ON public.activity_domains FOR SELECT USING (true);
CREATE POLICY "Allow insert access to activity_domains" ON public.activity_domains FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update access to activity_domains" ON public.activity_domains FOR UPDATE USING (true);
CREATE POLICY "Allow delete access to activity_domains" ON public.activity_domains FOR DELETE USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();