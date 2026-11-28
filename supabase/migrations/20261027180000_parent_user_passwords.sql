-- Password akun orang tua untuk login Parent App.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak mengubah nama, anak, invoice, atau data pengguna lain.
-- Login memakai hash bcrypt (password_hash). Dashboard staf menampilkan salinan di password_plain.
-- Pengguna yang masih memakai default mendapat password: 12345678 (bisa diubah di dashboard).
-- Di Supabase, pgcrypto ada di schema extensions — panggilan crypt/gen_salt harus memakai schema itu.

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

ALTER TABLE public.parent_users
  ADD COLUMN IF NOT EXISTS password_hash text;

ALTER TABLE public.parent_users
  ADD COLUMN IF NOT EXISTS password_plain text;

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

UPDATE public.parent_users
SET password_hash = public.parent_crypt_password('12345678'),
    updated_at = now()
WHERE password_hash IS NULL OR btrim(password_hash) = '';

ALTER TABLE public.parent_users
  ALTER COLUMN password_hash SET NOT NULL;

UPDATE public.parent_users
SET password_plain = '12345678'
WHERE (password_plain IS NULL OR btrim(password_plain) = '')
  AND public.parent_password_matches('12345678', password_hash);

CREATE OR REPLACE FUNCTION public.parent_users_set_password(p_id uuid, p_password text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.is_staff_user() THEN
    RAISE EXCEPTION 'Tidak diizinkan mengubah password pengguna.';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Pengguna tidak ditemukan.';
  END IF;
  IF p_password IS NULL OR char_length(btrim(p_password)) < 8 THEN
    RAISE EXCEPTION 'Password minimal 8 karakter.';
  END IF;
  UPDATE public.parent_users
  SET password_hash = public.parent_crypt_password(p_password),
      password_plain = btrim(p_password),
      updated_at = now()
  WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak ditemukan.';
  END IF;
END;
$$;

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

GRANT EXECUTE ON FUNCTION public.parent_crypt_password(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_password_matches(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_users_set_password(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_sign_in(text, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
