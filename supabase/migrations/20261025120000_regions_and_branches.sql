-- Wilayah dan Cabang
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /general/wilayah-cabang.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa/invoice/room yang sudah ada.

CREATE TABLE IF NOT EXISTS public.regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT regions_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT branches_region_name_unique UNIQUE (region_id, name)
);

-- day_of_week: 0 = Senin ... 6 = Minggu
CREATE TABLE IF NOT EXISTS public.branch_operating_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time time,
  close_time time,
  is_closed boolean NOT NULL DEFAULT false,
  CONSTRAINT branch_operating_hours_unique UNIQUE (branch_id, day_of_week)
);

CREATE INDEX IF NOT EXISTS branches_region_id_idx ON public.branches (region_id);
CREATE INDEX IF NOT EXISTS branch_operating_hours_branch_id_idx ON public.branch_operating_hours (branch_id);

ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_operating_hours ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage regions" ON public.regions;
CREATE POLICY "Staff can manage regions"
  ON public.regions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage branches" ON public.branches;
CREATE POLICY "Staff can manage branches"
  ON public.branches FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage branch operating hours" ON public.branch_operating_hours;
CREATE POLICY "Staff can manage branch operating hours"
  ON public.branch_operating_hours FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.regions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branch_operating_hours TO authenticated;

NOTIFY pgrst, 'reload schema';
