-- Aset dan Alat: kondisi stok + laporan barang rusak yang mengurangi quantity.
-- Jalankan manual di Supabase SQL Editor bila perlu.

ALTER TABLE public.branch_supplies
  ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT 'baik';

ALTER TABLE public.branch_supplies
  ADD COLUMN IF NOT EXISTS notes text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'branch_supplies_condition_check'
  ) THEN
    ALTER TABLE public.branch_supplies
      ADD CONSTRAINT branch_supplies_condition_check
      CHECK (condition IN ('baik', 'perlu_perbaikan', 'rusak', 'hilang'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.branch_supply_damage_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  branch_supply_id uuid NOT NULL REFERENCES public.branch_supplies(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  condition text NOT NULL DEFAULT 'rusak'
    CHECK (condition IN ('perlu_perbaikan', 'rusak', 'hilang')),
  note text,
  reported_by uuid,
  reported_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'voided')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS branch_supply_damage_reports_branch_idx
  ON public.branch_supply_damage_reports (branch_id, reported_at DESC);

CREATE INDEX IF NOT EXISTS branch_supply_damage_reports_supply_idx
  ON public.branch_supply_damage_reports (branch_supply_id);

CREATE OR REPLACE FUNCTION public.apply_branch_supply_damage_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_qty integer;
BEGIN
  IF NEW.status <> 'recorded' THEN
    RETURN NEW;
  END IF;

  SELECT quantity INTO current_qty
  FROM public.branch_supplies
  WHERE id = NEW.branch_supply_id
  FOR UPDATE;

  IF current_qty IS NULL THEN
    RAISE EXCEPTION 'Alat tidak ditemukan';
  END IF;

  IF NEW.quantity > current_qty THEN
    RAISE EXCEPTION 'Jumlah laporan melebihi stok tersedia (%)', current_qty;
  END IF;

  UPDATE public.branch_supplies
  SET
    quantity = current_qty - NEW.quantity,
    condition = CASE
      WHEN current_qty - NEW.quantity = 0 THEN NEW.condition
      WHEN NEW.condition = 'hilang' THEN condition
      ELSE condition
    END,
    updated_at = now()
  WHERE id = NEW.branch_supply_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS branch_supply_damage_reports_apply ON public.branch_supply_damage_reports;
CREATE TRIGGER branch_supply_damage_reports_apply
  AFTER INSERT ON public.branch_supply_damage_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_branch_supply_damage_report();

ALTER TABLE public.branch_supply_damage_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage branch supply damage reports" ON public.branch_supply_damage_reports;
CREATE POLICY "Staff can manage branch supply damage reports"
  ON public.branch_supply_damage_reports FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.branch_supply_damage_reports TO authenticated;

NOTIFY pgrst, 'reload schema';
