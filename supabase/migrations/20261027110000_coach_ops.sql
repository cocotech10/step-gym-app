-- Coach ops (web app lapangan). Bukan master data.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /coach-observation.
-- Aman dijalankan ulang. Tidak mengubah staff_schedules, room_schedules, students,
-- attendance_records, curriculum_*, lesson plan, norma, laporan progress lama,
-- invoice, atau modul lain. Hanya menambah tabel operasional coach.

-- === AUDIT (Tahap 0) ===
-- Sesi            -> staff_schedules + room_schedules          -> SEBAGIAN (pola mingguan, belum instance harian)
-- Roster & peran  -> staff_schedules.staff_id, staff.role      -> SEBAGIAN (tidak ada Lead/Asisten/Standby/PP)
-- Resep LP        -> curriculum_lp_* (status published)        -> ADA
-- Anak + check-in -> students, student_schedules, attendance_records, student_pickup_contacts -> SEBAGIAN (hadir per tanggal, bukan per sesi)
-- Coach capable   -> staff_rooms, staff.class_category         -> SEBAGIAN
-- PP              -> tidak ada peran pendamping                -> BELUM
-- Norma + bintang -> norm_* + public.calculate_norm_star       -> ADA
-- Laporan         -> curriculum_version_report_sections        -> ADA (susunan); draf coach belum
-- Approval        -> hanya harga/diskon, bukan mesin generik   -> SEBAGIAN
-- RLS             -> is_staff_user() via email JWT             -> ADA
-- Audit log       -> belum untuk observasi sesi                -> BELUM

-- Pertanyaan terbuka (default yang dipakai file ini):
-- 1. Instance sesi: diproyeksikan dari roster jadwal staff/ruangan hari itu. Bukan master Jadwal & Sesi.
-- 2. Peran slot: staff pertama di slot = Lead, berikutnya = Asisten. qd_team di slot = PP. Catatan "standby" = Standby.
-- 3. Head Coach = staff.role administrator. Head of Q&D = head_of_qd. Owner = super_admin.
-- 4. Anak hadir = attendance_records.status=present di tanggal sesi, yang jadwalnya cocok.
-- 5. Izin/tukar dan approval report: status di tabel ini, disetujui Head Coach / Head of Q&D / Owner. Roster sesi (bukan master jadwal) berubah setelah disetujui.
-- 6. WiFi cabang: flag pengaturan. Klien mengirimkan deklarasi; server menolak bila wajib dan deklarasi false.
-- 7. Jenis assessment: trial bila belum ada hasil term di term berjalan; selain itu term.
-- 8. Target observasi coach per minggu default 1.

CREATE TABLE IF NOT EXISTS public.coach_ops_settings (
  id text PRIMARY KEY DEFAULT 'default',
  checkin_window_before_min integer NOT NULL DEFAULT 20 CHECK (checkin_window_before_min BETWEEN 0 AND 180),
  checkin_window_after_min integer NOT NULL DEFAULT 15 CHECK (checkin_window_after_min BETWEEN 0 AND 180),
  observation_lock_hours integer NOT NULL DEFAULT 24 CHECK (observation_lock_hours BETWEEN 1 AND 168),
  pickup_alert_after_min integer NOT NULL DEFAULT 15 CHECK (pickup_alert_after_min BETWEEN 0 AND 180),
  coach_obs_target_per_week integer NOT NULL DEFAULT 1 CHECK (coach_obs_target_per_week BETWEEN 0 AND 20),
  qr_ttl_seconds integer NOT NULL DEFAULT 30 CHECK (qr_ttl_seconds BETWEEN 10 AND 120),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_branch_settings (
  branch_id uuid PRIMARY KEY REFERENCES public.branches(id) ON DELETE CASCADE,
  require_branch_wifi boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_quick_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_quick_tags_label_unique UNIQUE (label)
);

CREATE TABLE IF NOT EXISTS public.coach_class_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key text NOT NULL UNIQUE,
  session_date date NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  class_category text,
  room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  program_id uuid REFERENCES public.curriculum_programs(id) ON DELETE SET NULL,
  level_id uuid REFERENCES public.curriculum_levels(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'in_progress', 'done', 'cancelled')),
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_session_roster (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('lead', 'assistant', 'standby', 'pp')),
  source text NOT NULL DEFAULT 'schedule' CHECK (source IN ('schedule', 'swap')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_session_roster_unique UNIQUE (session_id, staff_id)
);

