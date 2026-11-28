-- Paket, Harga & Perubahan Harga
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /billing/paket-harga.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, invoice lama,
-- invoice items, rooms, atau cabang yang sudah ada.
--
-- Prinsip harga:
--   Harga paket/membership TIDAK disimpan sebagai satu angka.
--   Harga adalah versi per (paket, cabang) dengan tanggal efektif.
--   Saat beli/invoice, sistem memilih versi dengan effective_from terbaru
--   yang sudah lewat/hari ini, lalu menyimpan snapshot di invoice.
--   Tagihan yang sudah terbit tidak ikut berubah.
--   Saldo paket yang sudah dibeli tidak ikut berubah.
--
-- Saldo kedaluwarsa:
--   Sisa kredit tetap tercatat (audit), status = expired, tidak dapat dipakai.
--   Tidak dihapus dan tidak diuangkan kembali.
--
-- Approval:
--   Modul Aturan Approval belum ada. Versi harga langsung berstatus approved.
--   Kolom approval_status disiapkan agar alur approval bisa dipasang nanti.

CREATE OR REPLACE FUNCTION public.biz_today()
RETURNS date
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date;
$$;

CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'class_package'
    CHECK (kind IN ('class_package', 'membership_fee')),
  credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0),
  validity_days integer CHECK (validity_days IS NULL OR validity_days > 0),
  sale_start date,
  sale_end date,
  is_active boolean NOT NULL DEFAULT true,
  linked_membership_package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT packages_sale_range CHECK (
    sale_start IS NULL OR sale_end IS NULL OR sale_end >= sale_start
  )
);

CREATE TABLE IF NOT EXISTS public.package_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT package_programs_unique UNIQUE (package_id, room_id)
);

CREATE TABLE IF NOT EXISTS public.package_price_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'IDR',
  effective_from date NOT NULL,
  notes text,
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approval_status text NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('draft', 'pending_approval', 'approved', 'rejected')),
  approved_at timestamptz DEFAULT now(),
  approved_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS package_price_versions_active_unique
  ON public.package_price_versions (package_id, branch_id, effective_from)
  WHERE cancelled_at IS NULL;

CREATE INDEX IF NOT EXISTS package_price_versions_lookup_idx
  ON public.package_price_versions (package_id, branch_id, effective_from DESC);

