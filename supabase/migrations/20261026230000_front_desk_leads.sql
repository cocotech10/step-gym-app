-- Front Desk Leads (pipeline Inquiry → Member / Tidak lanjut)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /front-desk/leads.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, invoice, lesson plan, cabang, atau tabel lain.

CREATE TABLE IF NOT EXISTS public.front_desk_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_name text NOT NULL,
  whatsapp text,
  email text,
  source_channel text NOT NULL,
  cs_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  cs_name text NOT NULL,
  status text NOT NULL DEFAULT 'inquiry'
    CHECK (status IN ('inquiry', 'trial_scheduled', 'trial_attended', 'member', 'not_continuing')),
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT front_desk_leads_contact_required CHECK (
    (whatsapp IS NOT NULL AND btrim(whatsapp) <> '')
    OR (email IS NOT NULL AND btrim(email) <> '')
  )
);

CREATE TABLE IF NOT EXISTS public.front_desk_lead_children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.front_desk_leads(id) ON DELETE CASCADE,
  name text NOT NULL,
  age smallint NOT NULL CHECK (age >= 0 AND age <= 18),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.front_desk_lead_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.front_desk_leads(id) ON DELETE CASCADE,
  contact_name text NOT NULL,
  from_status text
    CHECK (from_status IS NULL OR from_status IN ('inquiry', 'trial_scheduled', 'trial_attended', 'member', 'not_continuing')),
  to_status text NOT NULL
    CHECK (to_status IN ('inquiry', 'trial_scheduled', 'trial_attended', 'member', 'not_continuing')),
  actor_id uuid,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS front_desk_leads_status_sort_idx
  ON public.front_desk_leads (status, sort_order, created_at);
CREATE INDEX IF NOT EXISTS front_desk_lead_children_lead_id_idx
  ON public.front_desk_lead_children (lead_id, sort_order);
CREATE INDEX IF NOT EXISTS front_desk_lead_history_lead_id_idx
  ON public.front_desk_lead_history (lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS front_desk_lead_history_created_at_idx
  ON public.front_desk_lead_history (created_at DESC);

ALTER TABLE public.front_desk_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.front_desk_lead_children ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.front_desk_lead_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage front desk leads" ON public.front_desk_leads;
CREATE POLICY "Staff can manage front desk leads"
  ON public.front_desk_leads FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage front desk lead children" ON public.front_desk_lead_children;
CREATE POLICY "Staff can manage front desk lead children"
  ON public.front_desk_lead_children FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage front desk lead history" ON public.front_desk_lead_history;
CREATE POLICY "Staff can manage front desk lead history"
  ON public.front_desk_lead_history FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.front_desk_leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.front_desk_lead_children TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.front_desk_lead_history TO authenticated;

NOTIFY pgrst, 'reload schema';