CREATE TABLE IF NOT EXISTS public.coach_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_staff_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  token_id uuid REFERENCES public.coach_qr_tokens(id) ON DELETE SET NULL,
  wifi_ok boolean NOT NULL DEFAULT true,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_staff_checkins_unique UNIQUE (session_id, staff_id)
);

CREATE TABLE IF NOT EXISTS public.coach_student_checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  pickup_contact_id uuid REFERENCES public.student_pickup_contacts(id) ON DELETE SET NULL,
  pickup_name text NOT NULL,
  pickup_official boolean NOT NULL DEFAULT true,
  parent_permission_note text,
  confirmed_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_student_checkouts_unique UNIQUE (session_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.coach_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  rater_role text NOT NULL CHECK (rater_role IN ('lead', 'assistant', 'pp', 'head_coach')),
  rater_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  incident_flag text CHECK (incident_flag IS NULL OR incident_flag IN ('ada', 'tidak')),
  submitted_at timestamptz,
  locked_at timestamptz,
  version_no integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_observations_unique UNIQUE (session_id, rater_role)
);

CREATE TABLE IF NOT EXISTS public.coach_observation_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid NOT NULL REFERENCES public.coach_observations(id) ON DELETE CASCADE,
  version_no integer NOT NULL,
  snapshot jsonb NOT NULL,
  rater_staff_id uuid,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coach_observation_versions_unique UNIQUE (observation_id, version_no)
);

CREATE TABLE IF NOT EXISTS public.coach_observation_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid NOT NULL REFERENCES public.coach_observations(id) ON DELETE CASCADE,
  slot_key text NOT NULL,
  slot_label text NOT NULL,
  activity_id uuid,
  answer text CHECK (answer IS NULL OR answer IN ('ya', 'sebagian', 'tidak')),
  note text NOT NULL DEFAULT '',
  CONSTRAINT coach_observation_slots_unique UNIQUE (observation_id, slot_key)
);

