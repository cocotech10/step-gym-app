-- Kalender Akademik (dikelola Pusat)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /general/kalender-akademik.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, invoice, paket, atau cabang.

CREATE TABLE IF NOT EXISTS public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_years_range CHECK (end_date > start_date)
);

CREATE TABLE IF NOT EXISTS public.academic_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  duration_months smallint NOT NULL CHECK (duration_months IN (2, 3)),
  start_date date NOT NULL,
  end_date date NOT NULL,
  report_day date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_terms_range CHECK (end_date >= start_date),
  CONSTRAINT academic_terms_report_after CHECK (report_day > end_date),
  CONSTRAINT academic_terms_year_name UNIQUE (academic_year_id, name)
);

CREATE TABLE IF NOT EXISTS public.academic_red_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('national', 'joint_leave', 'ad_hoc')),
  makeup_deadline date,
  impact_applied boolean NOT NULL DEFAULT false,
  notify_parents boolean NOT NULL DEFAULT false,
  sessions_cancelled integer NOT NULL DEFAULT 0,
  classes_affected integer NOT NULL DEFAULT 0,
  students_affected integer NOT NULL DEFAULT 0,
  makeup_issued integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_red_dates_range CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.holiday_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT holiday_programs_range CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.makeup_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  term_id uuid REFERENCES public.academic_terms(id) ON DELETE SET NULL,
  red_date_id uuid REFERENCES public.academic_red_dates(id) ON DELETE SET NULL,
  source_date date,
  source_name text,
  expires_at date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'cancelled')),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS academic_terms_year_idx ON public.academic_terms (academic_year_id, start_date);
CREATE INDEX IF NOT EXISTS academic_red_dates_year_idx ON public.academic_red_dates (academic_year_id, start_date);
CREATE INDEX IF NOT EXISTS holiday_programs_year_idx ON public.holiday_programs (academic_year_id, start_date);
CREATE INDEX IF NOT EXISTS makeup_credits_student_idx ON public.makeup_credits (student_id, status);
CREATE INDEX IF NOT EXISTS makeup_credits_red_date_idx ON public.makeup_credits (red_date_id);

ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_red_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holiday_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.makeup_credits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage academic years" ON public.academic_years;
CREATE POLICY "Staff can manage academic years"
  ON public.academic_years FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage academic terms" ON public.academic_terms;
CREATE POLICY "Staff can manage academic terms"
  ON public.academic_terms FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage academic red dates" ON public.academic_red_dates;
CREATE POLICY "Staff can manage academic red dates"
  ON public.academic_red_dates FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage holiday programs" ON public.holiday_programs;
CREATE POLICY "Staff can manage holiday programs"
  ON public.holiday_programs FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage makeup credits" ON public.makeup_credits;
CREATE POLICY "Staff can manage makeup credits"
  ON public.makeup_credits FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academic_years TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academic_terms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academic_red_dates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.holiday_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.makeup_credits TO authenticated;

NOTIFY pgrst, 'reload schema';
