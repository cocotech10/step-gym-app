-- Voucher Diskon (Billing)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /billing/voucher-diskon.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, paket, invoice lama, atau cabang.
--
-- =============================================================================
-- MODEL DATA
-- =============================================================================
-- Diskon (discounts)
--   Benefit: percent | fixed  +  benefit_value  +  max_discount_amount (cap persen)
--   Mode: automatic | promo_code | manual
--   Status: draft | pending_approval | active | paused | rejected | expired
--   Deskripsi promo, how_to_use, terms_and_conditions (dibaca customer)
--
-- Syarat (discount_conditions)
--   new_registrant | child_count | period | min_purchase
--
-- Target (discount_targets)
--   all | package | program (holiday_programs) | branch | region
--
-- Kode Promo + Kuota (promo_codes)
--   code unik, quota_total (null = tanpa batas), quota_used
--   referrer_student_id: blokir self-referral
--
-- Benefit terpakai (discount_applications) + jejak kuota (promo_code_redemptions)
--
-- =============================================================================
-- ALGORITMA DISKON TERBESAR (nilai rupiah akhir, bukan angka persen)
-- =============================================================================
-- 1. Kumpulkan kandidat yang status=active, dalam masa berlaku, target cocok, syarat terpenuhi.
--    Kode promo hanya masuk jika kodenya valid dan kuota sisa > 0.
-- 2. Diskon tidak bertumpuk. Hitung amount_off masing-masing:
--      percent: min(subtotal * value/100, max_discount_amount atau subtotal)
--      fixed:   min(value, subtotal)
-- 3. Pilih amount_off terbesar. Seri: valid_from lebih awal, lalu nama.
--
-- Contoh (subtotal Rp 1.000.000):
--   A 20%            = Rp 200.000  → menang
--   B Rp 150.000     = Rp 150.000
--   C 25% cap 180rb  = Rp 180.000
--
-- =============================================================================
-- EDGE CASE
-- =============================================================================
-- Kuota sisa 1, dua bayar bersamaan:
--   finalize_invoice_payment mengunci baris invoice + UPDATE kuota
--   WHERE quota_used < quota_total. Hanya satu yang berhasil.
-- Pembayaran dibatalkan:
--   release_promo_quota mengembalikan quota_used bila redemption masih consumed.
-- Self-referral:
--   kode dengan referrer_student_id = siswa yang bayar ditolak di mesin eligibility.
-- Manual:
--   status pending_approval sampai HQ menyetujui; baru boleh active.
--
-- =============================================================================
-- KRITERIA PENERIMAAN (Given / When / Then)
-- =============================================================================
-- G1 Given dua diskon memenuhi syarat, When invoice dihitung,
--    Then hanya satu yang dipakai, yaitu yang amount_off rupiahnya terbesar.
-- G2 Given kode kuota=1 dan dua pembayaran bersamaan, When keduanya finalize,
--    Then tepat satu berhasil memakai kode, yang lain error kuota habis.
-- G3 Given invoice unpaid memakai kode, When pembayaran sukses,
--    Then quota_used bertambah 1. When pembayaran dibatalkan, Then quota_used kembali.
-- G4 Given diskon manual, When staf menyimpan, Then status pending_approval
--    dan belum mengubah total sampai HQ menyetujui.
-- G5 Given kode referrer = siswa pembayar, When dicek eligibility,
--    Then kode ditolak (self-referral).

CREATE TABLE IF NOT EXISTS public.discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  how_to_use text,
  terms_and_conditions text,
  benefit_type text NOT NULL CHECK (benefit_type IN ('percent', 'fixed')),
  benefit_value numeric(14, 2) NOT NULL CHECK (benefit_value > 0),
  max_discount_amount numeric(14, 2) CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
  apply_mode text NOT NULL CHECK (apply_mode IN ('automatic', 'promo_code', 'manual')),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_approval', 'active', 'paused', 'rejected', 'expired')),
  valid_from date,
  valid_until date,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discounts_percent_range CHECK (benefit_type <> 'percent' OR benefit_value <= 100),
  CONSTRAINT discounts_range CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from)
);

CREATE TABLE IF NOT EXISTS public.discount_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE CASCADE,
  target_kind text NOT NULL CHECK (target_kind IN ('all', 'package', 'program', 'branch', 'region')),
  package_id uuid REFERENCES public.packages(id) ON DELETE CASCADE,
  program_id uuid,
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  region_id uuid REFERENCES public.regions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discount_targets_shape CHECK (
    (target_kind = 'all' AND package_id IS NULL AND program_id IS NULL AND branch_id IS NULL AND region_id IS NULL)
    OR (target_kind = 'package' AND package_id IS NOT NULL)
    OR (target_kind = 'program' AND program_id IS NOT NULL)
    OR (target_kind = 'branch' AND branch_id IS NOT NULL)
    OR (target_kind = 'region' AND region_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.discount_conditions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE CASCADE,
  condition_kind text NOT NULL CHECK (condition_kind IN ('new_registrant', 'child_count', 'period', 'min_purchase')),
  value_int integer,
  value_amount numeric(14, 2),
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE CASCADE,
  code text NOT NULL,
  quota_total integer CHECK (quota_total IS NULL OR quota_total > 0),
  quota_used integer NOT NULL DEFAULT 0 CHECK (quota_used >= 0),
  valid_from date,
  valid_until date,
  is_active boolean NOT NULL DEFAULT true,
  referrer_student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promo_codes_quota CHECK (quota_total IS NULL OR quota_used <= quota_total),
  CONSTRAINT promo_codes_range CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS promo_codes_code_lower_idx ON public.promo_codes (lower(code));
CREATE INDEX IF NOT EXISTS promo_codes_discount_idx ON public.promo_codes (discount_id);

CREATE TABLE IF NOT EXISTS public.discount_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE RESTRICT,
  promo_code_id uuid REFERENCES public.promo_codes(id) ON DELETE SET NULL,
  application_kind text NOT NULL CHECK (application_kind IN ('automatic', 'promo_code', 'manual')),
  approval_status text NOT NULL DEFAULT 'not_required'
    CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  base_amount numeric(14, 2) NOT NULL DEFAULT 0,
  amount_off numeric(14, 2) NOT NULL DEFAULT 0,
  benefit_type text NOT NULL,
  benefit_value numeric(14, 2) NOT NULL,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS discount_applications_invoice_idx ON public.discount_applications (invoice_id);

CREATE TABLE IF NOT EXISTS public.promo_code_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id) ON DELETE RESTRICT,
  discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'consumed' CHECK (status IN ('consumed', 'released')),
  amount_applied numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  CONSTRAINT promo_code_redemptions_invoice_unique UNIQUE (invoice_id)
);

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS discount_id uuid REFERENCES public.discounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS promo_code_id uuid REFERENCES public.promo_codes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_name_snapshot text,
  ADD COLUMN IF NOT EXISTS discount_approval_status text
    CHECK (discount_approval_status IS NULL OR discount_approval_status IN ('not_required', 'pending', 'approved', 'rejected'));