CREATE TABLE IF NOT EXISTS public.package_price_change_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  price_version_id uuid REFERENCES public.package_price_versions(id) ON DELETE SET NULL,
  old_amount numeric(12,2),
  new_amount numeric(12,2),
  effective_from date,
  action text NOT NULL CHECK (action IN ('scheduled', 'cancelled', 'broadcast')),
  changed_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE TABLE IF NOT EXISTS public.package_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  purchased_at date NOT NULL DEFAULT public.biz_today(),
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  total_amount numeric(12,2) NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.package_purchase_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.package_purchases(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE RESTRICT,
  line_kind text NOT NULL CHECK (line_kind IN ('package', 'membership_fee')),
  name_snapshot text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL,
  total_price numeric(12,2) NOT NULL,
  credits_granted integer NOT NULL DEFAULT 0,
  validity_days_snapshot integer,
  price_version_id uuid REFERENCES public.package_price_versions(id) ON DELETE SET NULL,
  effective_from_snapshot date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_package_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  purchase_id uuid REFERENCES public.package_purchases(id) ON DELETE SET NULL,
  purchase_line_id uuid REFERENCES public.package_purchase_lines(id) ON DELETE SET NULL,
  credits_granted integer NOT NULL DEFAULT 0,
  remaining_credits integer NOT NULL DEFAULT 0,
  unit_price_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  price_version_id uuid REFERENCES public.package_price_versions(id) ON DELETE SET NULL,
  purchased_at date NOT NULL,
  expires_at date,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'depleted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.price_change_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_version_id uuid REFERENCES public.package_price_versions(id) ON DELETE SET NULL,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  message text NOT NULL,
  recipient_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
  previewed_at timestamptz,
  sent_at timestamptz,
  sent_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.price_change_broadcast_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  broadcast_id uuid NOT NULL REFERENCES public.price_change_broadcasts(id) ON DELETE CASCADE,
  parent_detail_id uuid REFERENCES public.parent_details(id) ON DELETE SET NULL,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  parent_name text NOT NULL,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Snapshot nama baris invoice untuk paket/membership (aditif, invoice lama tidak diubah).
ALTER TABLE public.invoice_line_items
  ALTER COLUMN invoice_item_id DROP NOT NULL;

ALTER TABLE public.invoice_line_items
  ADD COLUMN IF NOT EXISTS name_snapshot text;

ALTER TABLE public.invoice_line_items
  ADD COLUMN IF NOT EXISTS line_kind text NOT NULL DEFAULT 'catalog';

ALTER TABLE public.invoice_line_items
  ADD COLUMN IF NOT EXISTS package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL;

ALTER TABLE public.invoice_line_items
  ADD COLUMN IF NOT EXISTS price_version_id uuid REFERENCES public.package_price_versions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS package_programs_package_id_idx ON public.package_programs (package_id);
CREATE INDEX IF NOT EXISTS package_purchases_student_id_idx ON public.package_purchases (student_id);
CREATE INDEX IF NOT EXISTS package_purchase_lines_purchase_id_idx ON public.package_purchase_lines (purchase_id);
CREATE INDEX IF NOT EXISTS student_package_balances_student_idx ON public.student_package_balances (student_id, status);
CREATE INDEX IF NOT EXISTS student_package_balances_pkg_branch_idx ON public.student_package_balances (package_id, branch_id, status);
CREATE INDEX IF NOT EXISTS package_price_change_log_pkg_idx ON public.package_price_change_log (package_id, changed_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_retroactive_price_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.effective_from < public.biz_today() THEN
    RAISE EXCEPTION 'Perubahan harga tidak boleh diberlakukan surut';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS package_price_versions_no_retro ON public.package_price_versions;
CREATE TRIGGER package_price_versions_no_retro
  BEFORE INSERT ON public.package_price_versions
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_retroactive_price_version();

CREATE OR REPLACE FUNCTION public.expire_student_package_balances()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.student_package_balances
  SET status = 'expired', updated_at = now()
  WHERE status = 'active'
    AND expires_at IS NOT NULL
    AND expires_at < public.biz_today()
    AND remaining_credits > 0;

  UPDATE public.student_package_balances
  SET status = 'depleted', updated_at = now()
  WHERE status = 'active'
    AND remaining_credits <= 0;
END;
$$;

ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_price_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_price_change_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_purchase_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_package_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_change_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_change_broadcast_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage packages" ON public.packages;
CREATE POLICY "Staff can manage packages"
  ON public.packages FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage package programs" ON public.package_programs;
CREATE POLICY "Staff can manage package programs"
  ON public.package_programs FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage package price versions" ON public.package_price_versions;
CREATE POLICY "Staff can manage package price versions"
  ON public.package_price_versions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage package price change log" ON public.package_price_change_log;
CREATE POLICY "Staff can manage package price change log"
  ON public.package_price_change_log FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage package purchases" ON public.package_purchases;
CREATE POLICY "Staff can manage package purchases"
  ON public.package_purchases FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage package purchase lines" ON public.package_purchase_lines;
CREATE POLICY "Staff can manage package purchase lines"
  ON public.package_purchase_lines FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage student package balances" ON public.student_package_balances;
CREATE POLICY "Staff can manage student package balances"
  ON public.student_package_balances FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage price change broadcasts" ON public.price_change_broadcasts;
CREATE POLICY "Staff can manage price change broadcasts"
  ON public.price_change_broadcasts FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage price change broadcast recipients" ON public.price_change_broadcast_recipients;
CREATE POLICY "Staff can manage price change broadcast recipients"
  ON public.price_change_broadcast_recipients FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.packages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_price_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_price_change_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_purchases TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.package_purchase_lines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_package_balances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.price_change_broadcasts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.price_change_broadcast_recipients TO authenticated;
GRANT EXECUTE ON FUNCTION public.biz_today() TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_student_package_balances() TO authenticated;

NOTIFY pgrst, 'reload schema';
