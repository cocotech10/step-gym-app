-- Parent App: jadwal sesi mingguan dari program di dalam paket yang sudah dipilih.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak mengubah invoice, paket, siswa, LP, slot, atau sesi yang sudah ada.
--
-- Prasyarat (jika belum):
--   20261027230000_parent_app_family.sql  (parent_app_require_parent)
--   20261027140000_class_teaching_slots.sql
--   20261029080000_parent_app_programs_invoices.sql (opsional, untuk paket)

CREATE TABLE IF NOT EXISTS public.parent_makeup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  slot_id uuid,
  session_id uuid,
  session_date date NOT NULL,
  program_id uuid,
  level_id uuid,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF to_regclass('public.class_teaching_slots') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint WHERE conname = 'parent_makeup_requests_slot_id_fkey'
     ) THEN
    ALTER TABLE public.parent_makeup_requests
      ADD CONSTRAINT parent_makeup_requests_slot_id_fkey
      FOREIGN KEY (slot_id) REFERENCES public.class_teaching_slots(id) ON DELETE SET NULL;
  END IF;
  IF to_regclass('public.coach_class_sessions') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint WHERE conname = 'parent_makeup_requests_session_id_fkey'
     ) THEN
    ALTER TABLE public.parent_makeup_requests
      ADD CONSTRAINT parent_makeup_requests_session_id_fkey
      FOREIGN KEY (session_id) REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS parent_makeup_requests_student_idx
  ON public.parent_makeup_requests (student_id, session_date, status);

CREATE UNIQUE INDEX IF NOT EXISTS parent_makeup_requests_pending_uidx
  ON public.parent_makeup_requests (student_id, session_date, slot_id)
  WHERE status = 'pending' AND slot_id IS NOT NULL;

ALTER TABLE public.parent_makeup_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can read parent makeup requests" ON public.parent_makeup_requests;
CREATE POLICY "Staff can read parent makeup requests"
  ON public.parent_makeup_requests FOR SELECT TO authenticated
  USING (public.is_staff_user());

GRANT SELECT ON TABLE public.parent_makeup_requests TO authenticated;

