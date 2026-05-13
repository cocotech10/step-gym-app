
-- 1) Replace is_staff_user() to check staff table by auth email
CREATE OR REPLACE FUNCTION public.is_staff_user()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.email = (SELECT auth.jwt() ->> 'email')
      AND s.status = 'active'
  )
$$;

-- 2) Drop policies that depend on has_role(app_role) BEFORE dropping the function/type
DROP POLICY IF EXISTS "Admins can manage invoice items" ON public.invoice_items;
DROP POLICY IF EXISTS "Admins can manage rooms" ON public.rooms;
DROP POLICY IF EXISTS "Admins can manage staff" ON public.staff;
DROP POLICY IF EXISTS "Admins can manage staff rooms" ON public.staff_rooms;
DROP POLICY IF EXISTS "Admins can manage staff schedules" ON public.staff_schedules;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- 3) Drop has_role function and user_roles table + app_role enum
DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP TABLE IF EXISTS public.user_roles;
DROP TYPE IF EXISTS public.app_role;

-- 4) Recreate has_role() using staff table (text-based role)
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
      AND s.email = u.email
      AND s.status = 'active'
      AND (
        s.role = _role
        OR (_role = 'admin' AND s.role IN ('super_admin','administrator'))
      )
  )
$$;
