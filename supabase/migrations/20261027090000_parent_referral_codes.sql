-- Kode Referral akun orang tua (Pengguna).
-- Jalankan file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman detail pengguna.
-- Aman dijalankan ulang. Tidak mengubah invoice, paket, atau modul lain.
--
-- Kode diisi otomatis saat akun dibuat. Admin boleh mengubahnya (tetap unik).
-- Saat teman memakai kode ini pada pembayaran pendaftaran, pemilik dan teman
-- masing-masing berhak 1 sesi gratis (dicatat di parent_referral_redemptions).

ALTER TABLE public.parent_users
  ADD COLUMN IF NOT EXISTS referral_code text;

CREATE OR REPLACE FUNCTION public.generate_parent_referral_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i integer;
  pos integer;
BEGIN
  LOOP
    candidate := 'STEP-';
    FOR i IN 1..6 LOOP
      pos := 1 + floor(random() * length(alphabet))::integer;
      candidate := candidate || substr(alphabet, pos, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.parent_users WHERE referral_code = candidate
    );
  END LOOP;
  RETURN candidate;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_users_set_referral_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.referral_code IS NULL OR btrim(NEW.referral_code) = '' THEN
    NEW.referral_code := public.generate_parent_referral_code();
  ELSE
    NEW.referral_code := upper(btrim(NEW.referral_code));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS parent_users_referral_code_trg ON public.parent_users;
CREATE TRIGGER parent_users_referral_code_trg
  BEFORE INSERT OR UPDATE OF referral_code ON public.parent_users
  FOR EACH ROW
  EXECUTE FUNCTION public.parent_users_set_referral_code();

UPDATE public.parent_users
SET referral_code = public.generate_parent_referral_code()
WHERE referral_code IS NULL OR btrim(referral_code) = '';

ALTER TABLE public.parent_users
  ALTER COLUMN referral_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS parent_users_referral_code_idx
  ON public.parent_users (referral_code);

CREATE TABLE IF NOT EXISTS public.parent_referral_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  friend_parent_user_id uuid REFERENCES public.parent_users(id) ON DELETE SET NULL,
  friend_student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  invoice_id uuid,
  referral_code_snapshot text NOT NULL,
  owner_sessions_granted integer NOT NULL DEFAULT 1,
  friend_sessions_granted integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS parent_referral_redemptions_owner_idx
  ON public.parent_referral_redemptions (owner_parent_user_id, created_at DESC);

ALTER TABLE public.parent_referral_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage parent referral redemptions" ON public.parent_referral_redemptions;
CREATE POLICY "Staff can manage parent referral redemptions"
  ON public.parent_referral_redemptions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_referral_redemptions TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_parent_referral_code() TO authenticated;

NOTIFY pgrst, 'reload schema';
