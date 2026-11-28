-- Parent App: login saja + RPC stub data kosong.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak mengubah/menghapus data pengguna, siswa, invoice, dll.
--
-- Setelah run:
--   1) Login Parent App pakai email/telepon + password akun parent_users
--   2) Beranda / jadwal / tagihan / akun menampilkan data kosong
-- Nanti fungsi penuh bisa diganti lagi dari migrasi asli.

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

-- Password helpers (dibutuhkan sign-in) — tanpa UPDATE data
CREATE OR REPLACE FUNCTION public.parent_crypt_password(p_password text)
RETURNS text
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  RETURN crypt(btrim(p_password), gen_salt('bf'::text));
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_password_matches(p_password text, p_hash text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
BEGIN
  IF p_hash IS NULL OR btrim(p_hash) = '' THEN
    RETURN false;
  END IF;
  RETURN crypt(p_password, p_hash) = p_hash;
END;
$$;

-- Validasi sesi parent (dipakai stub lain)
CREATE OR REPLACE FUNCTION public.parent_app_require_parent(p_parent_id uuid, p_parent_code text)
RETURNS public.parent_users
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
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
  RETURN parent;
END;
$$;

-- LOGIN (fungsi utama)
CREATE OR REPLACE FUNCTION public.parent_app_sign_in(p_login text, p_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  ident text := btrim(coalesce(p_login, ''));
  digits text := regexp_replace(ident, '[^0-9]', '', 'g');
  row public.parent_users;
BEGIN
  IF ident = '' OR p_password IS NULL OR btrim(p_password) = '' THEN
    RAISE EXCEPTION 'Email/telepon dan password wajib diisi.';
  END IF;

  SELECT *
  INTO row
  FROM public.parent_users
  WHERE (
    (email IS NOT NULL AND btrim(email) <> '' AND lower(email) = lower(ident))
    OR (
      digits <> ''
      AND phone IS NOT NULL
      AND regexp_replace(phone, '[^0-9]', '', 'g') = digits
    )
  )
  LIMIT 1;

  IF NOT FOUND OR NOT public.parent_password_matches(p_password, row.password_hash) THEN
    RAISE EXCEPTION 'Email/telepon atau password salah.';
  END IF;

  IF row.status <> 'active' THEN
    RAISE EXCEPTION 'Akun tidak aktif. Hubungi Front Desk.';
  END IF;

  UPDATE public.parent_users
  SET last_login_at = now()
  WHERE id = row.id;

  RETURN jsonb_build_object(
    'id', row.id,
    'parent_code', row.parent_code,
    'name', row.name,
    'email', row.email,
    'phone', row.phone
  );
END;
$$;

-- Stub kosong: keluarga
CREATE OR REPLACE FUNCTION public.parent_app_list_family(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RETURN jsonb_build_object('children', '[]'::jsonb);
END;
$$;

-- Stub kosong: program + tagihan
CREATE OR REPLACE FUNCTION public.parent_app_list_programs_and_invoices(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RETURN jsonb_build_object('children', '[]'::jsonb, 'invoices', '[]'::jsonb);
END;
$$;

-- Stub kosong: jadwal mingguan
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
  v_monday date;
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  v_monday := coalesce(
    p_week_start,
    date_trunc('week', (current_timestamp AT TIME ZONE 'Asia/Jakarta')::date)::date
  );
  RETURN jsonb_build_object(
    'week_start', v_monday,
    'week_end', v_monday + 5,
    'children', '[]'::jsonb
  );
END;
$$;

-- Stub: detail sesi (kosong)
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
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RETURN jsonb_build_object('session', NULL, 'lp', NULL);
END;
$$;

-- Stub: aksi tulis sementara nonaktif (agar tidak error "function does not exist")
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
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RAISE EXCEPTION 'Fitur makeup sementara nonaktif. Aktifkan fungsi penuh dulu.';
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_save_child(
  p_parent_id uuid,
  p_parent_code text,
  p_student_id uuid,
  p_student_name text,
  p_preferred_name text,
  p_date_of_birth date,
  p_gender text,
  p_relationship text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RAISE EXCEPTION 'Fitur simpan anak sementara nonaktif. Aktifkan fungsi penuh dulu.';
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_save_pickup(
  p_parent_id uuid,
  p_parent_code text,
  p_student_id uuid,
  p_pickup_id uuid,
  p_name text,
  p_relationship text,
  p_contact text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RAISE EXCEPTION 'Fitur penjemput sementara nonaktif. Aktifkan fungsi penuh dulu.';
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_delete_pickup(
  p_parent_id uuid,
  p_parent_code text,
  p_pickup_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RAISE EXCEPTION 'Fitur penjemput sementara nonaktif. Aktifkan fungsi penuh dulu.';
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_app_issue_checkin_qr(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.parent_app_require_parent(p_parent_id, p_parent_code);
  RAISE EXCEPTION 'Fitur QR check-in sementara nonaktif. Aktifkan fungsi penuh dulu.';
END;
$$;

REVOKE ALL ON FUNCTION public.parent_app_require_parent(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_list_family(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_list_programs_and_invoices(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_list_weekly_sessions(uuid, text, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_session_detail(uuid, text, uuid, uuid, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_request_makeup(uuid, text, uuid, uuid, date, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_save_child(uuid, text, uuid, text, text, date, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_save_pickup(uuid, text, uuid, uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_delete_pickup(uuid, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_issue_checkin_qr(uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.parent_crypt_password(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_password_matches(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_sign_in(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_family(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_programs_and_invoices(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_list_weekly_sessions(uuid, text, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_session_detail(uuid, text, uuid, uuid, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_request_makeup(uuid, text, uuid, uuid, date, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_child(uuid, text, uuid, text, text, date, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_pickup(uuid, text, uuid, uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_delete_pickup(uuid, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_issue_checkin_qr(uuid, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
