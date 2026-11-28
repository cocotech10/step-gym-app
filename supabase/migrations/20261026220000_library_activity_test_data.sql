-- Data testing: beberapa aktivitas Library dengan slot, stage, dan kriteria berbeda.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms (tab Library).
--
-- Hanya menambah baris library_activities + versi/slot/stage/kriteria/alat.
-- Tidak mengubah, menimpa, atau menghapus aktivitas yang sudah ada
-- (termasuk Walking in The Middle), blueprint, norma, lesson plan, siswa,
-- paket, invoice, FMS, rooms, atau cabang.
-- Aman dijalankan ulang (nama yang sama dilewati).

DO $$
DECLARE
  rec record;
  aid uuid;
  vid uuid;
  sid uuid;
  kid uuid;
BEGIN
  IF to_regclass('public.library_activities') IS NULL
     OR to_regclass('public.library_activity_versions') IS NULL
     OR to_regclass('public.library_activity_slots') IS NULL
     OR to_regclass('public.library_activity_stages') IS NULL
     OR to_regclass('public.library_activity_criteria') IS NULL THEN
    RAISE NOTICE 'Tabel library belum ada. Jalankan 20261026160000_library_activities.sql dulu.';
    RETURN;
  END IF;

  CREATE TEMP TABLE _seed_act (
    seed_key text PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL,
    duration_min integer NOT NULL,
    slot_key text NOT NULL,
    extra_slot text,
    stage_code text NOT NULL,
    extra_stage text,
    tool_name text,
    qty_mode text,
    quantity numeric
  ) ON COMMIT DROP;

  CREATE TEMP TABLE _seed_crit (
    seed_key text NOT NULL,
    checker_name text NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO _seed_act VALUES
    ('circle-jog', 'Circle jog', 'Lari pelan mengelilingi cone, ganti arah tiap 20 detik.', 8, 'warm', NULL, 'move', NULL, 'Cone', 'fixed', 8),
    ('animal-walk', 'Animal walk', 'Jalan seperti binatang di matras: beruang, kepiting, katak.', 8, 'warm', NULL, 'active-start', NULL, 'Matras', 'present', NULL),
    ('target-throw', 'Target throw', 'Lempar bola ke target, lalu tangkap bola besar dari pelatih.', 12, 'skill', NULL, 'active-start', NULL, 'Bola', 'fixed', 6),
    ('skip-lane', 'Skip lane', 'Skip berirama di lorong hoop. Objektif primer: skip.', 15, 'skill', NULL, 'fundamentals', NULL, 'Hoop', 'fixed', 6),
    ('dribble-corridor', 'Dribble corridor', 'Dribble 12 m terkontrol di koridor cone.', 15, 'skill', NULL, 'learn-to-train', NULL, 'Bola', 'per_child', 1),
    ('partner-catch', 'Partner catch', 'Tangkap berpasangan: bola besar lalu bola tenis.', 12, 'skill', NULL, 'fundamentals', 'active-start', 'Bola', 'fixed', 8),
    ('freeze-tag', 'Freeze tag', 'Game kejar-kejaran. Yang tersentuh freeze sampai rekan membebaskan.', 12, 'game', NULL, 'active-start', NULL, 'Cone', 'fixed', 4),
    ('mini-match', 'Mini match', 'Permainan mini 3 vs 3 dengan peran jelas dan aturan wasit.', 12, 'game', NULL, 'fundamentals', NULL, 'Bola', 'fixed', 2),
    ('name-stretch', 'Name stretch', 'Pendinginan: sebut nama saat meregang, menunggu giliran.', 5, 'cool', NULL, 'move', NULL, 'Matras', 'present', NULL),
    ('breath-jog', 'Breath jog', 'Jog pelan lalu napas terkontrol. Pendinginan tidak dipotong.', 6, 'cool', NULL, 'learn-to-train', NULL, NULL, NULL, NULL),
    ('station-circuit', 'Station circuit', 'Sirkuit singkat: pemanasan cone lalu skill loncat rintangan.', 10, 'warm', 'skill', 'learn-to-train', NULL, 'Cone', 'fixed', 10);

  INSERT INTO _seed_crit VALUES
    ('circle-jog', 'Transisi tenang'),
    ('circle-jog', 'Rasio 1:6'),
    ('animal-walk', 'Meniru kasar'),
    ('animal-walk', 'Lari terarah'),
    ('target-throw', 'Lempar atas'),
    ('target-throw', 'Tangkap bola besar'),
    ('skip-lane', 'Skip berirama'),
    ('skip-lane', 'Objektif primer'),
    ('dribble-corridor', 'Dribble 12 m'),
    ('dribble-corridor', 'Teknik terstruktur'),
    ('partner-catch', 'Tangkap bola tenis'),
    ('partner-catch', 'Tangkap bola besar'),
    ('freeze-tag', 'Antri'),
    ('freeze-tag', 'Menerima kalah'),
    ('mini-match', 'Peran tim mini'),
    ('mini-match', 'Ikut aturan wasit'),
    ('name-stretch', 'Kontak mata'),
    ('name-stretch', 'Menunggu giliran'),
    ('breath-jog', 'Pendinginan tidak dipotong'),
    ('breath-jog', 'Terima keputusan pelatih'),
    ('station-circuit', 'Loncat rintangan'),
    ('station-circuit', 'Intensitas sesuai usia');

  FOR rec IN SELECT * FROM _seed_act LOOP
    IF EXISTS (
      SELECT 1 FROM public.library_activity_versions v WHERE v.name = rec.name
    ) THEN
      CONTINUE;
    END IF;

    SELECT s.id INTO sid
    FROM public.blueprint_stages s
    WHERE s.code = rec.stage_code
    LIMIT 1;
    IF sid IS NULL THEN
      RAISE NOTICE 'Stage % belum ada. Lewati aktivitas %.', rec.stage_code, rec.name;
      CONTINUE;
    END IF;

    INSERT INTO public.library_activities (status)
    VALUES ('active')
    RETURNING id INTO aid;

    INSERT INTO public.library_activity_versions (
      activity_id, version_no, name, description, duration_min
    ) VALUES (
      aid, 1, rec.name, rec.description, rec.duration_min
    ) RETURNING id INTO vid;

    INSERT INTO public.library_activity_slots (version_id, slot_key)
    VALUES (vid, rec.slot_key);
    IF rec.extra_slot IS NOT NULL THEN
      INSERT INTO public.library_activity_slots (version_id, slot_key)
      VALUES (vid, rec.extra_slot)
      ON CONFLICT (version_id, slot_key) DO NOTHING;
    END IF;

    INSERT INTO public.library_activity_stages (version_id, stage_id)
    VALUES (vid, sid)
    ON CONFLICT (version_id, stage_id) DO NOTHING;
    IF rec.extra_stage IS NOT NULL THEN
      SELECT s.id INTO sid
      FROM public.blueprint_stages s
      WHERE s.code = rec.extra_stage
      LIMIT 1;
      IF sid IS NOT NULL THEN
        INSERT INTO public.library_activity_stages (version_id, stage_id)
        VALUES (vid, sid)
        ON CONFLICT (version_id, stage_id) DO NOTHING;
      END IF;
    END IF;

    INSERT INTO public.library_activity_criteria (version_id, checker_name)
    SELECT vid, c.checker_name
    FROM _seed_crit c
    WHERE c.seed_key = rec.seed_key
    ON CONFLICT (version_id, checker_name) DO NOTHING;

    IF rec.tool_name IS NOT NULL AND to_regclass('public.library_activity_tools') IS NOT NULL THEN
      SELECT k.id INTO kid
      FROM public.asset_kinds k
      WHERE k.name = rec.tool_name
      LIMIT 1;
      IF kid IS NOT NULL THEN
        INSERT INTO public.library_activity_tools (version_id, asset_kind_id, qty_mode, quantity)
        VALUES (vid, kid, COALESCE(rec.qty_mode, 'fixed'), rec.quantity);
      END IF;
    END IF;
  END LOOP;
END $$;
