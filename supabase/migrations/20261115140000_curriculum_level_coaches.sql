-- Penempatan level: daftar coach per program×level.
-- Dipakai tab Penempatan; disalin ke class_slot_staff (roster jadwal sesi).
-- Jalankan di Supabase Dashboard → SQL Editor → Run.
-- Tidak mengubah data siswa, enrollment, paket, invoice, atau slot yang sudah ada.
-- Hanya menambah tabel curriculum_level_coaches.

CREATE TABLE IF NOT EXISTS public.curriculum_level_coaches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'assistant'
    CHECK (role IN ('lead', 'assistant', 'standby', 'pp')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_level_coaches_unique UNIQUE (level_id, staff_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS curriculum_level_coaches_one_lead
  ON public.curriculum_level_coaches (level_id)
  WHERE role = 'lead';

CREATE INDEX IF NOT EXISTS curriculum_level_coaches_level_idx
  ON public.curriculum_level_coaches (level_id);

CREATE INDEX IF NOT EXISTS curriculum_level_coaches_staff_idx
  ON public.curriculum_level_coaches (staff_id);

ALTER TABLE public.curriculum_level_coaches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage curriculum level coaches" ON public.curriculum_level_coaches;
CREATE POLICY "Staff can manage curriculum level coaches"
  ON public.curriculum_level_coaches FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_level_coaches TO authenticated;

NOTIFY pgrst, 'reload schema';
