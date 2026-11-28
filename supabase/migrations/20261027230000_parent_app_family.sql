-- Data anak & penjemput untuk Parent App.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak menghapus siswa, invoice, jadwal, atau tautan yang sudah ada.
-- Anak tetap di public.students. Tautan orang tua tetap parent_user_students.
-- Penjemput tetap student_pickup_contacts. Dashboard Pengguna membaca tabel yang sama.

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

CREATE OR REPLACE FUNCTION public.parent_app_child_linked(p_parent_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.parent_user_students
    WHERE parent_user_id = p_parent_id
      AND student_id = p_student_id
  );
$$;

CREATE OR REPLACE FUNCTION public.parent_app_list_family(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
  kids jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);

  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb)
  INTO kids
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
            'id', pk.id,
            'student_id', pk.student_id,
            'name', pk.name,
            'relationship', pk.relationship,
            'contact', pk.contact,
            'sort_order', pk.sort_order
          )
          ORDER BY pk.sort_order, pk.created_at
        )
        FROM public.student_pickup_contacts pk
        WHERE pk.student_id = st.id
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
DECLARE
  parent public.parent_users;
  v_name text := btrim(coalesce(p_student_name, ''));
  v_pref text := nullif(btrim(coalesce(p_preferred_name, '')), '');
  v_gender text := lower(btrim(coalesce(p_gender, '')));
  v_rel text := lower(btrim(coalesce(p_relationship, 'wali')));
  v_id uuid := p_student_id;
  v_parent_type text;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);

  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama lengkap anak wajib diisi.';
  END IF;
  IF p_date_of_birth IS NULL THEN
    RAISE EXCEPTION 'Tanggal lahir wajib diisi.';
  END IF;
  IF v_gender NOT IN ('male', 'female') THEN
    RAISE EXCEPTION 'Jenis kelamin wajib diisi.';
  END IF;
  IF v_rel NOT IN ('ibu', 'ayah', 'wali', 'lainnya') THEN
    v_rel := 'wali';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.students (
      student_name,
      preferred_name,
      gender,
      date_of_birth,
      status
    )
    VALUES (v_name, v_pref, v_gender, p_date_of_birth, 'active')
    RETURNING id INTO v_id;

    INSERT INTO public.parent_user_students (
      parent_user_id,
      student_id,
      relationship,
      is_primary
    )
    VALUES (parent.id, v_id, v_rel, true)
    ON CONFLICT (parent_user_id, student_id) DO UPDATE
      SET relationship = excluded.relationship;

    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM public.parent_details WHERE student_id = v_id
      ) THEN
        v_parent_type := CASE WHEN v_rel = 'ayah' THEN 'father' ELSE 'mother' END;
        INSERT INTO public.parent_details (student_id, parent_type, name, email, phone_number)
        VALUES (v_id, v_parent_type, parent.name, parent.email, parent.phone);
      END IF;
    EXCEPTION
      WHEN undefined_table THEN
        NULL;
      WHEN OTHERS THEN
        NULL;
    END;

    INSERT INTO public.parent_user_audit_log (parent_user_id, action, detail, actor_id, actor_name)
    VALUES (parent.id, 'tambah_anak', 'Mendaftarkan siswa baru ' || v_name || ' dari Parent App', parent.id, parent.name);
  ELSE
    IF NOT public.parent_app_child_linked(parent.id, v_id) THEN
      RAISE EXCEPTION 'Anak ini tidak tertaut ke akun Anda.';
    END IF;

    UPDATE public.students
    SET student_name = v_name,
        preferred_name = v_pref,
        gender = v_gender,
        date_of_birth = p_date_of_birth,
        updated_at = now()
    WHERE id = v_id;

    UPDATE public.parent_user_students
    SET relationship = v_rel
    WHERE parent_user_id = parent.id
      AND student_id = v_id;

    INSERT INTO public.parent_user_audit_log (parent_user_id, action, detail, actor_id, actor_name)
    VALUES (parent.id, 'ubah_anak', 'Memperbarui data ' || v_name || ' dari Parent App', parent.id, parent.name);
  END IF;

  RETURN jsonb_build_object('id', v_id);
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
  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama penjemput wajib diisi.';
  END IF;
  IF v_rel IS NULL THEN
    v_rel := 'lainnya';
  END IF;

  IF v_id IS NULL THEN
    SELECT coalesce(max(sort_order), -1) + 1
    INTO v_order
    FROM public.student_pickup_contacts
    WHERE student_id = p_student_id;

    INSERT INTO public.student_pickup_contacts (student_id, name, relationship, contact, sort_order)
    VALUES (p_student_id, v_name, v_rel, v_contact, v_order)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.student_pickup_contacts
    SET name = v_name,
        relationship = v_rel,
        contact = v_contact
    WHERE id = v_id
      AND student_id = p_student_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Penjemput tidak ditemukan.';
    END IF;
  END IF;

  INSERT INTO public.parent_user_audit_log (parent_user_id, action, detail, actor_id, actor_name)
  VALUES (parent.id, 'ubah_penjemput', 'Memperbarui penjemput ' || v_name, parent.id, parent.name);

  RETURN jsonb_build_object('id', v_id);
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
DECLARE
  parent public.parent_users;
  v_student uuid;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);
  SELECT student_id INTO v_student
  FROM public.student_pickup_contacts
  WHERE id = p_pickup_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Penjemput tidak ditemukan.';
  END IF;
  IF NOT public.parent_app_child_linked(parent.id, v_student) THEN
    RAISE EXCEPTION 'Penjemput ini bukan milik akun Anda.';
  END IF;
  DELETE FROM public.student_pickup_contacts WHERE id = p_pickup_id;
END;
$$;

REVOKE ALL ON FUNCTION public.parent_app_require_parent(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_child_linked(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_list_family(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_save_child(uuid, text, uuid, text, text, date, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_save_pickup(uuid, text, uuid, uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.parent_app_delete_pickup(uuid, text, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.parent_app_list_family(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_child(uuid, text, uuid, text, text, date, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_save_pickup(uuid, text, uuid, uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parent_app_delete_pickup(uuid, text, uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
