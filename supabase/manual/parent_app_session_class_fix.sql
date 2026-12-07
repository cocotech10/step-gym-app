-- Parent App: perbaikan data sesi program anak + skill utama sesi.
-- Jalankan sekali di Supabase SQL Editor SETELAH parent_app_dashboard_live.sql.
-- Aman dijalankan ulang (CREATE OR REPLACE). Tidak membuat/mengubah/menghapus tabel atau data apa pun;
-- hanya mengganti 2 fungsi baca milik Parent App.
--
-- 1) parent_app_student_level_ids
--    Sebelumnya: gabungan level enrollment aktif + SEMUA level dari paket yang pernah dibeli anak,
--    sehingga anak ikut mendapat slot kelas lain (mis. Teen MSP padahal di Baby 1).
--    Sekarang: kelas = curriculum_level_enrollments status 'active'; bila belum ada, program dari paket
--    anak yang masih aktif (status 'active' dan belum kedaluwarsa). Paket lama/habis tidak dipakai.
--    Anak tanpa keduanya tidak mendapat jadwal sama sekali, supaya jadwal kelas lain tidak muncul.
--    Fungsi ini juga dipakai parent_app_coach_reports.sql untuk menyaring report sesuai kelas anak.
--    Dipakai oleh: parent_app_list_session_board, parent_app_list_weekly_sessions, validasi makeup.
--
-- 2) parent_app_list_session_board
--    Menambah 'skill_focus' = skill utama sesi dari lesson plan terbit (slot 'skill') untuk program,
--    level, dan minggu tanggal sesi (logika sama dengan resep sesi di aplikasi coach).
--    'topic' kini juga memakai minggu lesson plan terbit yang sesuai tanggal (fallback: minggu yang
--    tertaut di sesi coach, lalu nama level).
--
-- Cek data anak (opsional, ganti nama):
--   SELECT st.student_name, cp.name AS program, cl.name AS level, en.status
--   FROM curriculum_level_enrollments en
--   JOIN students st ON st.id = en.student_id
--   JOIN curriculum_levels cl ON cl.id = en.level_id
--   JOIN curriculum_programs cp ON cp.id = cl.program_id
--   WHERE st.student_name ILIKE '%tony%';

CREATE OR REPLACE FUNCTION public.parent_app_student_level_ids(p_student_id uuid)
RETURNS uuid[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ids uuid[] := ARRAY[]::uuid[];
BEGIN
  IF to_regclass('public.curriculum_level_enrollments') IS NOT NULL THEN
    SELECT coalesce(array_agg(DISTINCT en.level_id), ARRAY[]::uuid[]) INTO ids
    FROM public.curriculum_level_enrollments en
    WHERE en.student_id = p_student_id AND en.status = 'active';
  END IF;
  -- Belum ada enrollment aktif: program dari paket anak yang MASIH AKTIF (bukan semua paket lama).
  IF coalesce(array_length(ids, 1), 0) = 0 AND to_regclass('public.package_program_levels') IS NOT NULL THEN
    SELECT coalesce(array_agg(DISTINCT ppl.level_id), ARRAY[]::uuid[]) INTO ids
    FROM public.student_package_balances b
    JOIN public.package_program_levels ppl ON ppl.package_id = b.package_id
    WHERE b.student_id = p_student_id
      AND b.status = 'active'
      AND (b.expires_at IS NULL OR b.expires_at >= (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date);
  END IF;
  RETURN coalesce(ids, ARRAY[]::uuid[]);
END;
$$;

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
