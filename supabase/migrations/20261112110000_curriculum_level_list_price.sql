-- Harga katalog per program × level (IDR). Tidak mengubah package_price_versions / invoice.
-- Jalankan manual di Supabase SQL Editor bila perlu.

ALTER TABLE public.curriculum_levels
  ADD COLUMN IF NOT EXISTS list_price numeric(12, 2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'curriculum_levels_list_price_check'
  ) THEN
    ALTER TABLE public.curriculum_levels
      ADD CONSTRAINT curriculum_levels_list_price_check
      CHECK (list_price IS NULL OR list_price >= 0);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
