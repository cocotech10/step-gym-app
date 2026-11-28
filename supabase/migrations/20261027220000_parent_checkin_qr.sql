-- QR check-in Parent App.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak mengubah nama, anak, invoice, jadwal, atau password.
-- Token disimpan di parent_checkin_tokens agar Front Desk / CS bisa memindai dan menandai hadir.
-- Berlaku 30 detik. Parent App membuat token baru setiap kali halaman QR dibuka (dan saat masih terbuka, ganti setelah 30 detik).

CREATE SCHEMA IF NOT EXISTS extensions;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
    BEGIN
      CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
    EXCEPTION
      WHEN OTHERS THEN
        CREATE EXTENSION pgcrypto;
    END;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.parent_checkin_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES public.parent_users(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  session_id uuid,
  token text NOT NULL UNIQUE,
  qr_payload text NOT NULL,
  child_name text,
  child_first_name text,
  class_name text,
  session_time text,
  pickup_name text,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  used_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'coach_class_sessions'
  ) THEN
    BEGIN
      ALTER TABLE public.parent_checkin_tokens
        DROP CONSTRAINT IF EXISTS parent_checkin_tokens_session_id_fkey;
      ALTER TABLE public.parent_checkin_tokens
        ADD CONSTRAINT parent_checkin_tokens_session_id_fkey
        FOREIGN KEY (session_id) REFERENCES public.coach_class_sessions(id) ON DELETE SET NULL;
    EXCEPTION
      WHEN OTHERS THEN
        NULL;
    END;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS parent_checkin_tokens_parent_idx
  ON public.parent_checkin_tokens (parent_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS parent_checkin_tokens_token_idx
  ON public.parent_checkin_tokens (token);
CREATE INDEX IF NOT EXISTS parent_checkin_tokens_exp_idx
  ON public.parent_checkin_tokens (expires_at DESC);
CREATE INDEX IF NOT EXISTS parent_checkin_tokens_unused_idx
  ON public.parent_checkin_tokens (expires_at)
  WHERE used_at IS NULL;

ALTER TABLE public.parent_checkin_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage parent checkin tokens" ON public.parent_checkin_tokens;
CREATE POLICY "Staff can manage parent checkin tokens"
  ON public.parent_checkin_tokens FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parent_checkin_tokens TO authenticated;

CREATE OR REPLACE FUNCTION public.parent_app_new_checkin_token()
RETURNS text
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  raw text;
BEGIN
  BEGIN
    raw := upper(encode(gen_random_bytes(12), 'hex'));
  EXCEPTION
    WHEN OTHERS THEN
      raw := upper(md5(random()::text || clock_timestamp()::text || random()::text));
  END;
  RETURN raw;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_issue_checkin_qr(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  parent public.parent_users;
  v_student public.students;
  v_student_id uuid;
  v_child_name text;
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_dow int := extract(dow FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int;
  v_class text;
  v_time text;
  v_session uuid;
  v_token text;
  v_payload text;
  v_first text;
  v_row public.parent_checkin_tokens;
  v_ttl interval := interval '30 seconds';
BEGIN
  IF p_parent_id IS NULL OR btrim(coalesce(p_parent_code, '')) = '' THEN
    RAISE EXCEPTION 'Sesi parent tidak valid.';
  END IF;

  SELECT *
  INTO parent
  FROM public.parent_users
  WHERE id = p_parent_id
    AND parent_code = btrim(p_parent_code);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun orang tua tidak ditemukan.';
  END IF;
  IF parent.status <> 'active' THEN
    RAISE EXCEPTION 'Akun tidak aktif. Hubungi Front Desk.';
  END IF;

  SELECT st.*
  INTO v_student
  FROM public.parent_user_students ln
  JOIN public.students st ON st.id = ln.student_id
  WHERE ln.parent_user_id = parent.id
  ORDER BY ln.is_primary DESC, ln.created_at
  LIMIT 1;

  IF FOUND THEN
    v_student_id := v_student.id;
    v_child_name := v_student.student_name;
    v_first := split_part(btrim(v_student.student_name), ' ', 1);
    BEGIN
      SELECT r.name INTO v_class
      FROM public.rooms r
      WHERE r.id = v_student.room_id;
    EXCEPTION
      WHEN undefined_table THEN
        v_class := NULL;
    END;

    BEGIN
      SELECT replace(left(sch.start_time::text, 5), ':', '.')
      INTO v_time
      FROM public.student_schedules sch
      WHERE sch.student_id = v_student.id
        AND sch.is_active IS TRUE
        AND sch.day_of_week = v_dow
      ORDER BY sch.start_time
      LIMIT 1;
    EXCEPTION
      WHEN undefined_table THEN
        v_time := NULL;
    END;

    BEGIN
      SELECT ccs.id
      INTO v_session
      FROM public.coach_class_sessions ccs
      WHERE ccs.session_date = v_today
        AND coalesce(ccs.status, '') NOT IN ('cancelled', 'canceled')
        AND (
          (v_student.room_id IS NOT NULL AND ccs.room_id = v_student.room_id)
          OR (v_time IS NOT NULL AND replace(left(ccs.start_time::text, 5), ':', '.') = v_time)
        )
      ORDER BY ccs.start_time
      LIMIT 1;
      IF v_session IS NOT NULL AND v_time IS NULL THEN
        SELECT replace(left(ccs.start_time::text, 5), ':', '.')
        INTO v_time
        FROM public.coach_class_sessions ccs
        WHERE ccs.id = v_session;
      END IF;
    EXCEPTION
      WHEN undefined_table THEN
        v_session := NULL;
    END;
  END IF;

  UPDATE public.parent_checkin_tokens
  SET expires_at = least(expires_at, now())
  WHERE parent_user_id = parent.id
    AND used_at IS NULL
    AND expires_at > now();

  LOOP
    v_token := public.parent_app_new_checkin_token();
    v_payload := 'STEP-PCK-' || v_token;
    BEGIN
      INSERT INTO public.parent_checkin_tokens (
        parent_user_id,
        student_id,
        session_id,
        token,
        qr_payload,
        child_name,
        child_first_name,
        class_name,
        session_time,
        pickup_name,
        expires_at
      )
      VALUES (
        parent.id,
        v_student_id,
        v_session,
        v_token,
        v_payload,
        v_child_name,
        v_first,
        v_class,
        v_time,
        parent.name,
        now() + v_ttl
      )
      RETURNING * INTO v_row;
      EXIT;
    EXCEPTION
      WHEN unique_violation THEN
        NULL;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'token', v_row.token,
    'qr_payload', v_row.qr_payload,
    'expires_at', v_row.expires_at,
    'child_name', v_row.child_name,
    'child_first_name', v_row.child_first_name,
    'class_name', v_row.class_name,
    'session_time', v_row.session_time,
    'pickup_name', v_row.pickup_name,
    'parent_name', parent.name,
    'parent_code', parent.parent_code
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_redeem_checkin_qr(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ident text := upper(btrim(coalesce(p_token, '')));
  v_row public.parent_checkin_tokens;
  v_staff uuid;
BEGIN
  IF NOT public.is_staff_user() THEN
    RAISE EXCEPTION 'Tidak diizinkan memindai QR parent.';
  END IF;
  IF ident = '' THEN
    RAISE EXCEPTION 'Kode QR kosong.';
  END IF;
  ident := replace(ident, 'STEP-PCK-', '');

  SELECT id INTO v_staff
  FROM public.staff
  WHERE email IS NOT NULL
    AND lower(email) = lower((SELECT auth.jwt() ->> 'email'))
    AND status = 'active'
  LIMIT 1;

  SELECT *
  INTO v_row
  FROM public.parent_checkin_tokens
  WHERE token = ident OR qr_payload = btrim(coalesce(p_token, ''))
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kode QR tidak valid.';
  END IF;
  IF v_row.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'Kode QR sudah dipakai.';
  END IF;
  IF v_row.expires_at < now() THEN
    RAISE EXCEPTION 'Kode QR sudah kedaluwarsa. Minta parent buka ulang halaman check-in.';
  END IF;

  UPDATE public.parent_checkin_tokens
  SET used_at = now(),
      used_by = v_staff
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  IF v_row.student_id IS NOT NULL THEN
    BEGIN
      INSERT INTO public.attendance_records (student_id, date, status, notes)
      VALUES (
        v_row.student_id,
        (now() AT TIME ZONE 'Asia/Jakarta')::date,
        'present',
        'Check-in QR Parent App'
      )
      ON CONFLICT (student_id, date)
      DO UPDATE SET
        status = 'present',
        notes = excluded.notes;
    EXCEPTION
      WHEN undefined_table THEN
        NULL;
      WHEN OTHERS THEN
        NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'child_name', v_row.child_name,
    'class_name', v_row.class_name,
    'session_time', v_row.session_time,
    'pickup_name', v_row.pickup_name,
    'parent_user_id', v_row.parent_user_id,
    'student_id', v_row.student_id,
    'used_at', v_row.used_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.parent_app_new_checkin_token() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_issue_checkin_qr(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_redeem_checkin_qr(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.parent_app_issue_checkin_qr(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_redeem_checkin_qr(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
