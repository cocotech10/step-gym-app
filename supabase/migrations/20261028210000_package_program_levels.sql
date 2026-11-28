-- Isi paket: Program × kelas (level kurikulum)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /billing/paket-harga lalu buka tab Program & kelas.
-- Aman dijalankan ulang (idempotent).
--
-- Tidak mengubah:
--   packages, package_programs (tautan rooms lama), harga, invoice, saldo,
--   pembelian, voucher, kurikulum, rooms, atau cabang.

CREATE TABLE IF NOT EXISTS public.package_program_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.curriculum_programs(id) ON DELETE CASCADE,
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT package_program_levels_unique UNIQUE (package_id, level_id)
);

CREATE INDEX IF NOT EXISTS package_program_levels_package_id_idx
  ON public.package_program_levels (package_id);
CREATE INDEX IF NOT EXISTS package_program_levels_program_id_idx
  ON public.package_program_levels (program_id);

ALTER TABLE public.package_program_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage package program levels" ON public.package_program_levels;
CREATE POLICY "Staff can manage package program levels"
  ON public.package_program_levels FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_program_levels TO authenticated;

NOTIFY pgrst, 'reload schema';
