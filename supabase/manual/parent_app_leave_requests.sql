-- Parent App: pengajuan izin sesi dari orang tua + status izin di kartu jadwal.
-- Membuat tabel baru parent_leave_requests + RPC tulis, lalu memperbarui
-- parent_app_list_session_board agar tiap sesi membawa leave_status/leave_reason.
-- Tidak mengubah tabel/data lain. Jalankan sekali di Supabase SQL Editor
-- (butuh parent_app_dashboard_live.sql dan parent_app_session_class_fix.sql).
-- Aman dijalankan ulang (CREATE IF NOT EXISTS / CREATE OR REPLACE).
--
-- Data yang disimpan per pengajuan:
--   created_at          = waktu izin diajukan (timestamp)
--   session_date/time   = kapan sesi yang diizinkan
--   program/level/topic = kelas/sesi program yang diikuti
--   reason + note       = alasan izin (+ catatan opsional)
--
-- Status: pending → approved / rejected / cancelled (diubah staff nanti).
-- Staff bisa baca lewat Table Editor / policy authenticated + is_staff_user().

CREATE TABLE IF NOT EXISTS public.parent_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  slot_id uuid,
  session_id uuid,
  session_date date NOT NULL,
  start_time text,
  end_time text,
  program_id uuid,
  program_name text,
  level_id uuid,
  level_name text,
  topic text,
  reason text NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF to_regclass('public.class_teaching_slots') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint WHERE conname = 'parent_leave_requests_slot_id_fkey'
     ) THEN
    ALTER TABLE public.parent_leave_requests
      ADD CONSTRAINT parent_leave_requests_slot_id_fkey
      FOREIGN KEY (slot_id) REFERENCES public.class_teaching_slots(id) ON DELETE SET NULL;
  END IF;
  IF to_regclass('public.coach_class_sessions') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint WHERE conname = 'parent_leave_requests_session_id_fkey'
     ) THEN
    ALTER TABLE public.parent_leave_requests
      ADD CONSTRAINT parent_leave_requests_session_id_fkey
      FOREIGN KEY (session_id) REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS parent_leave_requests_student_idx
  ON public.parent_leave_requests (student_id, session_date, status);

CREATE INDEX IF NOT EXISTS parent_leave_requests_parent_idx
  ON public.parent_leave_requests (parent_user_id, created_at DESC);

-- Satu pengajuan pending per anak + slot + tanggal
CREATE UNIQUE INDEX IF NOT EXISTS parent_leave_requests_pending_uidx
  ON public.parent_leave_requests (student_id, session_date, slot_id)
  WHERE status = 'pending' AND slot_id IS NOT NULL;

