-- Parent App dashboard LIVE (ganti stub/minimal).
-- Jalankan di Supabase SQL Editor → Run.
-- Hanya CREATE OR REPLACE FUNCTION / CREATE TABLE IF NOT EXISTS + GRANT.
-- Tidak menghapus data siswa, invoice, paket, atau akun parent.

CREATE SCHEMA IF NOT EXISTS extensions;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
    BEGIN
      CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
    EXCEPTION WHEN OTHERS THEN
      CREATE EXTENSION pgcrypto;
    END;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Rating sesi parent
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parent_session_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  slot_id uuid,
  session_id uuid,
  session_date date NOT NULL,
  session_stars integer NOT NULL CHECK (session_stars BETWEEN 1 AND 5),
  coach_stars integer NOT NULL CHECK (coach_stars BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS parent_session_ratings_unique_idx
  ON public.parent_session_ratings (student_id, session_date, slot_id);

CREATE INDEX IF NOT EXISTS parent_session_ratings_student_idx
  ON public.parent_session_ratings (student_id, session_date DESC);

ALTER TABLE public.parent_session_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can read parent session ratings" ON public.parent_session_ratings;
CREATE POLICY "Staff can read parent session ratings"
  ON public.parent_session_ratings FOR SELECT TO authenticated
  USING (public.is_staff_user());

GRANT SELECT ON TABLE public.parent_session_ratings TO authenticated;

-- ---------------------------------------------------------------------------
-- Helpers password + auth
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parent_crypt_password(p_password text)
RETURNS text LANGUAGE plpgsql SET search_path = public, extensions AS $$
BEGIN
  RETURN crypt(btrim(p_password), gen_salt('bf'::text));
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_password_matches(p_password text, p_hash text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public, extensions AS $$
BEGIN
  IF p_hash IS NULL OR btrim(p_hash) = '' THEN RETURN false; END IF;
  RETURN crypt(p_password, p_hash) = p_hash;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_sign_in(p_login text, p_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  ident text := btrim(coalesce(p_login, ''));
  digits text := regexp_replace(ident, '[^0-9]', '', 'g');
  row public.parent_users;
BEGIN
  IF ident = '' OR p_password IS NULL OR btrim(p_password) = '' THEN
    RAISE EXCEPTION 'Email/telepon dan password wajib diisi.';
  END IF;
  SELECT * INTO row FROM public.parent_users
  WHERE (
    (email IS NOT NULL AND btrim(email) <> '' AND lower(email) = lower(ident))
    OR (digits <> '' AND phone IS NOT NULL AND regexp_replace(phone, '[^0-9]', '', 'g') = digits)
  ) LIMIT 1;
  IF NOT FOUND OR NOT public.parent_password_matches(p_password, row.password_hash) THEN
    RAISE EXCEPTION 'Email/telepon atau password salah.';
  END IF;
  IF row.status <> 'active' THEN
    RAISE EXCEPTION 'Akun tidak aktif. Hubungi Front Desk.';
  END IF;
  UPDATE public.parent_users SET last_login_at = now() WHERE id = row.id;
  RETURN jsonb_build_object(
    'id', row.id, 'parent_code', row.parent_code, 'name', row.name,
    'email', row.email, 'phone', row.phone
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_require_parent(p_parent_id uuid, p_parent_code text)
RETURNS public.parent_users LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users;
BEGIN
  IF p_parent_id IS NULL OR btrim(coalesce(p_parent_code, '')) = '' THEN
    RAISE EXCEPTION 'Sesi parent tidak valid.';
  END IF;
  SELECT * INTO parent FROM public.parent_users
  WHERE id = p_parent_id AND parent_code = btrim(p_parent_code);
  IF NOT FOUND THEN RAISE EXCEPTION 'Akun orang tua tidak ditemukan.'; END IF;
  IF parent.status <> 'active' THEN RAISE EXCEPTION 'Akun tidak aktif. Hubungi Front Desk.'; END IF;
  RETURN parent;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_child_linked(p_parent_id uuid, p_student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.parent_user_students
    WHERE parent_user_id = p_parent_id AND student_id = p_student_id
  );
$$;

CREATE OR REPLACE FUNCTION public.parent_app_student_level_ids(p_student_id uuid)
RETURNS uuid[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ids uuid[] := ARRAY[]::uuid[];
BEGIN
  IF to_regclass('public.curriculum_level_enrollments') IS NOT NULL THEN
    SELECT coalesce(array_agg(DISTINCT en.level_id), ARRAY[]::uuid[]) INTO ids
    FROM public.curriculum_level_enrollments en
    WHERE en.student_id = p_student_id AND en.status = 'active';
  END IF;
  IF to_regclass('public.package_program_levels') IS NOT NULL THEN
    SELECT coalesce(ids, ARRAY[]::uuid[]) || coalesce((
      SELECT array_agg(DISTINCT x.level_id) FROM (
        SELECT ppl.level_id FROM public.student_package_balances b
        JOIN public.package_program_levels ppl ON ppl.package_id = b.package_id
        WHERE b.student_id = p_student_id
        UNION
        SELECT ppl.level_id FROM public.package_purchases p
        JOIN public.package_purchase_lines pl ON pl.purchase_id = p.id AND pl.line_kind = 'package'
        JOIN public.package_program_levels ppl ON ppl.package_id = pl.package_id
        WHERE p.student_id = p_student_id
      ) x
    ), ARRAY[]::uuid[]) INTO ids;
  END IF;
  SELECT coalesce(array_agg(DISTINCT lvl), ARRAY[]::uuid[]) INTO ids
  FROM unnest(coalesce(ids, ARRAY[]::uuid[])) AS lvl;
  RETURN coalesce(ids, ARRAY[]::uuid[]);
END;
$$;

-- ---------------------------------------------------------------------------
-- Family
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parent_app_list_family(p_parent_id uuid, p_parent_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; kids jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb) INTO kids
  FROM (
    SELECT jsonb_build_object(
      'id', st.id,
      'student_name', st.student_name,
      'preferred_name', st.preferred_name,
      'gender', st.gender,
      'date_of_birth', st.date_of_birth,
      'status', st.status,
      'admission_number', st.admission_number,
      'photo_url', st.photo_url,
      'room_id', st.room_id,
      'room_name', r.name,
      'relationship', ln.relationship,
      'pickups', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', pk.id, 'student_id', pk.student_id, 'name', pk.name,
            'relationship', pk.relationship, 'contact', pk.contact, 'sort_order', pk.sort_order
          ) ORDER BY pk.sort_order, pk.created_at
        ) FROM public.student_pickup_contacts pk WHERE pk.student_id = st.id
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.parent_user_students ln
    JOIN public.students st ON st.id = ln.student_id
    LEFT JOIN public.rooms r ON r.id = st.room_id
    WHERE ln.parent_user_id = parent.id
  ) q;
  RETURN jsonb_build_object('children', kids);
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_save_child(
  p_parent_id uuid, p_parent_code text, p_student_id uuid,
  p_student_name text, p_preferred_name text, p_date_of_birth date,
  p_gender text, p_relationship text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  v_name text := btrim(coalesce(p_student_name, ''));
  v_pref text := nullif(btrim(coalesce(p_preferred_name, '')), '');
  v_gender text := lower(btrim(coalesce(p_gender, '')));
  v_rel text := lower(btrim(coalesce(p_relationship, 'wali')));
  v_id uuid := p_student_id;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF v_name = '' THEN RAISE EXCEPTION 'Nama lengkap anak wajib diisi.'; END IF;
  IF p_date_of_birth IS NULL THEN RAISE EXCEPTION 'Tanggal lahir wajib diisi.'; END IF;
  IF v_gender NOT IN ('male', 'female') THEN RAISE EXCEPTION 'Jenis kelamin wajib diisi.'; END IF;
  IF v_rel NOT IN ('ibu', 'ayah', 'wali', 'lainnya') THEN v_rel := 'wali'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.students (student_name, preferred_name, gender, date_of_birth, status)
    VALUES (v_name, v_pref, v_gender, p_date_of_birth, 'active') RETURNING id INTO v_id;
    INSERT INTO public.parent_user_students (parent_user_id, student_id, relationship, is_primary)
    VALUES (parent.id, v_id, v_rel, true)
    ON CONFLICT (parent_user_id, student_id) DO UPDATE SET relationship = excluded.relationship;
  ELSE
    IF NOT public.parent_app_child_linked(parent.id, v_id) THEN
      RAISE EXCEPTION 'Anak ini tidak tertaut ke akun Anda.';
    END IF;
    UPDATE public.students SET student_name = v_name, preferred_name = v_pref,
      gender = v_gender, date_of_birth = p_date_of_birth, updated_at = now() WHERE id = v_id;
    UPDATE public.parent_user_students SET relationship = v_rel
    WHERE parent_user_id = parent.id AND student_id = v_id;
  END IF;
  RETURN jsonb_build_object('id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_save_pickup(
  p_parent_id uuid, p_parent_code text, p_student_id uuid, p_pickup_id uuid,
  p_name text, p_relationship text, p_contact text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  v_name text := btrim(coalesce(p_name, ''));
  v_rel text := nullif(btrim(coalesce(p_relationship, '')), '');
  v_contact text := nullif(btrim(coalesce(p_contact, '')), '');
  v_id uuid := p_pickup_id;
  v_order integer;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF p_student_id IS NULL OR NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Pilih anak yang tertaut ke akun Anda.';
  END IF;
  IF v_name = '' THEN RAISE EXCEPTION 'Nama penjemput wajib diisi.'; END IF;
  IF v_rel IS NULL THEN v_rel := 'lainnya'; END IF;
  IF v_id IS NULL THEN
    SELECT coalesce(max(sort_order), -1) + 1 INTO v_order FROM public.student_pickup_contacts WHERE student_id = p_student_id;
    INSERT INTO public.student_pickup_contacts (student_id, name, relationship, contact, sort_order)
    VALUES (p_student_id, v_name, v_rel, v_contact, v_order) RETURNING id INTO v_id;
  ELSE
    UPDATE public.student_pickup_contacts SET name = v_name, relationship = v_rel, contact = v_contact
    WHERE id = v_id AND student_id = p_student_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Penjemput tidak ditemukan.'; END IF;
  END IF;
  RETURN jsonb_build_object('id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_delete_pickup(p_parent_id uuid, p_parent_code text, p_pickup_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; v_student uuid;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  SELECT student_id INTO v_student FROM public.student_pickup_contacts WHERE id = p_pickup_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Penjemput tidak ditemukan.'; END IF;
  IF NOT public.parent_app_child_linked(parent.id, v_student) THEN
    RAISE EXCEPTION 'Penjemput ini bukan milik akun Anda.';
  END IF;
  DELETE FROM public.student_pickup_contacts WHERE id = p_pickup_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Programs + invoices (read)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parent_app_list_programs_and_invoices(p_parent_id uuid, p_parent_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; kids jsonb; bills jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb) INTO kids FROM (
    SELECT jsonb_build_object(
      'id', st.id,
      'student_name', st.student_name,
      'preferred_name', st.preferred_name,
      'packages', coalesce((
        SELECT jsonb_agg(pkg_row ORDER BY pkg_row->>'sort_at' DESC) FROM (
          SELECT jsonb_build_object(
            'id', b.id, 'package_id', b.package_id, 'package_name', pk.name,
            'remaining_credits', b.remaining_credits, 'credits_granted', b.credits_granted,
            'expires_at', b.expires_at, 'status', b.status, 'sort_at', b.purchased_at::text,
            'programs', coalesce((
              SELECT jsonb_agg(jsonb_build_object('program_name', cp.name, 'level_name', cl.name)
                ORDER BY cp.name, cl.sort_order, cl.name)
              FROM public.package_program_levels ppl
              JOIN public.curriculum_programs cp ON cp.id = ppl.program_id
              JOIN public.curriculum_levels cl ON cl.id = ppl.level_id
              WHERE ppl.package_id = b.package_id
            ), '[]'::jsonb)
          ) AS pkg_row
          FROM public.student_package_balances b
          JOIN public.packages pk ON pk.id = b.package_id
          WHERE b.student_id = st.id
        ) pkg_src
      ), '[]'::jsonb),
      'enrollments', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', en.id, 'program_name', cp.name, 'level_name', cl.name,
          'status', en.status, 'started_at', en.started_at
        ) ORDER BY en.started_at DESC)
        FROM public.curriculum_level_enrollments en
        JOIN public.curriculum_levels cl ON cl.id = en.level_id
        JOIN public.curriculum_programs cp ON cp.id = cl.program_id
        WHERE en.student_id = st.id
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.parent_user_students ln
    JOIN public.students st ON st.id = ln.student_id
    WHERE ln.parent_user_id = parent.id
  ) q;

  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'created_date' DESC), '[]'::jsonb) INTO bills FROM (
    SELECT jsonb_build_object(
      'id', inv.id, 'invoice_number', inv.invoice_number, 'student_id', inv.student_id,
      'student_name', st.student_name,
      'package_label', coalesce((
        SELECT ili.name_snapshot FROM public.invoice_line_items ili
        WHERE ili.invoice_id = inv.id AND ili.name_snapshot IS NOT NULL
        ORDER BY ili.created_at LIMIT 1
      ), '—'),
      'due_date', inv.due_date, 'created_date', inv.created_date,
      'total_amount', inv.total_amount, 'paid_amount', inv.paid_amount, 'status', inv.status
    ) AS row_data
    FROM public.invoices inv
    JOIN public.students st ON st.id = inv.student_id
    WHERE inv.student_id IN (
      SELECT student_id FROM public.parent_user_students WHERE parent_user_id = parent.id
    )
  ) q;
  RETURN jsonb_build_object('children', kids, 'invoices', bills);
END;
$$;

-- ---------------------------------------------------------------------------
-- Weekly sessions + history + attendance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parent_app_list_weekly_sessions(
  p_parent_id uuid, p_parent_code text, p_week_start date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; v_monday date; kids jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  v_monday := coalesce(p_week_start, date_trunc('week', (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date)::date);
  IF to_regclass('public.class_teaching_slots') IS NULL THEN
    RETURN jsonb_build_object('week_start', v_monday, 'week_end', v_monday + 5, 'children', '[]'::jsonb);
  END IF;
  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb) INTO kids FROM (
    SELECT jsonb_build_object(
      'id', st.id, 'student_name', st.student_name, 'preferred_name', st.preferred_name,
      'sessions', coalesce((
        SELECT jsonb_agg(sesi ORDER BY sesi->>'session_date', sesi->>'start_time') FROM (
          SELECT jsonb_build_object(
            'slot_id', s.id, 'session_id', ccs.id, 'student_id', st.id, 'student_name', st.student_name,
            'session_date', (v_monday + (s.day_of_week - 1)),
            'day_of_week', s.day_of_week,
            'day_name', CASE s.day_of_week
              WHEN 1 THEN 'Senin' WHEN 2 THEN 'Selasa' WHEN 3 THEN 'Rabu'
              WHEN 4 THEN 'Kamis' WHEN 5 THEN 'Jumat' WHEN 6 THEN 'Sabtu' ELSE 'Minggu' END,
            'start_time', left(s.start_time, 5), 'end_time', left(s.end_time, 5),
            'program_id', s.program_id, 'program_name', cp.name,
            'level_id', s.level_id, 'level_name', cl.name,
            'room_name', r.name, 'status', coalesce(ccs.status, 'scheduled'),
            'makeup_status', mr.status
          ) AS sesi
          FROM public.class_teaching_slots s
          JOIN public.curriculum_programs cp ON cp.id = s.program_id
          JOIN public.curriculum_levels cl ON cl.id = s.level_id
          JOIN public.branch_classes bc ON bc.id = s.branch_class_id
          LEFT JOIN public.coach_class_sessions ccs
            ON ccs.slot_id = s.id AND ccs.session_date = (v_monday + (s.day_of_week - 1))
          LEFT JOIN public.rooms r ON r.id = coalesce(ccs.room_id, bc.room_id)
          LEFT JOIN public.parent_makeup_requests mr
            ON mr.student_id = st.id AND mr.slot_id = s.id
           AND mr.session_date = (v_monday + (s.day_of_week - 1)) AND mr.status = 'pending'
          WHERE s.is_active AND s.level_id = ANY (public.parent_app_student_level_ids(st.id))
        ) q
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.parent_user_students ln
    JOIN public.students st ON st.id = ln.student_id
    WHERE ln.parent_user_id = parent.id
  ) listed;
  RETURN jsonb_build_object('week_start', v_monday, 'week_end', v_monday + 5, 'children', kids);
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
    LEFT JOIN public.curriculum_lp_weeks w ON w.id = ccs.lp_week_id
  ) q;

  RETURN jsonb_build_object('from', v_from, 'to', v_to, 'sessions', rows);
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_rate_session(
  p_parent_id uuid, p_parent_code text, p_student_id uuid,
  p_slot_id uuid, p_session_id uuid, p_session_date date,
  p_session_stars integer, p_coach_stars integer, p_comment text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; row public.parent_session_ratings;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  IF p_session_date IS NULL OR p_session_date > (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date THEN
    RAISE EXCEPTION 'Hanya sesi yang sudah lewat yang bisa diberi rating.';
  END IF;
  IF p_session_stars IS NULL OR p_session_stars < 1 OR p_session_stars > 5
     OR p_coach_stars IS NULL OR p_coach_stars < 1 OR p_coach_stars > 5 THEN
    RAISE EXCEPTION 'Beri bintang 1–5 untuk sesi dan coach.';
  END IF;

  SELECT * INTO row FROM public.parent_session_ratings
  WHERE student_id = p_student_id AND session_date = p_session_date
    AND slot_id IS NOT DISTINCT FROM p_slot_id
  LIMIT 1;

  IF FOUND THEN
    UPDATE public.parent_session_ratings SET
      session_stars = p_session_stars,
      coach_stars = p_coach_stars,
      comment = nullif(btrim(coalesce(p_comment, '')), ''),
      session_id = coalesce(p_session_id, session_id),
      updated_at = now()
    WHERE id = row.id
    RETURNING * INTO row;
  ELSE
    INSERT INTO public.parent_session_ratings (
      parent_user_id, student_id, slot_id, session_id, session_date,
      session_stars, coach_stars, comment, updated_at
    ) VALUES (
      parent.id, p_student_id, p_slot_id, p_session_id, p_session_date,
      p_session_stars, p_coach_stars, nullif(btrim(coalesce(p_comment, '')), ''), now()
    ) RETURNING * INTO row;
  END IF;

  RETURN jsonb_build_object(
    'id', row.id, 'session_stars', row.session_stars, 'coach_stars', row.coach_stars
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Package catalog + booking (buat invoice due)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parent_app_list_packages(p_parent_id uuid, p_parent_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE parent public.parent_users; rows jsonb; today date := (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'name'), '[]'::jsonb) INTO rows FROM (
    SELECT jsonb_build_object(
      'id', pk.id,
      'name', pk.name,
      'description', pk.description,
      'kind', pk.kind,
      'credits', pk.credits,
      'validity_days', pk.validity_days,
      'amount', (
        SELECT pv.amount FROM public.package_price_versions pv
        WHERE pv.package_id = pk.id AND pv.cancelled_at IS NULL
          AND coalesce(pv.approval_status, 'approved') = 'approved'
          AND pv.effective_from <= today
        ORDER BY pv.effective_from DESC, pv.created_at DESC NULLS LAST
        LIMIT 1
      ),
      'programs', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'program_id', cp.id, 'program_name', cp.name,
          'level_id', cl.id, 'level_name', cl.name
        ) ORDER BY cp.name, cl.sort_order)
        FROM public.package_program_levels ppl
        JOIN public.curriculum_programs cp ON cp.id = ppl.program_id
        JOIN public.curriculum_levels cl ON cl.id = ppl.level_id
        WHERE ppl.package_id = pk.id
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.packages pk
    WHERE pk.is_active
      AND (pk.sale_start IS NULL OR pk.sale_start <= today)
      AND (pk.sale_end IS NULL OR pk.sale_end >= today)
  ) q
  WHERE (row_data->>'amount') IS NOT NULL;

  RETURN jsonb_build_object('packages', coalesce(rows, '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_book_package(
  p_parent_id uuid, p_parent_code text, p_student_id uuid, p_package_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  pkg public.packages;
  today date := (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date;
  due date := today + 7;
  price numeric;
  price_ver uuid;
  inv public.invoices;
  branch uuid;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  SELECT * INTO pkg FROM public.packages WHERE id = p_package_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Paket tidak ditemukan atau tidak aktif.'; END IF;

  SELECT pv.id, pv.amount, pv.branch_id INTO price_ver, price, branch
  FROM public.package_price_versions pv
  WHERE pv.package_id = pkg.id AND pv.cancelled_at IS NULL
    AND coalesce(pv.approval_status, 'approved') = 'approved'
    AND pv.effective_from <= today
  ORDER BY pv.effective_from DESC, pv.created_at DESC NULLS LAST
  LIMIT 1;
  IF price IS NULL THEN RAISE EXCEPTION 'Harga paket belum tersedia. Hubungi CS.'; END IF;

  IF branch IS NULL THEN
    SELECT bc.branch_id INTO branch
    FROM public.students st
    JOIN public.branch_classes bc ON bc.room_id = st.room_id
    WHERE st.id = p_student_id
    LIMIT 1;
  END IF;

  INSERT INTO public.invoices (
    student_id, due_date, billing_period_start, billing_period_end,
    subtotal, total_amount, attendance_credits_total, status, invoice_number, paid_amount
  ) VALUES (
    p_student_id, due, today,
    CASE WHEN pkg.validity_days IS NULL THEN NULL ELSE today + pkg.validity_days END,
    price, price, coalesce(pkg.credits, 0), 'due', '', 0
  ) RETURNING * INTO inv;

  INSERT INTO public.invoice_line_items (
    invoice_id, invoice_item_id, quantity, unit_price, discount_percent, total_price,
    attendance_credits, name_snapshot, line_kind, package_id, price_version_id
  ) VALUES (
    inv.id, NULL, 1, price, 0, price,
    coalesce(pkg.credits, 0), pkg.name, 'package', pkg.id, price_ver
  );

  IF branch IS NOT NULL THEN
    INSERT INTO public.package_purchases (
      student_id, branch_id, invoice_id, purchased_at, subtotal, total_amount, created_by
    ) VALUES (p_student_id, branch, inv.id, today, price, price, NULL);
  END IF;

  INSERT INTO public.parent_user_audit_log (parent_user_id, action, detail, actor_id, actor_name)
  VALUES (parent.id, 'booking_paket', 'Booking paket ' || pkg.name || ' via Parent App', parent.id, parent.name);

  RETURN jsonb_build_object(
    'invoice_id', inv.id,
    'due_date', inv.due_date,
    'total_amount', inv.total_amount,
    'package_name', pkg.name,
    'status', inv.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_request_makeup(
  p_parent_id uuid, p_parent_code text, p_student_id uuid,
  p_slot_id uuid, p_session_date date, p_note text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  IF NOT FOUND THEN RAISE EXCEPTION 'Sesi tidak ditemukan.'; END IF;
  IF NOT (slot.level_id = ANY (public.parent_app_student_level_ids(p_student_id))) THEN
    RAISE EXCEPTION 'Program ini tidak ada di paket anak.';
  END IF;
  SELECT id INTO session_uuid FROM public.coach_class_sessions
  WHERE slot_id = p_slot_id AND session_date = p_session_date LIMIT 1;
  SELECT * INTO existing FROM public.parent_makeup_requests
  WHERE student_id = p_student_id AND session_date = p_session_date AND slot_id = p_slot_id AND status = 'pending'
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('id', existing.id, 'status', existing.status, 'already', true);
  END IF;
  INSERT INTO public.parent_makeup_requests (
    parent_user_id, student_id, slot_id, session_id, session_date, program_id, level_id, status, note
  ) VALUES (
    parent.id, p_student_id, p_slot_id, session_uuid, p_session_date, slot.program_id, slot.level_id, 'pending',
    nullif(btrim(coalesce(p_note, '')), '')
  ) RETURNING * INTO created;
  RETURN jsonb_build_object('id', created.id, 'status', created.status, 'already', false);
END;
$$;

-- QR check-in (minimal issue for live UI)
CREATE OR REPLACE FUNCTION public.parent_app_new_checkin_token()
RETURNS text LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE raw text;
BEGIN
  BEGIN raw := upper(encode(gen_random_bytes(12), 'hex'));
  EXCEPTION WHEN OTHERS THEN
    raw := upper(md5(random()::text || clock_timestamp()::text || random()::text));
  END;
  RETURN raw;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_issue_checkin_qr(p_parent_id uuid, p_parent_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  parent public.parent_users;
  v_student public.students;
  v_token text;
  v_payload text;
  v_row public.parent_checkin_tokens;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF to_regclass('public.parent_checkin_tokens') IS NULL THEN
    RAISE EXCEPTION 'Tabel check-in belum tersedia. Jalankan migrasi parent_checkin_qr.';
  END IF;
  SELECT st.* INTO v_student
  FROM public.parent_user_students ln
  JOIN public.students st ON st.id = ln.student_id
  WHERE ln.parent_user_id = parent.id
  ORDER BY ln.is_primary DESC, ln.created_at LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Belum ada anak tertaut untuk check-in.';
  END IF;

  UPDATE public.parent_checkin_tokens
  SET expires_at = least(expires_at, now())
  WHERE parent_user_id = parent.id AND used_at IS NULL AND expires_at > now();

  LOOP
    v_token := public.parent_app_new_checkin_token();
    v_payload := 'STEP-PCK-' || v_token;
    BEGIN
      INSERT INTO public.parent_checkin_tokens (
        parent_user_id, student_id, token, qr_payload,
        child_name, child_first_name, pickup_name, expires_at
      ) VALUES (
        parent.id,
        v_student.id,
        v_token,
        v_payload,
        v_student.student_name,
        split_part(btrim(coalesce(v_student.student_name, '')), ' ', 1),
        parent.name,
        now() + interval '30 seconds'
      ) RETURNING * INTO v_row;
      EXIT;
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
  END LOOP;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Gagal membuat QR. Pastikan ada anak tertaut.';
  END IF;

  RETURN jsonb_build_object(
    'id', v_row.id, 'token', v_row.token, 'qr_payload', v_row.qr_payload,
    'expires_at', v_row.expires_at, 'child_name', v_row.child_name,
    'child_first_name', v_row.child_first_name, 'class_name', v_row.class_name,
    'session_time', v_row.session_time, 'pickup_name', v_row.pickup_name,
    'parent_name', parent.name, 'parent_code', parent.parent_code
  );
END;
$$;

-- QR check-in untuk anak YANG DIPILIH + penjemput yang dipilih.
-- Fungsi parent_app_issue_checkin_qr(uuid, text) di atas TIDAK diubah (selalu anak utama); ini fungsi tambahan
-- dengan nama berbeda supaya tidak ada overload ganda. Hanya menambah token baru di parent_checkin_tokens
-- (token lama milik orang tua yang sama tetap hanya dikedaluwarsakan, seperti fungsi asli).
CREATE OR REPLACE FUNCTION public.parent_app_issue_checkin_qr_for(
  p_parent_id uuid, p_parent_code text, p_student_id uuid, p_pickup_id uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  parent public.parent_users;
  v_student public.students;
  v_pickup_name text;
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_dow int := extract(dow FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int;
  v_class text;
  v_time text;
  v_session uuid;
  v_token text;
  v_payload text;
  v_row public.parent_checkin_tokens;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  IF to_regclass('public.parent_checkin_tokens') IS NULL THEN
    RAISE EXCEPTION 'Tabel check-in belum tersedia. Jalankan migrasi parent_checkin_qr.';
  END IF;
  IF p_student_id IS NULL OR NOT public.parent_app_child_linked(parent.id, p_student_id) THEN
    RAISE EXCEPTION 'Anak tidak tertaut ke akun ini.';
  END IF;
  SELECT * INTO v_student FROM public.students WHERE id = p_student_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Belum ada anak tertaut untuk check-in.';
  END IF;

  IF p_pickup_id IS NOT NULL THEN
    SELECT pc.name INTO v_pickup_name
    FROM public.student_pickup_contacts pc
    WHERE pc.id = p_pickup_id AND pc.student_id = v_student.id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Penjemput tidak ditemukan untuk anak ini.';
    END IF;
  END IF;

  BEGIN
    SELECT r.name INTO v_class FROM public.rooms r WHERE r.id = v_student.room_id;
  EXCEPTION WHEN OTHERS THEN v_class := NULL;
  END;
  BEGIN
    SELECT replace(left(sch.start_time::text, 5), ':', '.') INTO v_time
    FROM public.student_schedules sch
    WHERE sch.student_id = v_student.id AND sch.is_active IS TRUE AND sch.day_of_week = v_dow
    ORDER BY sch.start_time LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_time := NULL;
  END;
  BEGIN
    SELECT ccs.id INTO v_session
    FROM public.coach_class_sessions ccs
    WHERE ccs.session_date = v_today
      AND coalesce(ccs.status, '') NOT IN ('cancelled', 'canceled')
      AND (
        (v_student.room_id IS NOT NULL AND ccs.room_id = v_student.room_id)
        OR (v_time IS NOT NULL AND replace(left(ccs.start_time::text, 5), ':', '.') = v_time)
      )
    ORDER BY ccs.start_time LIMIT 1;
    IF v_session IS NOT NULL AND v_time IS NULL THEN
      SELECT replace(left(ccs.start_time::text, 5), ':', '.') INTO v_time
      FROM public.coach_class_sessions ccs WHERE ccs.id = v_session;
    END IF;
  EXCEPTION WHEN OTHERS THEN v_session := NULL;
  END;

  UPDATE public.parent_checkin_tokens
  SET expires_at = least(expires_at, now())
  WHERE parent_user_id = parent.id AND used_at IS NULL AND expires_at > now();

  LOOP
    v_token := public.parent_app_new_checkin_token();
    v_payload := 'STEP-PCK-' || v_token;
    BEGIN
      INSERT INTO public.parent_checkin_tokens (
        parent_user_id, student_id, session_id, token, qr_payload,
        child_name, child_first_name, class_name, session_time, pickup_name, expires_at
      ) VALUES (
        parent.id,
        v_student.id,
        v_session,
        v_token,
        v_payload,
        v_student.student_name,
        split_part(btrim(coalesce(v_student.student_name, '')), ' ', 1),
        v_class,
        v_time,
        coalesce(v_pickup_name, parent.name),
        now() + interval '30 seconds'
      ) RETURNING * INTO v_row;
      EXIT;
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
  END LOOP;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Gagal membuat QR. Pastikan ada anak tertaut.';
  END IF;

  RETURN jsonb_build_object(
    'id', v_row.id, 'token', v_row.token, 'qr_payload', v_row.qr_payload,
    'expires_at', v_row.expires_at, 'child_name', v_row.child_name,
    'child_first_name', v_row.child_first_name, 'class_name', v_row.class_name,
    'session_time', v_row.session_time, 'pickup_name', v_row.pickup_name,
    'parent_name', parent.name, 'parent_code', parent.parent_code
  );
END;
$$;

-- Grants
GRANT EXECUTE ON FUNCTION public.parent_app_sign_in(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_family(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_child(uuid, text, uuid, text, text, date, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_pickup(uuid, text, uuid, uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_delete_pickup(uuid, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_programs_and_invoices(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_weekly_sessions(uuid, text, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_session_board(uuid, text, uuid, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_rate_session(uuid, text, uuid, uuid, uuid, date, integer, integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_packages(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_book_package(uuid, text, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_request_makeup(uuid, text, uuid, uuid, date, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_issue_checkin_qr(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_issue_checkin_qr_for(uuid, text, uuid, uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