CREATE TABLE IF NOT EXISTS public.coach_observation_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid NOT NULL REFERENCES public.coach_observations(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  level text CHECK (level IS NULL OR level IN ('belum', 'mulai', 'bisa')),
  note text NOT NULL DEFAULT '',
  CONSTRAINT coach_observation_skills_unique UNIQUE (observation_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.coach_observation_pp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid NOT NULL REFERENCES public.coach_observations(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  needs_attention boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  CONSTRAINT coach_observation_pp_unique UNIQUE (observation_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.coach_observation_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id uuid NOT NULL REFERENCES public.coach_observations(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.coach_quick_tags(id) ON DELETE CASCADE,
  CONSTRAINT coach_observation_tags_unique UNIQUE (observation_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.coach_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  observation_id uuid REFERENCES public.coach_observations(id) ON DELETE SET NULL,
  reported_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_staff_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL,
  target_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  observer_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  week_start date NOT NULL,
  safe smallint CHECK (safe BETWEEN 1 AND 5),
  together smallint CHECK (together BETWEEN 1 AND 5),
  engaging smallint CHECK (engaging BETWEEN 1 AND 5),
  progressive smallint CHECK (progressive BETWEEN 1 AND 5),
  lp_goal_met text CHECK (lp_goal_met IS NULL OR lp_goal_met IN ('ya', 'sebagian', 'tidak')),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('trial', 'term')),
  mode text NOT NULL CHECK (mode IN ('stars_1_5', 'observation_1_2_3')),
  rater_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  rater_role text NOT NULL CHECK (rater_role IN ('lead', 'assistant', 'head_coach')),
  norm_version_id uuid,
  level_id uuid REFERENCES public.curriculum_levels(id) ON DELETE SET NULL,
  height_cm numeric(6,2),
  weight_kg numeric(6,2),
  bmi numeric(6,2),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'saved')),
  correction_of uuid REFERENCES public.coach_assessments(id) ON DELETE SET NULL,
  approval_status text NOT NULL DEFAULT 'not_required'
    CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  assessed_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_assessment_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.coach_assessments(id) ON DELETE CASCADE,
  item_id uuid,
  item_key text NOT NULL,
  item_name text NOT NULL,
  raw_value numeric,
  result jsonb,
  CONSTRAINT coach_assessment_items_unique UNIQUE (assessment_id, item_key)
);

CREATE TABLE IF NOT EXISTS public.coach_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('trial', 'term')),
  term_id uuid REFERENCES public.academic_terms(id) ON DELETE SET NULL,
  level_id uuid REFERENCES public.curriculum_levels(id) ON DELETE SET NULL,
  author_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_approval', 'approved', 'sent')),
  approved_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approved_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_report_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.coach_reports(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  body text NOT NULL DEFAULT 'Belum ada data',
  has_data boolean NOT NULL DEFAULT false,
  CONSTRAINT coach_report_sections_unique UNIQUE (report_id, name)
);

CREATE TABLE IF NOT EXISTS public.coach_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.coach_class_sessions(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('izin', 'tukar')),
  reason text NOT NULL DEFAULT '',
  suggested_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  replacement_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_ops_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  entity_id uuid,
  session_id uuid,
  student_id uuid,
  staff_id uuid,
  idempotency_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_ops_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  session_id uuid,
  detail text,
  actor_id uuid,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coach_class_sessions_date_idx
  ON public.coach_class_sessions (session_date, start_time);
CREATE INDEX IF NOT EXISTS coach_session_roster_session_idx
  ON public.coach_session_roster (session_id, role);
CREATE INDEX IF NOT EXISTS coach_session_roster_staff_idx
  ON public.coach_session_roster (staff_id, session_id);
CREATE INDEX IF NOT EXISTS coach_qr_tokens_exp_idx
  ON public.coach_qr_tokens (expires_at DESC);
CREATE INDEX IF NOT EXISTS coach_staff_checkins_session_idx
  ON public.coach_staff_checkins (session_id);
CREATE INDEX IF NOT EXISTS coach_student_checkouts_session_idx
  ON public.coach_student_checkouts (session_id);
CREATE INDEX IF NOT EXISTS coach_observations_session_idx
  ON public.coach_observations (session_id, rater_role);
CREATE INDEX IF NOT EXISTS coach_observation_skills_obs_idx
  ON public.coach_observation_skills (observation_id);
CREATE INDEX IF NOT EXISTS coach_incidents_session_idx
  ON public.coach_incidents (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS coach_staff_observations_week_idx
  ON public.coach_staff_observations (target_staff_id, week_start);
CREATE INDEX IF NOT EXISTS coach_assessments_student_idx
  ON public.coach_assessments (student_id, assessed_on DESC);
CREATE INDEX IF NOT EXISTS coach_reports_student_idx
  ON public.coach_reports (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS coach_leave_requests_staff_idx
  ON public.coach_leave_requests (staff_id, created_at DESC);
CREATE INDEX IF NOT EXISTS coach_ops_events_type_idx
  ON public.coach_ops_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS coach_ops_audit_created_idx
  ON public.coach_ops_audit (created_at DESC);

INSERT INTO public.coach_ops_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.coach_quick_tags (label, sort_order)
VALUES
  ('Anak lelah', 1),
  ('Alat kurang', 2),
  ('Rasio penuh', 3),
  ('Cuaca/ruang', 4),
  ('Perlu makeup', 5)
ON CONFLICT (label) DO NOTHING;

CREATE OR REPLACE FUNCTION public.coach_ops_current_staff_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id
  FROM public.staff s
  WHERE s.email IS NOT NULL
    AND lower(s.email) = lower((SELECT auth.jwt() ->> 'email'))
    AND s.status = 'active'
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.coach_ops_current_staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.role
  FROM public.staff s
  WHERE s.id = public.coach_ops_current_staff_id()
$$;

CREATE OR REPLACE FUNCTION public.coach_ops_is_head()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.coach_ops_current_staff_role() IN ('super_admin', 'administrator', 'head_of_qd')
$$;

CREATE OR REPLACE FUNCTION public.coach_ops_can_see_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_staff_user() AND (
    public.coach_ops_is_head()
    OR EXISTS (
      SELECT 1 FROM public.coach_session_roster r
      WHERE r.session_id = p_session_id
        AND r.staff_id = public.coach_ops_current_staff_id()
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.coach_ops_emit_event(
  p_type text,
  p_key text,
  p_entity uuid,
  p_session uuid,
  p_student uuid,
  p_staff uuid,
  p_payload jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.coach_ops_events (
    event_type, idempotency_key, entity_id, session_id, student_id, staff_id, payload
  ) VALUES (
    p_type, p_key, p_entity, p_session, p_student, p_staff, COALESCE(p_payload, '{}'::jsonb)
  )
  ON CONFLICT (idempotency_key) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.coach_ops_write_audit(
  p_action text,
  p_entity_type text,
  p_entity uuid,
  p_session uuid,
  p_detail text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_staff uuid;
  v_name text;
BEGIN
  v_staff := public.coach_ops_current_staff_id();
  SELECT name INTO v_name FROM public.staff WHERE id = v_staff;
  INSERT INTO public.coach_ops_audit (action, entity_type, entity_id, session_id, detail, actor_id, actor_name)
  VALUES (p_action, p_entity_type, p_entity, p_session, p_detail, v_staff, COALESCE(v_name, 'staff'));
END;
$$;

ALTER TABLE public.coach_ops_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_branch_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_quick_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_class_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_session_roster ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_staff_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_student_checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observation_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observation_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observation_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observation_pp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_observation_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_staff_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_assessment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_report_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_ops_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_ops_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage coach ops settings" ON public.coach_ops_settings;
CREATE POLICY "Staff can manage coach ops settings"
  ON public.coach_ops_settings FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach branch settings" ON public.coach_branch_settings;
CREATE POLICY "Staff can manage coach branch settings"
  ON public.coach_branch_settings FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach quick tags" ON public.coach_quick_tags;
CREATE POLICY "Staff can manage coach quick tags"
  ON public.coach_quick_tags FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can read coach sessions" ON public.coach_class_sessions;
CREATE POLICY "Staff can read coach sessions"
  ON public.coach_class_sessions FOR SELECT TO authenticated
  USING (public.coach_ops_can_see_session(id) OR public.is_staff_user());

DROP POLICY IF EXISTS "Staff can write coach sessions" ON public.coach_class_sessions;
CREATE POLICY "Staff can write coach sessions"
  ON public.coach_class_sessions FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach roster" ON public.coach_session_roster;
CREATE POLICY "Staff can manage coach roster"
  ON public.coach_session_roster FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach qr" ON public.coach_qr_tokens;
CREATE POLICY "Staff can manage coach qr"
  ON public.coach_qr_tokens FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach checkins" ON public.coach_staff_checkins;
CREATE POLICY "Staff can manage coach checkins"
  ON public.coach_staff_checkins FOR ALL TO authenticated
  USING (public.coach_ops_can_see_session(session_id))
  WITH CHECK (public.coach_ops_can_see_session(session_id));

DROP POLICY IF EXISTS "Staff can manage coach checkouts" ON public.coach_student_checkouts;
CREATE POLICY "Staff can manage coach checkouts"
  ON public.coach_student_checkouts FOR ALL TO authenticated
  USING (public.coach_ops_can_see_session(session_id))
  WITH CHECK (public.coach_ops_can_see_session(session_id));

DROP POLICY IF EXISTS "Staff can manage coach observations" ON public.coach_observations;
CREATE POLICY "Staff can manage coach observations"
  ON public.coach_observations FOR ALL TO authenticated
  USING (public.coach_ops_can_see_session(session_id))
  WITH CHECK (public.coach_ops_can_see_session(session_id));

DROP POLICY IF EXISTS "Staff can manage coach observation versions" ON public.coach_observation_versions;
CREATE POLICY "Staff can manage coach observation versions"
  ON public.coach_observation_versions FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  );

DROP POLICY IF EXISTS "Staff can manage coach observation slots" ON public.coach_observation_slots;
CREATE POLICY "Staff can manage coach observation slots"
  ON public.coach_observation_slots FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  );

DROP POLICY IF EXISTS "Staff can manage coach observation skills" ON public.coach_observation_skills;
CREATE POLICY "Staff can manage coach observation skills"
  ON public.coach_observation_skills FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  );

DROP POLICY IF EXISTS "Staff can manage coach observation pp" ON public.coach_observation_pp;
CREATE POLICY "Staff can manage coach observation pp"
  ON public.coach_observation_pp FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  );

DROP POLICY IF EXISTS "Staff can manage coach observation tags" ON public.coach_observation_tags;
CREATE POLICY "Staff can manage coach observation tags"
  ON public.coach_observation_tags FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_observations o
      WHERE o.id = observation_id AND public.coach_ops_can_see_session(o.session_id)
    )
  );

DROP POLICY IF EXISTS "Staff can manage coach incidents" ON public.coach_incidents;
CREATE POLICY "Staff can manage coach incidents"
  ON public.coach_incidents FOR ALL TO authenticated
  USING (public.coach_ops_can_see_session(session_id))
  WITH CHECK (public.coach_ops_can_see_session(session_id));

DROP POLICY IF EXISTS "Heads can manage coach staff observations" ON public.coach_staff_observations;
CREATE POLICY "Heads can manage coach staff observations"
  ON public.coach_staff_observations FOR ALL TO authenticated
  USING (public.coach_ops_is_head())
  WITH CHECK (public.coach_ops_is_head());

DROP POLICY IF EXISTS "Staff can manage coach assessments" ON public.coach_assessments;
CREATE POLICY "Staff can manage coach assessments"
  ON public.coach_assessments FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach assessment items" ON public.coach_assessment_items;
CREATE POLICY "Staff can manage coach assessment items"
  ON public.coach_assessment_items FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach reports" ON public.coach_reports;
CREATE POLICY "Staff can manage coach reports"
  ON public.coach_reports FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach report sections" ON public.coach_report_sections;
CREATE POLICY "Staff can manage coach report sections"
  ON public.coach_report_sections FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage coach leave requests" ON public.coach_leave_requests;
CREATE POLICY "Staff can manage coach leave requests"
  ON public.coach_leave_requests FOR ALL TO authenticated
  USING (
    public.coach_ops_is_head()
    OR staff_id = public.coach_ops_current_staff_id()
  )
  WITH CHECK (
    public.coach_ops_is_head()
    OR staff_id = public.coach_ops_current_staff_id()
  );

DROP POLICY IF EXISTS "Staff can read coach ops events" ON public.coach_ops_events;
CREATE POLICY "Staff can read coach ops events"
  ON public.coach_ops_events FOR SELECT TO authenticated
  USING (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can insert coach ops events" ON public.coach_ops_events;
CREATE POLICY "Staff can insert coach ops events"
  ON public.coach_ops_events FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can read coach ops audit" ON public.coach_ops_audit;
CREATE POLICY "Staff can read coach ops audit"
  ON public.coach_ops_audit FOR SELECT TO authenticated
  USING (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can insert coach ops audit" ON public.coach_ops_audit;
CREATE POLICY "Staff can insert coach ops audit"
  ON public.coach_ops_audit FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_ops_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_branch_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_quick_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_class_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_session_roster TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_qr_tokens TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_staff_checkins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_student_checkouts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observation_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observation_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observation_skills TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observation_pp TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_observation_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_incidents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_staff_observations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_assessments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_assessment_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_report_sections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coach_leave_requests TO authenticated;
GRANT SELECT, INSERT ON TABLE public.coach_ops_events TO authenticated;
GRANT SELECT, INSERT ON TABLE public.coach_ops_audit TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_current_staff_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_current_staff_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_is_head() TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_can_see_session(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_emit_event(text, text, uuid, uuid, uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.coach_ops_write_audit(text, text, uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
