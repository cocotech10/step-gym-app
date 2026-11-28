-- Class, aset besar, dan stok alat kecil per cabang.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman cabang.
-- Aman dijalankan ulang. Tidak mengubah data siswa/invoice/room yang sudah ada.
-- Class diambil dari public.rooms (submenu Rooms).

CREATE TABLE IF NOT EXISTS public.branch_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  capacity integer NOT NULL DEFAULT 10 CHECK (capacity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT branch_classes_unique UNIQUE (branch_id, room_id)
);

CREATE TABLE IF NOT EXISTS public.branch_class_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_class_id uuid NOT NULL REFERENCES public.branch_classes(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT branch_class_assets_unique UNIQUE (branch_class_id, name)
);

CREATE TABLE IF NOT EXISTS public.branch_supplies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT branch_supplies_unique UNIQUE (branch_id, name)
);

CREATE INDEX IF NOT EXISTS branch_classes_branch_id_idx ON public.branch_classes (branch_id);
CREATE INDEX IF NOT EXISTS branch_class_assets_branch_class_id_idx ON public.branch_class_assets (branch_class_id);
CREATE INDEX IF NOT EXISTS branch_supplies_branch_id_idx ON public.branch_supplies (branch_id);

ALTER TABLE public.branch_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_class_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_supplies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage branch classes" ON public.branch_classes;
CREATE POLICY "Staff can manage branch classes"
  ON public.branch_classes FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage branch class assets" ON public.branch_class_assets;
CREATE POLICY "Staff can manage branch class assets"
  ON public.branch_class_assets FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage branch supplies" ON public.branch_supplies;
CREATE POLICY "Staff can manage branch supplies"
  ON public.branch_supplies FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branch_classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branch_class_assets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branch_supplies TO authenticated;

NOTIFY pgrst, 'reload schema';