ALTER TABLE public.parent_leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can read parent leave requests" ON public.parent_leave_requests;
CREATE POLICY "Staff can read parent leave requests"
  ON public.parent_leave_requests FOR SELECT TO authenticated
  USING (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage parent leave requests" ON public.parent_leave_requests;
CREATE POLICY "Staff can manage parent leave requests"
  ON public.parent_leave_requests FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, UPDATE ON TABLE public.parent_leave_requests TO authenticated;

CREATE OR REPLACE FUNCTION public.parent_app_request_leave(
  p_parent_id uuid,
  p_parent_code text,
  p_student_id uuid,
  p_slot_id uuid,
  p_session_date date,
  p_reason text,
  p_note text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  slot public.class_teaching_slots;
  existing public.parent_leave_requests;
  created public.parent_leave_requests;
  session_uuid uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_program_name text;
  v_level_name text;
  v_topic text;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  IF v_reason = '' THEN
    RAISE EXCEPTION 'Alasan izin wajib diisi.';
  END IF;
  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RAISE EXCEPTION 'Jadwal sesi belum tersedia.';
  END IF;

  SELECT * INTO slot FROM public.class_teaching_slots WHERE id = p_slot_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sesi tidak ditemukan.'; END IF;
  IF NOT (slot.level_id = ANY (public.parent_app_student_level_ids(p_student_id))) THEN
    RAISE EXCEPTION 'Sesi ini bukan program kelas anak.';
  END IF;

  SELECT cp.name, cl.name INTO v_program_name, v_level_name
  FROM public.curriculum_programs cp
  JOIN public.curriculum_levels cl ON cl.id = slot.level_id
  WHERE cp.id = slot.program_id;

  SELECT id INTO session_uuid
  FROM public.coach_class_sessions
  WHERE slot_id = p_slot_id AND session_date = p_session_date
  LIMIT 1;

  -- skill fokus / judul minggu LP bila ada (sama seperti session board)
  SELECT coalesce(sk.name, nullif(btrim(w.title), ''), cl.name) INTO v_topic
  FROM public.curriculum_levels cl
  LEFT JOIN LATERAL (
    SELECT wk.id, wk.title
    FROM public.curriculum_lp lp
    JOIN LATERAL (
      SELECT v.id FROM public.curriculum_lp_versions v
      WHERE v.lp_id = lp.id AND v.status = 'published'
      ORDER BY v.effective_from DESC
      LIMIT 1
    ) ver ON true
    JOIN public.curriculum_lp_weeks wk ON wk.version_id = ver.id AND wk.monday_date IS NOT NULL
    WHERE lp.program_id = slot.program_id AND lp.level_id = slot.level_id
      AND lp.month IN (date_trunc('month', p_session_date)::date, date_trunc('month', p_session_date - 7)::date)
    ORDER BY
      (wk.monday_date = date_trunc('week', p_session_date)::date) DESC,
      (p_session_date BETWEEN wk.monday_date AND wk.monday_date + 6) DESC,
      (wk.monday_date <= p_session_date) DESC,
      CASE WHEN wk.monday_date <= p_session_date THEN wk.monday_date END DESC NULLS LAST,
      wk.week_index DESC
    LIMIT 1
  ) w ON true
  LEFT JOIN LATERAL (
    SELECT coalesce(nullif(btrim(av.name), ''), nullif(btrim(sl.name), '')) AS name
    FROM public.curriculum_lp_slots sl
    LEFT JOIN LATERAL (
      SELECT lav.name FROM public.library_activity_versions lav
      WHERE lav.activity_id = sl.activity_id
      ORDER BY lav.version_no DESC
      LIMIT 1
    ) av ON true
    WHERE sl.week_id = w.id AND sl.slot_key = 'skill'
    ORDER BY sl.sort_order
    LIMIT 1
  ) sk ON true
  WHERE cl.id = slot.level_id;

  -- Blokir jika sudah pending atau approved untuk sesi yang sama (boleh ajukan ulang hanya jika ditolak/dibatalkan).
  SELECT * INTO existing
  FROM public.parent_leave_requests
  WHERE student_id = p_student_id
    AND session_date = p_session_date
    AND slot_id = p_slot_id
    AND status IN ('pending', 'approved')
  ORDER BY created_at DESC
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'id', existing.id,
      'status', existing.status,
      'already', true,
      'created_at', existing.created_at
    );
  END IF;

  INSERT INTO public.parent_leave_requests (
    parent_user_id, student_id, slot_id, session_id,
    session_date, start_time, end_time,
    program_id, program_name, level_id, level_name, topic,
    reason, note, status
  ) VALUES (
    parent.id, p_student_id, p_slot_id, session_uuid,
    p_session_date, left(slot.start_time, 5), left(slot.end_time, 5),
    slot.program_id, v_program_name, slot.level_id, v_level_name, v_topic,
    v_reason, v_note, 'pending'
  ) RETURNING * INTO created;

  RETURN jsonb_build_object(
    'id', created.id,
    'status', created.status,
    'already', false,
    'created_at', created.created_at,
    'reason', created.reason,
    'session_date', created.session_date,
    'program_name', created.program_name,
    'level_name', created.level_name,
    'topic', created.topic
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.parent_app_request_leave(uuid, text, uuid, uuid, date, text, text) TO anon, authenticated;

-- Status izin per sesi di daftar jadwal (bagian ini mengganti parent_app_list_session_board).
CREATE OR REPLACE FUNCTION public.parent_app_list_session_board(
  p_parent_id uuid, p_parent_code text, p_student_id uuid,
  p_from date DEFAULT NULL, p_to date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  v_from date := coalesce(p_from, (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date - 45);
  v_to date := coalesce(p_to, (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date + 45);
  rows jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RETURN jsonb_build_object('sessions', '[]'::jsonb);
  END IF;

  SELECT coalesce(jsonb_agg(sesi ORDER BY sesi->>'session_date', sesi->>'start_time'), '[]'::jsonb) INTO rows
  FROM (
    SELECT jsonb_build_object(
      'slot_id', s.id,
      'session_id', ccs.id,
      'student_id', p_student_id,
      'session_date', d.dt,
      'day_of_week', s.day_of_week,
      'day_name', CASE s.day_of_week
        WHEN 1 THEN 'Senin' WHEN 2 THEN 'Selasa' WHEN 3 THEN 'Rabu'
        WHEN 4 THEN 'Kamis' WHEN 5 THEN 'Jumat' WHEN 6 THEN 'Sabtu' ELSE 'Minggu' END,
      'start_time', left(s.start_time, 5),
      'end_time', left(s.end_time, 5),
      'program_id', s.program_id,
      'program_name', cp.name,
      'level_id', s.level_id,
      'level_name', cl.name,
      'room_name', coalesce(r.name, r2.name),
      'status', coalesce(ccs.status, 'scheduled'),
      'topic', coalesce(nullif(btrim(w.title), ''), cl.name),
      'skill_focus', coalesce(sk.name, nullif(btrim(w.title), '')),
      'attendance_status', ar.status,
      'makeup_status', mr.status,
      'leave_status', lv.status,
      'leave_reason', lv.reason,
      'rating', CASE WHEN rt.id IS NULL THEN NULL ELSE jsonb_build_object(
        'session_stars', rt.session_stars, 'coach_stars', rt.coach_stars, 'comment', rt.comment
      ) END
    ) AS sesi
    FROM generate_series(v_from, v_to, interval '1 day') AS g(dt)
    CROSS JOIN LATERAL (SELECT g.dt::date AS dt) d
    JOIN public.class_teaching_slots s
      ON s.is_active
     AND s.day_of_week = ((extract(isodow FROM d.dt))::int)
     AND s.level_id = ANY (public.parent_app_student_level_ids(p_student_id))
    JOIN public.curriculum_programs cp ON cp.id = s.program_id
    JOIN public.curriculum_levels cl ON cl.id = s.level_id
    JOIN public.branch_classes bc ON bc.id = s.branch_class_id
    LEFT JOIN public.coach_class_sessions ccs ON ccs.slot_id = s.id AND ccs.session_date = d.dt
    LEFT JOIN public.rooms r ON r.id = ccs.room_id
    LEFT JOIN public.rooms r2 ON r2.id = bc.room_id
    LEFT JOIN public.attendance_records ar ON ar.student_id = p_student_id AND ar.date = d.dt
    LEFT JOIN public.parent_makeup_requests mr
      ON mr.student_id = p_student_id AND mr.slot_id = s.id AND mr.session_date = d.dt AND mr.status = 'pending'
    LEFT JOIN LATERAL (
      SELECT lr.status, lr.reason
      FROM public.parent_leave_requests lr
      WHERE lr.student_id = p_student_id AND lr.slot_id = s.id AND lr.session_date = d.dt
        AND lr.status IN ('pending', 'approved', 'rejected')
      ORDER BY lr.created_at DESC
      LIMIT 1
    ) lv ON true
    LEFT JOIN public.parent_session_ratings rt
      ON rt.student_id = p_student_id AND rt.session_date = d.dt AND rt.slot_id = s.id
    -- minggu lesson plan terbit untuk program+level+tanggal (bulan sesi, atau bulan seminggu sebelumnya)
    LEFT JOIN LATERAL (
      SELECT wk.id
      FROM public.curriculum_lp lp
      JOIN LATERAL (
        SELECT v.id FROM public.curriculum_lp_versions v
        WHERE v.lp_id = lp.id AND v.status = 'published'
        ORDER BY v.effective_from DESC
        LIMIT 1
      ) ver ON true
      JOIN public.curriculum_lp_weeks wk ON wk.version_id = ver.id AND wk.monday_date IS NOT NULL
      WHERE lp.program_id = s.program_id AND lp.level_id = s.level_id
        AND lp.month IN (date_trunc('month', d.dt)::date, date_trunc('month', d.dt - 7)::date)
      ORDER BY
        (wk.monday_date = date_trunc('week', d.dt)::date) DESC,
        (d.dt BETWEEN wk.monday_date AND wk.monday_date + 6) DESC,
        (wk.monday_date <= d.dt) DESC,
        CASE WHEN wk.monday_date <= d.dt THEN wk.monday_date END DESC NULLS LAST,
        wk.week_index DESC
      LIMIT 1
    ) lw ON true
    LEFT JOIN public.curriculum_lp_weeks w ON w.id = coalesce(lw.id, ccs.lp_week_id)
    -- skill utama = slot 'skill' minggu itu (nama aktivitas versi terbaru, atau nama slot)
    LEFT JOIN LATERAL (
      SELECT coalesce(nullif(btrim(av.name), ''), nullif(btrim(sl.name), '')) AS name
      FROM public.curriculum_lp_slots sl
      LEFT JOIN LATERAL (
        SELECT lav.name FROM public.library_activity_versions lav
        WHERE lav.activity_id = sl.activity_id
        ORDER BY lav.version_no DESC
        LIMIT 1
      ) av ON true
      WHERE sl.week_id = w.id AND sl.slot_key = 'skill'
      ORDER BY sl.sort_order
      LIMIT 1
    ) sk ON true
  ) q;

  RETURN jsonb_build_object('from', v_from, 'to', v_to, 'sessions', rows);
END;
$$;

GRANT EXECUTE ON FUNCTION public.parent_app_list_session_board(uuid, text, uuid, date, date) TO anon, authenticated;