CREATE INDEX IF NOT EXISTS discounts_status_idx ON public.discounts (status, apply_mode);
CREATE INDEX IF NOT EXISTS discount_targets_discount_idx ON public.discount_targets (discount_id);
CREATE INDEX IF NOT EXISTS discount_conditions_discount_idx ON public.discount_conditions (discount_id);

ALTER TABLE public.discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_code_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage discounts" ON public.discounts;
CREATE POLICY "Staff can manage discounts"
  ON public.discounts FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage discount targets" ON public.discount_targets;
CREATE POLICY "Staff can manage discount targets"
  ON public.discount_targets FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage discount conditions" ON public.discount_conditions;
CREATE POLICY "Staff can manage discount conditions"
  ON public.discount_conditions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage promo codes" ON public.promo_codes;
CREATE POLICY "Staff can manage promo codes"
  ON public.promo_codes FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage discount applications" ON public.discount_applications;
CREATE POLICY "Staff can manage discount applications"
  ON public.discount_applications FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage promo redemptions" ON public.promo_code_redemptions;
CREATE POLICY "Staff can manage promo redemptions"
  ON public.promo_code_redemptions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.discounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.discount_targets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.discount_conditions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.promo_codes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.discount_applications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.promo_code_redemptions TO authenticated;

-- Satu transaksi: tandai lunas + kurangi kuota. Aman dari race (kuota sisa 1).
CREATE OR REPLACE FUNCTION public.finalize_invoice_payment(
  p_invoice_id uuid,
  p_payment_method text,
  p_paid_date date
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inv public.invoices%ROWTYPE;
  code_id uuid;
  disc_id uuid;
  amt numeric;
  stu uuid;
BEGIN
  IF NOT public.is_staff_user() THEN
    RAISE EXCEPTION 'Tidak diizinkan';
  END IF;

  SELECT * INTO inv FROM public.invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice tidak ditemukan';
  END IF;
  IF inv.status = 'paid' THEN
    RETURN jsonb_build_object('ok', true, 'already_paid', true);
  END IF;

  code_id := inv.promo_code_id;
  disc_id := inv.discount_id;
  amt := COALESCE(inv.discount_amount, 0);
  stu := inv.student_id;

  IF code_id IS NOT NULL THEN
    UPDATE public.promo_codes
    SET quota_used = quota_used + 1, updated_at = now()
    WHERE id = code_id
      AND is_active
      AND (quota_total IS NULL OR quota_used < quota_total);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kuota promo habis atau kode tidak aktif';
    END IF;

    INSERT INTO public.promo_code_redemptions (
      promo_code_id, discount_id, invoice_id, student_id, status, amount_applied
    )
    VALUES (
      code_id,
      COALESCE(disc_id, (SELECT discount_id FROM public.promo_codes WHERE id = code_id)),
      p_invoice_id,
      stu,
      'consumed',
      amt
    )
    ON CONFLICT (invoice_id) DO UPDATE
      SET status = 'consumed', released_at = NULL, amount_applied = EXCLUDED.amount_applied;
  END IF;

  UPDATE public.invoices
  SET
    status = 'paid',
    paid_amount = total_amount,
    payment_method = p_payment_method,
    paid_date = p_paid_date,
    updated_at = now()
  WHERE id = p_invoice_id;

  RETURN jsonb_build_object('ok', true, 'already_paid', false);
END;
$$;

-- Kembalikan kuota jika pembayaran dibatalkan.
CREATE OR REPLACE FUNCTION public.release_promo_quota(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  red public.promo_code_redemptions%ROWTYPE;
BEGIN
  IF NOT public.is_staff_user() THEN
    RAISE EXCEPTION 'Tidak diizinkan';
  END IF;

  SELECT * INTO red FROM public.promo_code_redemptions WHERE invoice_id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR red.status <> 'consumed' THEN
    RETURN jsonb_build_object('ok', true, 'released', false);
  END IF;

  UPDATE public.promo_codes
  SET quota_used = GREATEST(quota_used - 1, 0), updated_at = now()
  WHERE id = red.promo_code_id;

  UPDATE public.promo_code_redemptions
  SET status = 'released', released_at = now()
  WHERE id = red.id;

  RETURN jsonb_build_object('ok', true, 'released', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.finalize_invoice_payment(uuid, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_promo_quota(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
