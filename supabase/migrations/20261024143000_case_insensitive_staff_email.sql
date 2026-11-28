-- Staff login matches auth emails case-insensitively.
-- Auth stores emails in lowercase; staff.email was sometimes saved with mixed case,
-- which made is_staff_user() and exact .eq("email") lookups fail.

UPDATE public.staff s
SET email = lower(trim(email))
WHERE email IS NOT NULL
  AND email <> lower(trim(email))
  AND NOT EXISTS (
    SELECT 1
    FROM public.staff o
    WHERE o.id <> s.id
      AND o.email IS NOT NULL
      AND lower(trim(o.email)) = lower(trim(s.email))
  );

CREATE OR REPLACE FUNCTION public.is_staff_user()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.email IS NOT NULL
      AND lower(s.email) = lower((SELECT auth.jwt() ->> 'email'))
      AND s.status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s, auth.users u
    WHERE u.id = _user_id
      AND s.email IS NOT NULL
      AND u.email IS NOT NULL
      AND lower(s.email) = lower(u.email)
      AND s.status = 'active'
      AND (
        s.role = _role
        OR (_role = 'admin' AND s.role IN ('super_admin','administrator'))
      )
  )
$$;
