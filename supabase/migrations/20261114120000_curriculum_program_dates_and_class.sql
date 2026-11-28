-- Program & Level: program wajib punya nama, tanggal mulai/selesai, dan class cabang.
-- Jalankan di Supabase Dashboard → SQL Editor → Run.
-- Tidak mengubah data siswa, paket, invoice, cabang, class, holiday program, atau term.
-- Hanya menambah kolom di curriculum_programs dan mengarsipkan program lama
-- yang belum punya tanggal/class (is_active = false).

ALTER TABLE public.curriculum_programs
  ADD COLUMN IF NOT EXISTS start_date date;

ALTER TABLE public.curriculum_programs
  ADD COLUMN IF NOT EXISTS end_date date;

ALTER TABLE public.curriculum_programs
  ADD COLUMN IF NOT EXISTS branch_class_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'curriculum_programs_branch_class_id_fkey'
  ) THEN
    ALTER TABLE public.curriculum_programs
      ADD CONSTRAINT curriculum_programs_branch_class_id_fkey
      FOREIGN KEY (branch_class_id)
      REFERENCES public.branch_classes(id)
      ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'curriculum_programs_date_range'
  ) THEN
    ALTER TABLE public.curriculum_programs
      ADD CONSTRAINT curriculum_programs_date_range
      CHECK (
        start_date IS NULL
        OR end_date IS NULL
        OR end_date >= start_date
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS curriculum_programs_branch_class_id_idx
  ON public.curriculum_programs (branch_class_id);

CREATE INDEX IF NOT EXISTS curriculum_programs_dates_idx
  ON public.curriculum_programs (start_date, end_date);

-- Arsipkan program lama yang belum memenuhi syarat field baru.
-- Tidak menghapus baris agar level/versi/referensi terkait tidak diganggu.
UPDATE public.curriculum_programs
SET
  is_active = false,
  updated_at = now()
WHERE start_date IS NULL
   OR end_date IS NULL
   OR branch_class_id IS NULL;

NOTIFY pgrst, 'reload schema';
