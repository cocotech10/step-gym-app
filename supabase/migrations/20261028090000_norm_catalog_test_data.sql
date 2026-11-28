-- Lengkapi data Norma untuk item tes yang sudah ada:
-- Crawling, Jumping Jack, Lari 10 Meter, walking in a line, dan Observasi (MOVE).
--
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms (tab Norma).
--
-- Hanya menambah/melengkapi baris yang masih kosong atau belum lengkap
-- di draft katalog Norma. Tidak menghapus versi terbit, assessment lama,
-- siswa, paket, invoice, FMS, rooms, cabang, blueprint, library, atau LP.
-- Aman dijalankan ulang (idempotent).

DO $$
DECLARE
  v_id uuid;
  v_source uuid;
  v_used integer := 0;
  item_rec record;
  grp_rec record;
  gender_rec text;
  n_bands integer;
  n_stars integer;
  n_adj integer;
  vmin numeric;
  vmax numeric;
  e0 numeric;
  e1 numeric;
  e2 numeric;
  e3 numeric;
  e4 numeric;
  e5 numeric;
  dir text;
  next_sort integer;
  catalog_count integer;
BEGIN
  IF to_regclass('public.norm_versions') IS NULL
     OR to_regclass('public.norm_test_items') IS NULL
     OR to_regclass('public.norm_age_groups') IS NULL
     OR to_regclass('public.norm_star_bands') IS NULL
     OR to_regclass('public.norm_status_labels') IS NULL
     OR to_regclass('public.norm_observation_items') IS NULL THEN
    RAISE NOTICE 'Tabel norma belum ada. Jalankan 20261026150000_norm_catalog.sql dulu.';
    RETURN;
  END IF;

  CREATE TEMP TABLE _target_items (
    name_key text PRIMARY KEY,
    display_name text NOT NULL,
    fallback_unit text NOT NULL,
    fallback_min numeric NOT NULL,
    fallback_max numeric NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO _target_items (name_key, display_name, fallback_unit, fallback_min, fallback_max) VALUES
    ('crawling', 'Crawling', 'meter', 0.2, 20),
    ('jumping jack', 'Jumping Jack', 'kali', 1, 80),
    ('lari 10 meter', 'Lari 10 Meter', 'menit', 0.05, 5),
    ('walking in a line', 'walking in a line', 'meter', 0.5, 30);

  -- Pakai draft yang sudah ada. Jika tidak ada, buat draft baru.
  -- Versi active yang sudah dipakai assessment tidak diubah.
  SELECT id INTO v_id
  FROM public.norm_versions
  WHERE status = 'draft'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_id IS NULL THEN
    SELECT v.id INTO v_source
    FROM public.norm_versions v
    ORDER BY CASE WHEN v.status = 'active' THEN 0 ELSE 1 END, v.effective_from DESC, v.created_at DESC
    LIMIT 1;

    IF v_source IS NOT NULL THEN
      SELECT count(*) INTO v_used
      FROM public.norm_assessment_refs
      WHERE version_id = v_source;
    END IF;

    IF v_source IS NOT NULL AND v_used = 0 AND EXISTS (
      SELECT 1 FROM public.norm_versions WHERE id = v_source AND status = 'active'
    ) THEN
      -- Active belum dipakai: lengkapi di versi itu, jangan buat katalog kedua.
      v_id := v_source;
    ELSE
      INSERT INTO public.norm_versions (status, effective_from)
      VALUES ('draft', CURRENT_DATE)
      RETURNING id INTO v_id;

      IF v_source IS NOT NULL THEN
        INSERT INTO public.norm_test_items (version_id, name, unit, direction, valid_min, valid_max, sort_order)
        SELECT v_id, name, unit, direction, valid_min, valid_max, sort_order
        FROM public.norm_test_items
        WHERE version_id = v_source
        ON CONFLICT (version_id, name) DO NOTHING;

        INSERT INTO public.norm_age_groups (version_id, name, min_months, max_months, sort_order)
        SELECT v_id, name, min_months, max_months, sort_order
        FROM public.norm_age_groups
        WHERE version_id = v_source
        ON CONFLICT (version_id, min_months, max_months) DO NOTHING;

        INSERT INTO public.norm_status_labels (version_id, mode, min_score, max_score, label, sort_order)
        SELECT v_id, mode, min_score, max_score, label, sort_order
        FROM public.norm_status_labels
        WHERE version_id = v_source;

        INSERT INTO public.norm_observation_items (version_id, name, score_1_desc, score_2_desc, score_3_desc, sort_order)
        SELECT v_id, name, score_1_desc, score_2_desc, score_3_desc, sort_order
        FROM public.norm_observation_items
        WHERE version_id = v_source
        ON CONFLICT (version_id, name) DO NOTHING;

        INSERT INTO public.norm_star_bands (
          version_id, test_item_id, age_group_id, gender, star, lower_value, upper_value
        )
        SELECT
          v_id,
          ni.id,
          ng.id,
          b.gender,
          b.star,
          b.lower_value,
          b.upper_value
        FROM public.norm_star_bands b
        JOIN public.norm_test_items oi ON oi.id = b.test_item_id AND oi.version_id = v_source
        JOIN public.norm_age_groups og ON og.id = b.age_group_id AND og.version_id = v_source
        JOIN public.norm_test_items ni ON ni.version_id = v_id AND ni.name = oi.name
        JOIN public.norm_age_groups ng
          ON ng.version_id = v_id AND ng.min_months = og.min_months AND ng.max_months = og.max_months
        ON CONFLICT (version_id, test_item_id, age_group_id, gender, star) DO NOTHING;
      END IF;
    END IF;
  END IF;

  -- Masukkan item tes dari catalog (nama di gambar) jika belum ada di draft.
  SELECT count(*) INTO next_sort
  FROM public.norm_test_items
  WHERE version_id = v_id;

  IF to_regclass('public.curriculum_test_items') IS NOT NULL THEN
    FOR item_rec IN
      SELECT
        c.id AS catalog_id,
        c.name,
        coalesce(nullif(btrim(c.unit), ''), t.fallback_unit) AS unit,
        t.fallback_min,
        t.fallback_max
      FROM public.curriculum_test_items c
      JOIN _target_items t ON (
        lower(btrim(c.name)) = t.name_key
        OR (t.name_key = 'lari 10 meter' AND lower(btrim(c.name)) LIKE 'lari 10%')
      )
      WHERE c.is_active IS DISTINCT FROM false
    LOOP
      dir := CASE
        WHEN item_rec.unit ~* '(menit|detik|second|sec|s$)' THEN 'lower'
        ELSE 'higher'
      END;

      SELECT
        coalesce(min(n.min_value) FILTER (WHERE n.min_value IS NOT NULL), item_rec.fallback_min),
        coalesce(max(n.max_value) FILTER (WHERE n.max_value IS NOT NULL), item_rec.fallback_max)
      INTO vmin, vmax
      FROM public.curriculum_version_norms n
      WHERE n.test_item_id = item_rec.catalog_id;

      IF vmin IS NULL OR vmax IS NULL OR vmin >= vmax THEN
        vmin := item_rec.fallback_min;
        vmax := item_rec.fallback_max;
      END IF;

      INSERT INTO public.norm_test_items (version_id, name, unit, direction, valid_min, valid_max, sort_order)
      VALUES (v_id, item_rec.name, item_rec.unit, dir, vmin, vmax, next_sort)
      ON CONFLICT (version_id, name) DO UPDATE
        SET
          unit = CASE WHEN btrim(public.norm_test_items.unit) = '' THEN excluded.unit ELSE public.norm_test_items.unit END,
          valid_min = CASE
            WHEN public.norm_test_items.valid_min >= public.norm_test_items.valid_max THEN excluded.valid_min
            ELSE public.norm_test_items.valid_min
          END,
          valid_max = CASE
            WHEN public.norm_test_items.valid_min >= public.norm_test_items.valid_max THEN excluded.valid_max
            ELSE public.norm_test_items.valid_max
          END;
      next_sort := next_sort + 1;
    END LOOP;
  END IF;

  -- Jika catalog tidak punya salah satu nama, tetap buat item dari daftar gambar.
  FOR item_rec IN SELECT * FROM _target_items LOOP
    IF EXISTS (
      SELECT 1 FROM public.norm_test_items
      WHERE version_id = v_id
        AND (
          lower(btrim(name)) = item_rec.name_key
          OR (item_rec.name_key LIKE 'lari%' AND lower(btrim(name)) LIKE 'lari 10%')
        )
    ) THEN
      CONTINUE;
    END IF;

    dir := CASE
      WHEN item_rec.fallback_unit ~* '(menit|detik|second|sec)' THEN 'lower'
      ELSE 'higher'
    END;

    INSERT INTO public.norm_test_items (version_id, name, unit, direction, valid_min, valid_max, sort_order)
    VALUES (
      v_id,
      item_rec.display_name,
      item_rec.fallback_unit,
      dir,
      item_rec.fallback_min,
      item_rec.fallback_max,
      next_sort
    )
    ON CONFLICT (version_id, name) DO NOTHING;

    next_sort := next_sort + 1;
  END LOOP;

  -- Arah waktu untuk Lari, dan rentang yang belum masuk akal.
  UPDATE public.norm_test_items i
  SET
    direction = CASE
      WHEN i.unit ~* '(menit|detik|second|sec)' THEN 'lower'
      ELSE i.direction
    END,
    valid_min = CASE
      WHEN i.valid_min < i.valid_max THEN i.valid_min
      ELSE t.fallback_min
    END,
    valid_max = CASE
      WHEN i.valid_min < i.valid_max THEN i.valid_max
      ELSE t.fallback_max
    END
  FROM _target_items t
  WHERE i.version_id = v_id
    AND (
      t.name_key = lower(btrim(i.name))
      OR (t.name_key = 'lari 10 meter' AND lower(btrim(i.name)) LIKE 'lari 10%')
    );

  -- Kelompok umur mengikuti stage (tanpa tumpang tindih). Hanya ditambah jika belum ada.
  IF NOT EXISTS (SELECT 1 FROM public.norm_age_groups WHERE version_id = v_id) THEN
    INSERT INTO public.norm_age_groups (version_id, name, min_months, max_months, sort_order) VALUES
      (v_id, '1–3 th', 12, 48, 0),
      (v_id, '4–6 th', 48, 72, 1),
      (v_id, '6–9 th', 72, 108, 2),
      (v_id, '9–12 th', 108, 144, 3);
  END IF;

  -- Label status parent, hanya jika versi ini belum punya.
  IF NOT EXISTS (SELECT 1 FROM public.norm_status_labels WHERE version_id = v_id) THEN
    INSERT INTO public.norm_status_labels (version_id, mode, min_score, max_score, label, sort_order) VALUES
      (v_id, 'stars_1_5', 1, 1, 'Perlu dukungan', 0),
      (v_id, 'stars_1_5', 2, 2, 'Berkembang', 1),
      (v_id, 'stars_1_5', 3, 3, 'Sesuai usia', 2),
      (v_id, 'stars_1_5', 4, 4, 'Di atas usia', 3),
      (v_id, 'stars_1_5', 5, 5, 'Unggul', 4),
      (v_id, 'observation_1_2_3', 1, 1, 'Belum mahir', 5),
      (v_id, 'observation_1_2_3', 2, 2, 'Berkembang', 6),
      (v_id, 'observation_1_2_3', 3, 3, 'Mahir', 7);
  END IF;

  -- Band bintang: isi kombinasi yang belum lengkap. Yang sudah 5 bintang utuh dibiarkan.
  FOR item_rec IN
    SELECT i.*
    FROM public.norm_test_items i
    WHERE i.version_id = v_id
      AND (
        lower(btrim(i.name)) IN (SELECT name_key FROM _target_items)
        OR lower(btrim(i.name)) LIKE 'lari 10%'
      )
  LOOP
    vmin := item_rec.valid_min;
    vmax := item_rec.valid_max;
    IF vmin IS NULL OR vmax IS NULL OR vmin >= vmax THEN
      CONTINUE;
    END IF;
    dir := item_rec.direction;
    e0 := vmin;
    e1 := vmin + (vmax - vmin) * 0.20;
    e2 := vmin + (vmax - vmin) * 0.40;
    e3 := vmin + (vmax - vmin) * 0.60;
    e4 := vmin + (vmax - vmin) * 0.80;
    e5 := vmax;

    FOR grp_rec IN
      SELECT * FROM public.norm_age_groups WHERE version_id = v_id ORDER BY sort_order, min_months
    LOOP
      FOREACH gender_rec IN ARRAY ARRAY['male', 'female'] LOOP
        SELECT count(*) INTO n_bands
        FROM public.norm_star_bands
        WHERE version_id = v_id
          AND test_item_id = item_rec.id
          AND age_group_id = grp_rec.id
          AND gender = gender_rec;

        SELECT count(DISTINCT star) INTO n_stars
        FROM public.norm_star_bands
        WHERE version_id = v_id
          AND test_item_id = item_rec.id
          AND age_group_id = grp_rec.id
          AND gender = gender_rec
          AND star BETWEEN 1 AND 5
          AND lower_value < upper_value;

        SELECT count(*) INTO n_adj
        FROM (
          SELECT lower_value, upper_value,
            lead(lower_value) OVER (ORDER BY lower_value) AS next_lower
          FROM public.norm_star_bands
          WHERE version_id = v_id
            AND test_item_id = item_rec.id
            AND age_group_id = grp_rec.id
            AND gender = gender_rec
        ) s
        WHERE next_lower IS NOT NULL AND upper_value = next_lower;

        IF n_bands = 5 AND n_stars = 5 AND n_adj = 4 THEN
          CONTINUE;
        END IF;

        DELETE FROM public.norm_star_bands
        WHERE version_id = v_id
          AND test_item_id = item_rec.id
          AND age_group_id = grp_rec.id
          AND gender = gender_rec;

        IF dir = 'lower' THEN
          INSERT INTO public.norm_star_bands (
            version_id, test_item_id, age_group_id, gender, star, lower_value, upper_value
          ) VALUES
            (v_id, item_rec.id, grp_rec.id, gender_rec, 5, e0, e1),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 4, e1, e2),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 3, e2, e3),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 2, e3, e4),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 1, e4, e5);
        ELSE
          INSERT INTO public.norm_star_bands (
            version_id, test_item_id, age_group_id, gender, star, lower_value, upper_value
          ) VALUES
            (v_id, item_rec.id, grp_rec.id, gender_rec, 1, e0, e1),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 2, e1, e2),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 3, e2, e3),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 4, e3, e4),
            (v_id, item_rec.id, grp_rec.id, gender_rec, 5, e4, e5);
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  -- Item observasi MOVE (skala 1–2–3). Nama yang sudah ada tidak ditimpa.
  INSERT INTO public.norm_observation_items (version_id, name, score_1_desc, score_2_desc, score_3_desc, sort_order)
  SELECT v_id, name, score_1, score_2, score_3, sort_order
  FROM (VALUES
    ('Berdiri dengan bantuan', 'Belum bisa berdiri meski dibantu pelatih.', 'Berdiri beberapa detik dengan bantuan.', 'Berdiri mandiri tanpa dipegang.', 0),
    ('Melangkah ke samping', 'Belum menggeser kaki ke samping.', 'Melangkah samping dengan bantuan.', 'Melangkah samping terarah tanpa bantuan.', 1),
    ('Meniru gerakan kasar', 'Belum meniru gerakan pelatih.', 'Meniru sebagian gerakan kasar.', 'Meniru gerakan kasar dengan irama.', 2),
    ('Duduk–berdiri', 'Perlu diangkat untuk berdiri dari duduk.', 'Berdiri dari duduk dengan bantuan.', 'Duduk dan berdiri mandiri.', 3),
    ('Merangkak/melata terarah', 'Belum merangkak atau melata ke sasaran.', 'Merangkak/melata dengan bantuan arah.', 'Merangkak/melata terarah ke sasaran.', 4),
    ('Melempar bawah', 'Belum melepaskan bola ke depan.', 'Melempar bawah dengan bantuan.', 'Melempar bawah ke arah sasaran.', 5)
  ) AS obs(name, score_1, score_2, score_3, sort_order)
  ON CONFLICT (version_id, name) DO UPDATE
    SET
      score_1_desc = CASE WHEN btrim(public.norm_observation_items.score_1_desc) = '' THEN excluded.score_1_desc ELSE public.norm_observation_items.score_1_desc END,
      score_2_desc = CASE WHEN btrim(public.norm_observation_items.score_2_desc) = '' THEN excluded.score_2_desc ELSE public.norm_observation_items.score_2_desc END,
      score_3_desc = CASE WHEN btrim(public.norm_observation_items.score_3_desc) = '' THEN excluded.score_3_desc ELSE public.norm_observation_items.score_3_desc END;

  SELECT count(*) INTO catalog_count
  FROM public.norm_test_items
  WHERE version_id = v_id
    AND (
      lower(btrim(name)) IN (SELECT name_key FROM _target_items)
      OR lower(btrim(name)) LIKE 'lari 10%'
    );

  RAISE NOTICE 'Norma dilengkapi pada version_id=% ; item tes target=% ; observasi MOVE=%',
    v_id,
    catalog_count,
    (SELECT count(*) FROM public.norm_observation_items WHERE version_id = v_id);
END
$$;
