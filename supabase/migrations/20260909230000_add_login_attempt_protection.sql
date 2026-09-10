CREATE TABLE IF NOT EXISTS public.login_attempt_guards (
  email text PRIMARY KEY,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  last_failed_at timestamptz,
  last_success_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT login_attempt_guards_failed_attempts_check CHECK (failed_attempts >= 0)
);

ALTER TABLE public.login_attempt_guards ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.touch_login_attempt_guards_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_login_attempt_guards_updated_at ON public.login_attempt_guards;
CREATE TRIGGER set_login_attempt_guards_updated_at
BEFORE UPDATE ON public.login_attempt_guards
FOR EACH ROW
EXECUTE FUNCTION public.touch_login_attempt_guards_updated_at();
