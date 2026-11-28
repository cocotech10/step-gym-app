-- Izinkan CS/staff menyetujui pengajuan makeup Parent App.
-- Jalankan di Supabase SQL Editor → Run.
-- Tidak mengubah data; hanya policy + grant.

DROP POLICY IF EXISTS "Staff can read parent makeup requests" ON public.parent_makeup_requests;
DROP POLICY IF EXISTS "Staff can manage parent makeup requests" ON public.parent_makeup_requests;

CREATE POLICY "Staff can manage parent makeup requests"
  ON public.parent_makeup_requests FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_makeup_requests TO authenticated;

NOTIFY pgrst, 'reload schema';
