-- Pengguna (akun orang tua) — tautan ke students yang sudah ada.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /general/pengguna.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, invoice, enrollment, atau tabel lain.
-- Tidak membuat tabel anak baru. Anak tetap public.students.

CREATE SEQUENCE IF NOT EXISTS public.parent_user_code_seq;

CREATE TABLE IF NOT EXISTS public.parent_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_code text NOT NULL UNIQUE DEFAULT ('P-' || lpad(nextval('public.parent_user_code_seq')::text, 5, '0')),
  name text NOT NULL,
  email text,
  phone text,
  address text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'blocked')),
  last_login_at timestamptz,
  internal_notes text,
  created_by uuid,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT parent_users_contact_required CHECK (
    (email IS NOT NULL AND btrim(email) <> '')
    OR (phone IS NOT NULL AND btrim(phone) <> '')
  )
);

CREATE TABLE IF NOT EXISTS public.parent_user_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'wali'
    CHECK (relationship IN ('ibu', 'ayah', 'wali', 'lainnya')),
  is_primary boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT parent_user_students_unique UNIQUE (parent_user_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.student_pickup_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  name text NOT NULL,
  relationship text NOT NULL,
  contact text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_care_notes (
  student_id uuid PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
  allergies text,
  injuries text,
  special_needs text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.parent_user_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  action text NOT NULL,
  detail text,
  actor_id uuid,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS parent_users_status_idx ON public.parent_users (status, created_at DESC);
CREATE INDEX IF NOT EXISTS parent_users_name_idx ON public.parent_users (name);
CREATE UNIQUE INDEX IF NOT EXISTS parent_users_email_lower_idx
  ON public.parent_users (lower(email))
  WHERE email IS NOT NULL AND btrim(email) <> '';
CREATE INDEX IF NOT EXISTS parent_user_students_parent_idx ON public.parent_user_students (parent_user_id);
CREATE INDEX IF NOT EXISTS parent_user_students_student_idx ON public.parent_user_students (student_id);
CREATE INDEX IF NOT EXISTS student_pickup_contacts_student_idx ON public.student_pickup_contacts (student_id, sort_order);
CREATE INDEX IF NOT EXISTS parent_user_audit_log_parent_idx ON public.parent_user_audit_log (parent_user_id, created_at DESC);

ALTER TABLE public.parent_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_user_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_pickup_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_care_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_user_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage parent users" ON public.parent_users;
CREATE POLICY "Staff can manage parent users"
  ON public.parent_users FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage parent user students" ON public.parent_user_students;
CREATE POLICY "Staff can manage parent user students"
  ON public.parent_user_students FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage student pickup contacts" ON public.student_pickup_contacts;
CREATE POLICY "Staff can manage student pickup contacts"
  ON public.student_pickup_contacts FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage student care notes" ON public.student_care_notes;
CREATE POLICY "Staff can manage student care notes"
  ON public.student_care_notes FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage parent user audit log" ON public.parent_user_audit_log;
CREATE POLICY "Staff can manage parent user audit log"
  ON public.parent_user_audit_log FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_user_students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_pickup_contacts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_care_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_user_audit_log TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.parent_user_code_seq TO authenticated;

NOTIFY pgrst, 'reload schema';