CREATE OR REPLACE FUNCTION public.parent_app_student_level_ids(p_student_id uuid)
RETURNS uuid[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ids uuid[] := ARRAY[]::uuid[];
BEGIN
  IF to_regclass('public.curriculum_level_enrollments') IS NOT NULL THEN
    SELECT coalesce(array_agg(DISTINCT en.level_id), ARRAY[]::uuid[])
    INTO ids
    FROM public.curriculum_level_enrollments en
    WHERE en.student_id = p_student_id
      AND en.status = 'active';
  END IF;

  IF to_regclass('public.package_program_levels') IS NOT NULL THEN
    SELECT coalesce(ids, ARRAY[]::uuid[]) || coalesce((
      SELECT array_agg(DISTINCT x.level_id)
      FROM (
        SELECT ppl.level_id
        FROM public.student_package_balances b
        JOIN public.package_program_levels ppl ON ppl.package_id = b.package_id
        WHERE b.student_id = p_student_id
        UNION
        SELECT ppl.level_id
        FROM public.package_purchases p
        JOIN public.package_purchase_lines pl ON pl.purchase_id = p.id AND pl.line_kind = 'package'
        JOIN public.package_program_levels ppl ON ppl.package_id = pl.package_id
        WHERE p.student_id = p_student_id
      ) x
    ), ARRAY[]::uuid[])
    INTO ids;
  END IF;

  SELECT coalesce(array_agg(DISTINCT lvl), ARRAY[]::uuid[])
  INTO ids
  FROM unnest(coalesce(ids, ARRAY[]::uuid[])) AS lvl;

  RETURN coalesce(ids, ARRAY[]::uuid[]);
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_list_weekly_sessions(
  p_parent_id uuid,
  p_parent_code text,
  p_week_start date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
  v_monday date;
  kids jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  v_monday := coalesce(
    p_week_start,
    date_trunc('week', (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date)::date
  );

  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RETURN jsonb_build_object(
      'week_start', v_monday,
      'week_end', v_monday + 5,
      'children', '[]'::jsonb
    );
  END IF;

  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb)
  INTO kids
  FROM (
    SELECT jsonb_build_object(
      'id', st.id,
      'student_name', st.student_name,
      'preferred_name', st.preferred_name,
      'sessions', coalesce((
        SELECT jsonb_agg(sesi ORDER BY sesi->>'session_date', sesi->>'start_time')
        FROM (
          SELECT jsonb_build_object(
            'slot_id', s.id,
            'session_id', ccs.id,
            'student_id', st.id,
            'student_name', st.student_name,
            'session_date', (v_monday + (s.day_of_week - 1)),
            'day_of_week', s.day_of_week,
            'day_name', CASE s.day_of_week
              WHEN 1 THEN 'Senin' WHEN 2 THEN 'Selasa' WHEN 3 THEN 'Rabu'
              WHEN 4 THEN 'Kamis' WHEN 5 THEN 'Jumat' WHEN 6 THEN 'Sabtu'
              ELSE 'Hari'
            END,
            'start_time', left(s.start_time, 5),
            'end_time', left(s.end_time, 5),
            'program_id', s.program_id,
            'program_name', cp.name,
            'level_id', s.level_id,
            'level_name', cl.name,
            'room_name', r.name,
            'status', coalesce(ccs.status, 'scheduled'),
            'makeup_status', mr.status
          ) AS sesi
          FROM public.class_teaching_slots s
          JOIN public.curriculum_programs cp ON cp.id = s.program_id
          JOIN public.curriculum_levels cl ON cl.id = s.level_id
          JOIN public.branch_classes bc ON bc.id = s.branch_class_id
          LEFT JOIN public.coach_class_sessions ccs
            ON ccs.slot_id = s.id
           AND ccs.session_date = (v_monday + (s.day_of_week - 1))
          LEFT JOIN public.rooms r ON r.id = coalesce(ccs.room_id, bc.room_id)
          LEFT JOIN public.parent_makeup_requests mr
            ON mr.student_id = st.id
           AND mr.slot_id = s.id
           AND mr.session_date = (v_monday + (s.day_of_week - 1))
           AND mr.status = 'pending'
          WHERE s.is_active
            AND s.level_id = ANY (public.parent_app_student_level_ids(st.id))
            AND (
              st.room_id IS NULL
              OR bc.room_id = st.room_id
              OR NOT EXISTS (
                SELECT 1
                FROM public.class_teaching_slots s2
                JOIN public.branch_classes bc2 ON bc2.id = s2.branch_class_id
                WHERE s2.is_active
                  AND s2.level_id = ANY (public.parent_app_student_level_ids(st.id))
                  AND bc2.room_id = st.room_id
              )
            )
        ) q
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.parent_user_students ln
    JOIN public.students st ON st.id = ln.student_id
    WHERE ln.parent_user_id = parent.id
  ) listed;

  RETURN jsonb_build_object(
    'week_start', v_monday,
    'week_end', v_monday + 5,
    'children', kids
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_session_detail(
  p_parent_id uuid,
  p_parent_code text,
  p_student_id uuid,
  p_slot_id uuid,
  p_session_date date
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
  payload jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;

  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RETURN jsonb_build_object('session', NULL, 'lp', NULL);
  END IF;

  SELECT jsonb_build_object(
    'slot_id', s.id,
    'session_id', ccs.id,
    'student_id', st.id,
    'student_name', st.student_name,
    'session_date', p_session_date,
    'day_of_week', s.day_of_week,
    'day_name', CASE s.day_of_week
      WHEN 1 THEN 'Senin' WHEN 2 THEN 'Selasa' WHEN 3 THEN 'Rabu'
      WHEN 4 THEN 'Kamis' WHEN 5 THEN 'Jumat' WHEN 6 THEN 'Sabtu'
      ELSE 'Hari'
    END,
    'start_time', left(s.start_time, 5),
    'end_time', left(s.end_time, 5),
    'program_id', s.program_id,
    'program_name', cp.name,
    'level_id', s.level_id,
    'level_name', cl.name,
    'room_name', coalesce(r.name, r2.name),
    'status', coalesce(ccs.status, 'scheduled'),
    'cancel_reason', ccs.cancel_reason,
    'makeup_status', mr.status
  )
  INTO payload
  FROM public.class_teaching_slots s
  JOIN public.students st ON st.id = p_student_id
  JOIN public.curriculum_programs cp ON cp.id = s.program_id
  JOIN public.curriculum_levels cl ON cl.id = s.level_id
  JOIN public.branch_classes bc ON bc.id = s.branch_class_id
  LEFT JOIN public.coach_class_sessions ccs
    ON ccs.slot_id = s.id AND ccs.session_date = p_session_date
  LEFT JOIN public.rooms r ON r.id = ccs.room_id
  LEFT JOIN public.rooms r2 ON r2.id = bc.room_id
  LEFT JOIN public.parent_makeup_requests mr
    ON mr.student_id = st.id
   AND mr.slot_id = s.id
   AND mr.session_date = p_session_date
   AND mr.status = 'pending'
  WHERE s.id = p_slot_id
    AND s.level_id = ANY (public.parent_app_student_level_ids(p_student_id));

  IF payload IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak ditemukan untuk program anak ini.';
  END IF;

  RETURN jsonb_build_object(
    'session', payload,
    'lp', CASE
      WHEN to_regclass('public.curriculum_lp_weeks') IS NULL THEN NULL
      ELSE (
        SELECT jsonb_build_object(
          'week_id', w.id,
          'week_index', w.week_index,
          'week_title', nullif(btrim(w.title), ''),
          'monday_date', w.monday_date,
          'slots', coalesce((
            SELECT jsonb_agg(
              jsonb_build_object(
                'slot_key', sl.slot_key,
                'name', sl.name,
                'duration_min', sl.duration_min
              )
              ORDER BY sl.sort_order, sl.slot_key
            )
            FROM public.curriculum_lp_slots sl
            WHERE sl.week_id = w.id
          ), '[]'::jsonb)
        )
        FROM public.curriculum_lp_weeks w
        JOIN public.curriculum_lp_versions v ON v.id = w.version_id AND v.status = 'published'
        WHERE w.id = coalesce(
          (SELECT ccs.lp_week_id
           FROM public.coach_class_sessions ccs
           WHERE ccs.slot_id = p_slot_id AND ccs.session_date = p_session_date
           LIMIT 1),
          (
            SELECT w2.id
            FROM public.class_teaching_slots s
            JOIN public.curriculum_lp lp
              ON lp.program_id = s.program_id
             AND lp.level_id = s.level_id
             AND lp.month = date_trunc('month', p_session_date::timestamp)::date
            JOIN public.curriculum_lp_versions v2
              ON v2.lp_id = lp.id AND v2.status = 'published'
            JOIN public.curriculum_lp_weeks w2 ON w2.version_id = v2.id
            WHERE s.id = p_slot_id
              AND w2.monday_date <= p_session_date
              AND w2.monday_date + 5 >= p_session_date
            ORDER BY v2.effective_from DESC, w2.week_index
            LIMIT 1
          )
        )
      )
    END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_request_makeup(
  p_parent_id uuid,
  p_parent_code text,
  p_student_id uuid,
  p_slot_id uuid,
  p_session_date date,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
  slot public.class_teaching_slots;
  existing public.parent_makeup_requests;
  created public.parent_makeup_requests;
  session_uuid uuid;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RAISE EXCEPTION 'Jadwal sesi belum tersedia.';
  END IF;

  SELECT * INTO slot FROM public.class_teaching_slots WHERE id = p_slot_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sesi tidak ditemukan.';
  END IF;
  IF NOT (slot.level_id = ANY (public.parent_app_student_level_ids(p_student_id))) THEN
    RAISE EXCEPTION 'Program ini tidak ada di paket anak.';
  END IF;

  SELECT id INTO session_uuid
  FROM public.coach_class_sessions
  WHERE slot_id = p_slot_id AND session_date = p_session_date
  LIMIT 1;

  SELECT * INTO existing
  FROM public.parent_makeup_requests
  WHERE student_id = p_student_id
    AND session_date = p_session_date
    AND slot_id = p_slot_id
    AND status = 'pending'
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('id', existing.id, 'status', existing.status, 'already', true);
  END IF;

  INSERT INTO public.parent_makeup_requests (
    parent_user_id, student_id, slot_id, session_id, session_date, program_id, level_id, status, note
  ) VALUES (
    parent.id, p_student_id, p_slot_id, session_uuid, p_session_date, slot.program_id, slot.level_id, 'pending', nullif(btrim(coalesce(p_note, '')), '')
  )
  RETURNING * INTO created;

  RETURN jsonb_build_object('id', created.id, 'status', created.status, 'already', false);
END;
$$;

REVOKE ALL ON FUNCTION public.parent_app_student_level_ids(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_list_weekly_sessions(uuid, text, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_session_detail(uuid, text, uuid, uuid, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_request_makeup(uuid, text, uuid, uuid, date, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.parent_app_list_weekly_sessions(uuid, text, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_session_detail(uuid, text, uuid, uuid, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_request_makeup(uuid, text, uuid, uuid, date, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
