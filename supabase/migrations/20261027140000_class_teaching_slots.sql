-- Jadwal & Sesi: slot mengajar class + tautan ke sesi harian yang sudah ada.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Jalankan dulu 20261027110000_coach_ops.sql jika tabel coach_class_sessions belum ada.
-- Aman dijalankan ulang. Tidak mengubah staff_schedules, room_schedules, students,
-- attendance_records, invoice, student_schedules, curriculum_lp, norma, atau data class yang sudah ada.
-- Hanya menambah tabel slot, roster default slot, dan kolom tautan di coach_class_sessions.

-- Slot mengajar berulang (Senin–Minggu) pada class cabang yang sudah ada.
-- Catatan: constraint 1–7 diterapkan lewat migrasi 20261115160000 (Minggu = 7).
CREATE TABLE IF NOT EXISTS public.class_teaching_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_class_id uuid NOT NULL REFERENCES public.branch_classes(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 6),
  start_time text NOT NULL,
  end_time text NOT NULL,
  program_id uuid NOT NULL REFERENCES public.curriculum_programs(id) ON DELETE RESTRICT,
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT class_teaching_slots_time_chk CHECK (start_time < end_time),
  CONSTRAINT class_teaching_slots_unique UNIQUE (branch_class_id, day_of_week, start_time, end_time)
);

-- Roster default per slot. Disalin ke coach_session_roster saat sesi baru dibuat.
CREATE TABLE IF NOT EXISTS public.class_slot_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL REFERENCES public.class_teaching_slots(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('lead', 'assistant', 'standby', 'pp')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT class_slot_staff_unique UNIQUE (slot_id, staff_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS class_slot_staff_one_lead
  ON public.class_slot_staff (slot_id)
  WHERE role = 'lead';

CREATE INDEX IF NOT EXISTS class_teaching_slots_class_idx
  ON public.class_teaching_slots (branch_class_id, day_of_week);

CREATE INDEX IF NOT EXISTS class_teaching_slots_program_level_idx
  ON public.class_teaching_slots (program_id, level_id);

CREATE INDEX IF NOT EXISTS class_slot_staff_slot_idx
  ON public.class_slot_staff (slot_id);

-- Tautkan sesi harian yang sudah dipakai Observasi Coach. Tidak membuat tabel sesi kedua.
ALTER TABLE public.coach_class_sessions
  ADD COLUMN IF NOT EXISTS slot_id uuid REFERENCES public.class_teaching_slots(id) ON DELETE SET NULL;

ALTER TABLE public.coach_class_sessions
  ADD COLUMN IF NOT EXISTS branch_class_id uuid REFERENCES public.branch_classes(id) ON DELETE SET NULL;

ALTER TABLE public.coach_class_sessions
  ADD COLUMN IF NOT EXISTS lp_week_id uuid REFERENCES public.curriculum_lp_weeks(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS coach_class_sessions_slot_date_uidx
  ON public.coach_class_sessions (slot_id, session_date)
  WHERE slot_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS coach_class_sessions_slot_id_idx
  ON public.coach_class_sessions (slot_id);

CREATE INDEX IF NOT EXISTS coach_class_sessions_branch_class_idx
  ON public.coach_class_sessions (branch_class_id);

CREATE INDEX IF NOT EXISTS coach_class_sessions_lp_week_idx
  ON public.coach_class_sessions (lp_week_id);

ALTER TABLE public.class_teaching_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_slot_staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage class teaching slots" ON public.class_teaching_slots;
CREATE POLICY "Staff can manage class teaching slots"
  ON public.class_teaching_slots FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage class slot staff" ON public.class_slot_staff;
CREATE POLICY "Staff can manage class slot staff"
  ON public.class_slot_staff FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.class_teaching_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.class_slot_staff TO authenticated;

NOTIFY pgrst, 'reload schema';
