-- Parent App: report dari coach (Observasi Coach) untuk tab Report.
-- Sumber: coach_reports + coach_report_sections, nilai skill dari coach_assessments + coach_assessment_items,
-- kehadiran dari attendance_records. Read-only: tidak mengubah/menghapus tabel, data, atau policy apa pun.
-- Jalankan sekali di Supabase SQL Editor (butuh parent_app_dashboard_live.sql dan
-- parent_app_session_class_fix.sql sudah dijalankan). Hanya report untuk kelas anak sekarang yang tampil.
-- Aman dijalankan ulang (CREATE OR REPLACE).
--
-- UJI COBA: sementara TANPA filter status/tanggal terbit (draft, pending_approval, approved, sent semua tampil)
-- supaya report bisa dilihat. Sebelum rilis, aktifkan kembali baris:
--   AND r.status IN ('approved', 'sent')   -- dan, bila perlu, AND (t.report_day IS NULL OR t.report_day <= CURRENT_DATE)

CREATE OR REPLACE FUNCTION public.parent_app_list_coach_reports(
  p_parent_id uuid, p_parent_code text, p_student_id uuid
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  rows jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;

  SELECT coalesce(jsonb_agg(item ORDER BY item->>'created_at' DESC), '[]'::jsonb) INTO rows
  FROM (
    SELECT jsonb_build_object(
      'id', r.id,
      'student_id', r.student_id,
      'kind', r.kind,
      'status', r.status,
      'term_name', t.name,
      'term_start', t.start_date,
      'term_end', t.end_date,
      'report_day', t.report_day,
      'level_name', cl.name,
      'program_name', cp.name,
      'student_name', sd.student_name,
      'student_dob', sd.date_of_birth,
      'author_name', st.name,
      'approved_at', r.approved_at,
      'sent_at', r.sent_at,
      'created_at', r.created_at,
      'sections', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'name', s.name, 'body', s.body, 'has_data', s.has_data
        ) ORDER BY s.sort_order, s.name)
        FROM public.coach_report_sections s
        WHERE s.report_id = r.id
      ), '[]'::jsonb),
      'attendance', (
        SELECT jsonb_build_object(
          'present', count(*) FILTER (WHERE ar.status = 'present'),
          'total', count(*)
        )
        FROM public.attendance_records ar
        WHERE ar.student_id = r.student_id
          AND (t.start_date IS NULL OR ar.date >= t.start_date)
          AND (t.end_date IS NULL OR ar.date <= t.end_date)
          AND ar.date <= (r.created_at AT TIME ZONE 'Asia/Jakarta')::date
      ),
      'assessment_mode', a.mode,
      'assessed_on', a.assessed_on,
      'items', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'key', i.item_key, 'name', i.item_name, 'raw_value', i.raw_value, 'result', i.result
        ) ORDER BY i.item_name)
        FROM public.coach_assessment_items i
        WHERE i.assessment_id = a.id
      ), '[]'::jsonb),
      'prev_items', CASE WHEN r.kind = 'term' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'key', pi.item_key, 'name', pi.item_name, 'raw_value', pi.raw_value, 'result', pi.result
        ))
        FROM public.coach_assessment_items pi
        WHERE pi.assessment_id = pa.id
      ), '[]'::jsonb) ELSE '[]'::jsonb END
    ) AS item
    FROM public.coach_reports r
    LEFT JOIN public.academic_terms t ON t.id = r.term_id
    LEFT JOIN public.students sd ON sd.id = r.student_id
    LEFT JOIN public.staff st ON st.id = r.author_staff_id
    -- asesmen anak ini, jenis sama, DAN level/kelas yang sama dengan report (tidak mencampur kelas lain)
    LEFT JOIN LATERAL (
      SELECT ca.* FROM public.coach_assessments ca
      WHERE ca.student_id = r.student_id AND ca.kind = r.kind
        AND (r.level_id IS NULL OR ca.level_id = r.level_id)
      ORDER BY
        (ca.status = 'saved') DESC,
        (t.start_date IS NOT NULL AND ca.assessed_on BETWEEN t.start_date AND t.end_date) DESC,
        -- report tanpa level: pilih asesmen yang tanggalnya paling dekat dengan report (bukan sekadar terbaru),
        -- supaya tidak terambil asesmen program lain. Report dengan level tidak terpengaruh (key ini NULL).
        CASE WHEN r.level_id IS NULL
          THEN abs(ca.assessed_on - (r.created_at AT TIME ZONE 'Asia/Jakarta')::date)
        END ASC NULLS LAST,
        ca.assessed_on DESC, ca.created_at DESC
      LIMIT 1
    ) a ON true
    -- pembanding untuk report term: asesmen trial terbaru anak ini di level yang sama
    LEFT JOIN LATERAL (
      SELECT pt.id FROM public.coach_assessments pt
      WHERE pt.student_id = r.student_id AND pt.kind = 'trial' AND r.kind = 'term'
        AND (COALESCE(r.level_id, a.level_id) IS NULL OR pt.level_id = COALESCE(r.level_id, a.level_id))
      ORDER BY pt.assessed_on DESC, pt.created_at DESC
      LIMIT 1
    ) pa ON true
    -- kelas report: level di report; bila kosong, level dari asesmen yang dipakai report
    LEFT JOIN public.curriculum_levels cl ON cl.id = COALESCE(r.level_id, a.level_id)
    LEFT JOIN public.curriculum_programs cp ON cp.id = cl.program_id
    WHERE r.student_id = p_student_id
      -- hanya report untuk kelas anak sekarang (lihat parent_app_session_class_fix.sql)
      AND (cl.id IS NULL OR cl.id = ANY (public.parent_app_student_level_ids(p_student_id)))
  ) x;

  RETURN jsonb_build_object('reports', rows);
END;
$$;

GRANT EXECUTE ON FUNCTION public.parent_app_list_coach_reports(uuid, text, uuid) TO anon, authenticated;
