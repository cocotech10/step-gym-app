-- Observasi Coach Ver. 2 — perluasan izin / tukar jadwal.
-- Jalankan di Supabase SQL Editor. Aman dijalankan ulang.
-- Tidak mengubah / menghapus data sesi, observasi, atau assessment yang sudah ada.

ALTER TABLE public.coach_leave_requests
  ADD COLUMN IF NOT EXISTS counterpart_session_id uuid REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL;

ALTER TABLE public.coach_leave_requests
  ADD COLUMN IF NOT EXISTS peer_status text;

UPDATE public.coach_leave_requests
SET peer_status = 'not_required'
WHERE peer_status IS NULL;

ALTER TABLE public.coach_leave_requests
  ALTER COLUMN peer_status SET DEFAULT 'not_required';

ALTER TABLE public.coach_leave_requests
  ALTER COLUMN peer_status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'coach_leave_requests_peer_status_check'
  ) THEN
    ALTER TABLE public.coach_leave_requests
      ADD CONSTRAINT coach_leave_requests_peer_status_check
      CHECK (peer_status IN ('not_required', 'pending_peer', 'accepted', 'rejected'));
  END IF;
END $$;

ALTER TABLE public.coach_leave_requests
  ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS coach_leave_requests_suggested_idx
  ON public.coach_leave_requests (suggested_staff_id, peer_status, created_at DESC);

-- Coach pengganti boleh melihat & menjawab permintaan tukar yang ditujukan kepadanya.
DROP POLICY IF EXISTS "Staff can manage coach leave requests" ON public.coach_leave_requests;
CREATE POLICY "Staff can manage coach leave requests"
  ON public.coach_leave_requests FOR ALL TO authenticated
  USING (
    public.coach_ops_is_head()
    OR staff_id = public.coach_ops_current_staff_id()
    OR suggested_staff_id = public.coach_ops_current_staff_id()
    OR replacement_staff_id = public.coach_ops_current_staff_id()
  )
  WITH CHECK (
    public.coach_ops_is_head()
    OR staff_id = public.coach_ops_current_staff_id()
    OR suggested_staff_id = public.coach_ops_current_staff_id()
    OR replacement_staff_id = public.coach_ops_current_staff_id()
  );

NOTIFY pgrst, 'reload schema';
