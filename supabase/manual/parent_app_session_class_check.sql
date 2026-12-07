-- CEK SAJA (read-only, hanya SELECT). Tidak mengubah data apa pun.
-- Jalankan di Supabase SQL Editor, lalu kirim hasilnya (1 baris per anak) untuk dicek.
-- Ganti nama di baris WHERE bila perlu.
SELECT
  st.student_name,
  st.preferred_name,
  -- semua enrollment kelas anak (aktif maupun tidak)
  (SELECT json_agg(json_build_object('program', cp.name, 'level', cl.name, 'status', en.status))
     FROM public.curriculum_level_enrollments en
     JOIN public.curriculum_levels cl ON cl.id = en.level_id
     JOIN public.curriculum_programs cp ON cp.id = cl.program_id
    WHERE en.student_id = st.id) AS enrollments,
  -- kelas dari asesmen/report coach
  (SELECT json_agg(DISTINCT cp.name || ' · ' || cl.name)
     FROM public.coach_assessments ca
     JOIN public.curriculum_levels cl ON cl.id = ca.level_id
     JOIN public.curriculum_programs cp ON cp.id = cl.program_id
    WHERE ca.student_id = st.id) AS kelas_asesmen_coach,
  -- level dari paket anak
  (SELECT json_agg(DISTINCT cp.name || ' · ' || cl.name)
     FROM public.student_package_balances b
     JOIN public.package_program_levels ppl ON ppl.package_id = b.package_id
     JOIN public.curriculum_levels cl ON cl.id = ppl.level_id
     JOIN public.curriculum_programs cp ON cp.id = cl.program_id
    WHERE b.student_id = st.id) AS level_paket,
  -- level yang dipakai Parent App untuk jadwal (hasil fungsi yang sedang aktif di database)
  (SELECT json_agg(cp.name || ' · ' || cl.name)
     FROM unnest(public.parent_app_student_level_ids(st.id)) AS u(id)
     JOIN public.curriculum_levels cl ON cl.id = u.id
     JOIN public.curriculum_programs cp ON cp.id = cl.program_id) AS level_jadwal_parent_app
FROM public.students st
WHERE st.student_name ILIKE '%toni%' OR st.student_name ILIKE '%tony%' OR st.preferred_name ILIKE '%tony%';
