-- Data testing: guardrail wajib + kriteria grup A/B/C
-- untuk MOVE, Active Start, FUNdamentals, dan Learn to Train.
--
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms (tab Blueprint).
--
-- Hanya menambah baris. Tidak menghapus, tidak menimpa isian yang sudah ada,
-- tidak mengubah slot sesi, transisi, mode penilaian, norma, library, siswa,
-- paket, invoice, FMS, rooms, atau cabang.
-- Aman dijalankan ulang (idempotent: nama checker yang sama dilewati).

DO $$
DECLARE
  v_id uuid;
  g_id uuid;
  rec record;
  next_sort integer;
BEGIN
  IF to_regclass('public.blueprint_stages') IS NULL
     OR to_regclass('public.blueprint_stage_versions') IS NULL
     OR to_regclass('public.blueprint_required_rules') IS NULL
     OR to_regclass('public.blueprint_guard_groups') IS NULL
     OR to_regclass('public.blueprint_group_criteria') IS NULL THEN
    RAISE NOTICE 'Tabel blueprint belum ada. Jalankan 20261026140000_blueprint_stage_rules.sql dulu.';
    RETURN;
  END IF;

  CREATE TEMP TABLE _test_guard (
    stage_code text NOT NULL,
    checker_name text NOT NULL,
    detail text NOT NULL,
    sort_order integer NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE _test_group (
    stage_code text NOT NULL,
    group_key text NOT NULL,
    minimum integer NOT NULL,
    checker_name text NOT NULL,
    detail text NOT NULL,
    sort_order integer NOT NULL
  ) ON COMMIT DROP;

  -- MOVE
  INSERT INTO _test_guard VALUES
    ('move', 'Rasio 1:6', 'Rasio pelatih : anak maksimal 1 : 6', 0),
    ('move', 'Alat aman', 'Alat kecil tidak boleh ditelan; cek sebelum sesi', 1),
    ('move', 'Transisi tenang', 'Satu transisi tenang antara setiap balok', 2);
  INSERT INTO _test_group VALUES
    ('move', 'A', 2, 'Berdiri bantuan', 'Berdiri dengan bantuan', 0),
    ('move', 'A', 2, 'Langkah samping', 'Melangkah ke samping', 1),
    ('move', 'A', 2, 'Meniru kasar', 'Meniru gerakan kasar', 2),
    ('move', 'B', 2, 'Duduk-berdiri', 'Duduk–berdiri', 0),
    ('move', 'B', 2, 'Merangkak terarah', 'Merangkak/melata terarah', 1),
    ('move', 'B', 2, 'Lempar bawah', 'Melempar bawah', 2),
    ('move', 'B', 2, 'Tendang diam', 'Menendang bola diam', 3),
    ('move', 'C', 1, 'Menunggu giliran', 'Menunggu giliran', 0),
    ('move', 'C', 1, 'Kontak mata', 'Kontak mata saat dipanggil', 1),
    ('move', 'C', 1, 'Melepas orang tua', 'Melepas orang tua di pintu', 2);

  -- Active Start
  INSERT INTO _test_guard VALUES
    ('active-start', 'Skill lokomotor + object', 'Setiap sesi memuat 1 skill lokomotor dan 1 object control', 0),
    ('active-start', 'Game bukan skill', 'Game tidak boleh menggantikan skill fokus', 1),
    ('active-start', 'Feedback singkat', 'Feedback singkat, 1 isyarat per anak', 2);
  INSERT INTO _test_group VALUES
    ('active-start', 'A', 3, 'Lari terarah', 'Lari terarah', 0),
    ('active-start', 'A', 3, 'Loncat dua kaki', 'Loncat dua kaki', 1),
    ('active-start', 'A', 3, 'Lempar atas', 'Lempar atas', 2),
    ('active-start', 'A', 3, 'Tangkap bola besar', 'Tangkap bola besar', 3),
    ('active-start', 'B', 2, 'Keseimbangan 5 dtk', 'Keseimbangan 5 dtk', 0),
    ('active-start', 'B', 2, 'Hop 3 langkah', 'Hop 3 langkah', 1),
    ('active-start', 'B', 2, 'Tendang sasaran', 'Menendang ke sasaran', 2),
    ('active-start', 'B', 2, 'Menggiring 4 m', 'Menggiring 4 m', 3),
    ('active-start', 'C', 2, 'Antri', 'Antri tanpa dorong', 0),
    ('active-start', 'C', 2, 'Menerima kalah', 'Menerima giliran kalah', 1),
    ('active-start', 'C', 2, 'Minta bantuan', 'Minta bantuan dengan kata', 2);

  -- FUNdamentals
  INSERT INTO _test_guard VALUES
    ('fundamentals', 'Objektif primer', 'Skill fokus memakai 1 objektif primer dari library', 0),
    ('fundamentals', 'Tanpa balok ekstra', 'Tidak menambah balok di luar struktur sesi', 1),
    ('fundamentals', 'Pendinginan wajib', 'Pendinginan wajib ada, tidak boleh dipotong untuk game', 2);
  INSERT INTO _test_group VALUES
    ('fundamentals', 'A', 3, 'Skip berirama', 'Skip berirama', 0),
    ('fundamentals', 'A', 3, 'Lompat tali 8x', 'Lompat tali 8x', 1),
    ('fundamentals', 'A', 3, 'Lempar akurat 4 m', 'Lempar akurat 4 m', 2),
    ('fundamentals', 'A', 3, 'Tangkap bola tenis', 'Tangkap bola tenis', 3),
    ('fundamentals', 'A', 3, 'Tendang bergerak', 'Tendang bola bergerak', 4),
    ('fundamentals', 'B', 2, 'Pivot', 'Pivot', 0),
    ('fundamentals', 'B', 2, 'Change of direction', 'Change of direction', 1),
    ('fundamentals', 'B', 2, 'Dribble 8 m', 'Dribble 8 m', 2),
    ('fundamentals', 'B', 2, 'Strike raket/stick', 'Strike dengan raket/stick', 3),
    ('fundamentals', 'C', 2, 'Peran tim mini', 'Peran dalam tim mini', 0),
    ('fundamentals', 'C', 2, 'Pujian rekan', 'Memberi pujian rekan', 1),
    ('fundamentals', 'C', 2, 'Ikut aturan wasit', 'Mengikuti aturan wasit', 2);

  -- Learn to Train
  INSERT INTO _test_guard VALUES
    ('learn-to-train', 'Teknik terstruktur', 'Setiap sesi memuat 1 blok teknik terstruktur', 0),
    ('learn-to-train', 'Intensitas sesuai usia', 'Intensitas latihan sesuai usia 8–12 tahun', 1),
    ('learn-to-train', 'Pendinginan tidak dipotong', 'Pendinginan wajib ada, tidak boleh dipotong untuk game', 2);
  INSERT INTO _test_group VALUES
    ('learn-to-train', 'A', 2, 'Lari interval terkontrol', 'Lari interval terkontrol', 0),
    ('learn-to-train', 'A', 2, 'Loncat rintangan', 'Loncat rintangan rendah', 1),
    ('learn-to-train', 'A', 2, 'Skip cepat', 'Skip cepat berirama', 2),
    ('learn-to-train', 'A', 2, 'Pivot 180', 'Pivot 180 derajat', 3),
    ('learn-to-train', 'B', 2, 'Dribble 12 m', 'Dribble 12 m terkontrol', 0),
    ('learn-to-train', 'B', 2, 'Lempar akurat 6 m', 'Lempar akurat 6 m', 1),
    ('learn-to-train', 'B', 2, 'Strike bergerak', 'Strike bola bergerak', 2),
    ('learn-to-train', 'B', 2, 'Tangkap bola kecil', 'Tangkap bola kecil', 3),
    ('learn-to-train', 'C', 1, 'Peran dalam tim', 'Menjalankan peran dalam tim', 0),
    ('learn-to-train', 'C', 1, 'Terima keputusan pelatih', 'Menerima keputusan pelatih', 1),
    ('learn-to-train', 'C', 1, 'Umpan ke rekan', 'Memberi umpan ke rekan', 2);

  FOR rec IN
    SELECT DISTINCT stage_code FROM _test_guard
    UNION
    SELECT DISTINCT stage_code FROM _test_group
  LOOP
    SELECT v.id INTO v_id
    FROM public.blueprint_stage_versions v
    JOIN public.blueprint_stages s ON s.id = v.stage_id
    WHERE s.code = rec.stage_code
    ORDER BY v.effective_from DESC, v.created_at DESC
    LIMIT 1;

    IF v_id IS NULL THEN
      RAISE NOTICE 'Stage % belum punya versi. Lewati. Jalankan 20261026140000_blueprint_stage_rules.sql dulu.', rec.stage_code;
      CONTINUE;
    END IF;

    INSERT INTO public.blueprint_guard_groups (version_id, group_key, minimum)
    SELECT v_id, g.group_key, g.minimum
    FROM (SELECT DISTINCT group_key, minimum FROM _test_group WHERE stage_code = rec.stage_code) g
    WHERE NOT EXISTS (
      SELECT 1 FROM public.blueprint_guard_groups x
      WHERE x.version_id = v_id AND x.group_key = g.group_key
    );

    -- Minimum 0 (kosong) diisi angka testing. Minimum yang sudah diisi tidak diubah.
    UPDATE public.blueprint_guard_groups g
    SET minimum = src.minimum
    FROM (SELECT DISTINCT group_key, minimum FROM _test_group WHERE stage_code = rec.stage_code) src
    WHERE g.version_id = v_id
      AND g.group_key = src.group_key
      AND g.minimum = 0
      AND src.minimum > 0;

    SELECT COALESCE(MAX(sort_order), -1) INTO next_sort
    FROM public.blueprint_required_rules
    WHERE version_id = v_id;

    INSERT INTO public.blueprint_required_rules (version_id, checker_name, detail, sort_order)
    SELECT v_id, r.checker_name, r.detail, next_sort + 1 + r.sort_order
    FROM _test_guard r
    WHERE r.stage_code = rec.stage_code
      AND NOT EXISTS (
        SELECT 1 FROM public.blueprint_required_rules x
        WHERE x.version_id = v_id AND x.checker_name = r.checker_name
      );

    FOR g_id IN SELECT gg.id
      FROM public.blueprint_guard_groups gg
      WHERE gg.version_id = v_id
    LOOP
      SELECT COALESCE(MAX(c.sort_order), -1) INTO next_sort
      FROM public.blueprint_group_criteria c
      WHERE c.group_id = g_id;

      INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order)
      SELECT g_id, t.checker_name, t.detail, next_sort + 1 + t.sort_order
      FROM _test_group t
      JOIN public.blueprint_guard_groups gg ON gg.id = g_id
      WHERE t.stage_code = rec.stage_code
        AND t.group_key = gg.group_key
        AND NOT EXISTS (
          SELECT 1 FROM public.blueprint_group_criteria x
          WHERE x.group_id = g_id AND x.checker_name = t.checker_name
        );
    END LOOP;
  END LOOP;
END $$;
