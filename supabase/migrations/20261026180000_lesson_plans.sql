-- Lesson plan Q&D (Library · Blueprint & Norms · tab Lesson plan)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms (tab Lesson plan).
--
-- Aman dijalankan ulang (idempotent). Tidak mengubah lessons, lesson_activities,
-- room_lessons, norma, blueprint (selain mengisi blueprint_stage_lp_refs saat LP
-- tersimpan dari aplikasi), library (selain library_activity_lp_refs dari aplikasi),
-- siswa, paket, invoice, FMS, rooms, atau cabang.
-- Tidak men-seed resep dummy.

CREATE TABLE IF NOT EXISTS public.curriculum_lp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.curriculum_programs(id) ON DELETE RESTRICT,
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE RESTRICT,
  month date NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_lp_unique UNIQUE (program_id, level_id, month),
  CONSTRAINT curriculum_lp_month_ok CHECK (date_trunc('month', month::timestamp)::date = month)
);

CREATE TABLE IF NOT EXISTS public.curriculum_lp_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lp_id uuid NOT NULL REFERENCES public.curriculum_lp(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('draft', 'published')),
  effective_from date NOT NULL,
  snapshot jsonb,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.curriculum_lp_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.curriculum_lp_versions(id) ON DELETE CASCADE,
  week_index integer NOT NULL CHECK (week_index BETWEEN 1 AND 5),
  monday_date date NOT NULL,
  title text NOT NULL DEFAULT '',
  intentional_repeat boolean NOT NULL DEFAULT false,
  repeat_reason text NOT NULL DEFAULT '',
  CONSTRAINT curriculum_lp_weeks_unique UNIQUE (version_id, week_index)
);

CREATE TABLE IF NOT EXISTS public.curriculum_lp_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_id uuid NOT NULL REFERENCES public.curriculum_lp_weeks(id) ON DELETE CASCADE,
  slot_key text NOT NULL CHECK (
    slot_key IN ('opening', 'warm', 'skill', 'game', 'psy', 'cool', 'closing')
  ),
  name text NOT NULL,
  is_locked boolean NOT NULL DEFAULT false,
  duration_min integer NOT NULL DEFAULT 0 CHECK (duration_min >= 0),
  activity_id uuid,
  activity_version_id uuid,
  psy_checker_name text NOT NULL DEFAULT '',
  needs_replace boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.curriculum_lp_settings (
  id text PRIMARY KEY,
  deadline_day integer NOT NULL DEFAULT 15 CHECK (deadline_day BETWEEN 1 AND 28),
  deadline_hour integer NOT NULL DEFAULT 23 CHECK (deadline_hour BETWEEN 0 AND 23),
  deadline_minute integer NOT NULL DEFAULT 59 CHECK (deadline_minute BETWEEN 0 AND 59),
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  reminder_days_before integer NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS public.curriculum_lp_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lp_id uuid REFERENCES public.curriculum_lp(id) ON DELETE SET NULL,
  version_id uuid,
  action text NOT NULL,
  detail jsonb,
  actor_id uuid,
  late boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS curriculum_lp_month_idx
  ON public.curriculum_lp (month, program_id, level_id);
CREATE INDEX IF NOT EXISTS curriculum_lp_versions_lp_idx
  ON public.curriculum_lp_versions (lp_id, status, effective_from DESC);
CREATE INDEX IF NOT EXISTS curriculum_lp_weeks_version_idx
  ON public.curriculum_lp_weeks (version_id, week_index);
CREATE INDEX IF NOT EXISTS curriculum_lp_slots_week_idx
  ON public.curriculum_lp_slots (week_id, sort_order);
CREATE INDEX IF NOT EXISTS curriculum_lp_audit_lp_idx
  ON public.curriculum_lp_audit (lp_id, created_at DESC);

INSERT INTO public.curriculum_lp_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.curriculum_lp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_lp_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_lp_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_lp_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_lp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_lp_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage curriculum lp" ON public.curriculum_lp;
CREATE POLICY "Staff can manage curriculum lp"
  ON public.curriculum_lp FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum lp versions" ON public.curriculum_lp_versions;
CREATE POLICY "Staff can manage curriculum lp versions"
  ON public.curriculum_lp_versions FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum lp weeks" ON public.curriculum_lp_weeks;
CREATE POLICY "Staff can manage curriculum lp weeks"
  ON public.curriculum_lp_weeks FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum lp slots" ON public.curriculum_lp_slots;
CREATE POLICY "Staff can manage curriculum lp slots"
  ON public.curriculum_lp_slots FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum lp settings" ON public.curriculum_lp_settings;
CREATE POLICY "Staff can manage curriculum lp settings"
  ON public.curriculum_lp_settings FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum lp audit" ON public.curriculum_lp_audit;
CREATE POLICY "Staff can manage curriculum lp audit"
  ON public.curriculum_lp_audit FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp_weeks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_lp_audit TO authenticated;

NOTIFY pgrst, 'reload schema';
