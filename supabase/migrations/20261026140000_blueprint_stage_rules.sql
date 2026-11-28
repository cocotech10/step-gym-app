-- Blueprint stage rules (Library · Blueprint & Norms · tab Blueprint)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, paket, invoice,
-- FMS, rooms, cabang, atau baris curriculum_* yang sudah ada selain menambahkan
-- 4 nama stage kanonik ke curriculum_stages bila namanya belum ada.
--
-- =============================================================================
-- MODEL DATA
-- =============================================================================
-- blueprint_stages
--   Empat stage tetap: MOVE, Active Start, FUNdamentals, Learn to Train.
--   code unik. curriculum_stage_id menaut ke curriculum_stages (pemetaan level).
--
-- blueprint_stage_versions
--   Versi aturan per stage. effective_from = kapan aturan mulai dipakai checker.
--   Versi lama tidak diubah; LP terbit merujuk version_id (nanti di Lesson plan).
--   assessment_mode: stars_1_5 | observation_1_2_3
--
-- blueprint_session_slots
--   Urutan balok sesi + durasi default. slot_key opening/closing = terkunci.
--
-- blueprint_required_rules
--   Guardrail wajib. checker_name tampil di panel checker Lesson plan.
--
-- blueprint_guard_groups + blueprint_group_criteria
--   Grup A/B/C. Resep lolos jika memuat minimal `minimum` kriteria grup itu.
--
-- blueprint_transition_criteria
--   Syarat anak naik ke stage berikutnya. checker_name untuk pesan konsisten.
--
-- blueprint_stage_lp_refs
--   LP terbit yang memakai stage. Diisi modul Lesson plan. Kosong = 0 LP.
--
-- =============================================================================
-- EDGE CASE
-- =============================================================================
-- 1. Opening/Closing tidak bisa dihapus (slot_key + is_locked).
-- 2. minimum > jumlah kriteria = aturan mustahil, ditolak aplikasi saat simpan.
-- 3. Stage dengan LP terbit: simpan membuat versi baru + tanggal efektif.
-- 4. Default tanggal efektif = tanggal 1 bulan berikutnya.
-- 5. Level tanpa stage_id, atau stage bukan salah satu dari 4, = peringatan.
-- 6. Nama checker kosong ditolak saat simpan (pesan di LP harus ada sumbernya).
--
-- =============================================================================
-- KRITERIA PENERIMAAN
-- =============================================================================
-- G1 Given stage MOVE, When admin menambah balok "Game" 12 menit dan simpan,
--    Then versi tersimpan dan Opening/Closing tetap ada.
-- G2 Given grup A berisi 2 kriteria, When admin mengisi minimal 3, Then simpan ditolak.
-- G3 Given stage dipakai 8 LP terbit, When admin mengubah guardrail, Then wajib
--    tanggal efektif (default 1 bulan depan) dan UI menampilkan 8 LP perlu dicek ulang.
-- G4 Given aturan "ada 1 skill fokus locomotor" bernama "Skill lokomotor",
--    When checker LP gagal, Then pesan memakai nama "Skill lokomotor".
-- G5 Given level aktif tanpa stage, When tab Blueprint dibuka, Then muncul
--    peringatan dengan tautan ke /library/program-level.

CREATE TABLE IF NOT EXISTS public.blueprint_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  age_label text NOT NULL,
  age_min_years integer,
  age_max_years integer,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  curriculum_stage_id uuid REFERENCES public.curriculum_stages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT blueprint_stages_code_unique UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS public.blueprint_stage_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.blueprint_stages(id) ON DELETE CASCADE,
  effective_from date NOT NULL,
  assessment_mode text NOT NULL CHECK (assessment_mode IN ('stars_1_5', 'observation_1_2_3')),
  assessment_note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT blueprint_stage_versions_unique UNIQUE (stage_id, effective_from)
);

CREATE TABLE IF NOT EXISTS public.blueprint_session_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.blueprint_stage_versions(id) ON DELETE CASCADE,
  slot_key text,
  name text NOT NULL,
  duration_min integer NOT NULL DEFAULT 0 CHECK (duration_min >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_locked boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.blueprint_required_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.blueprint_stage_versions(id) ON DELETE CASCADE,
  checker_name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.blueprint_guard_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.blueprint_stage_versions(id) ON DELETE CASCADE,
  group_key text NOT NULL CHECK (group_key IN ('A', 'B', 'C')),
  minimum integer NOT NULL DEFAULT 0 CHECK (minimum >= 0),
  CONSTRAINT blueprint_guard_groups_unique UNIQUE (version_id, group_key)
);

CREATE TABLE IF NOT EXISTS public.blueprint_group_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.blueprint_guard_groups(id) ON DELETE CASCADE,
  checker_name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.blueprint_transition_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.blueprint_stage_versions(id) ON DELETE CASCADE,
  checker_name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.blueprint_stage_lp_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES public.blueprint_stages(id) ON DELETE CASCADE,
  lesson_id uuid,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS blueprint_stage_versions_stage_idx
  ON public.blueprint_stage_versions (stage_id, effective_from DESC);
CREATE INDEX IF NOT EXISTS blueprint_session_slots_version_idx
  ON public.blueprint_session_slots (version_id, sort_order);
CREATE INDEX IF NOT EXISTS blueprint_required_rules_version_idx
  ON public.blueprint_required_rules (version_id, sort_order);
CREATE INDEX IF NOT EXISTS blueprint_guard_groups_version_idx
  ON public.blueprint_guard_groups (version_id);
CREATE INDEX IF NOT EXISTS blueprint_group_criteria_group_idx
  ON public.blueprint_group_criteria (group_id, sort_order);
CREATE INDEX IF NOT EXISTS blueprint_transition_criteria_version_idx
  ON public.blueprint_transition_criteria (version_id, sort_order);
CREATE INDEX IF NOT EXISTS blueprint_stage_lp_refs_stage_idx
  ON public.blueprint_stage_lp_refs (stage_id);

INSERT INTO public.curriculum_stages (name, sort_order, is_active)
VALUES
  ('MOVE', 0, true),
  ('Active Start', 1, true),
  ('FUNdamentals', 2, true),
  ('Learn to Train', 3, true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.blueprint_stages (code, name, age_label, age_min_years, age_max_years, sort_order, curriculum_stage_id)
SELECT seed.code, seed.name, seed.age_label, seed.age_min, seed.age_max, seed.sort_order, cs.id
FROM (
  VALUES
    ('move', 'MOVE', '1–3 th', 1, 3, 0),
    ('active-start', 'Active Start', '4–6 th', 4, 6, 1),
    ('fundamentals', 'FUNdamentals', '6–9 th', 6, 9, 2),
    ('learn-to-train', 'Learn to Train', '8–12 th', 8, 12, 3)
) AS seed(code, name, age_label, age_min, age_max, sort_order)
JOIN public.curriculum_stages cs ON cs.name = seed.name
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  age_label = EXCLUDED.age_label,
  age_min_years = EXCLUDED.age_min_years,
  age_max_years = EXCLUDED.age_max_years,
  sort_order = EXCLUDED.sort_order,
  curriculum_stage_id = COALESCE(public.blueprint_stages.curriculum_stage_id, EXCLUDED.curriculum_stage_id),
  updated_at = now();

-- Versi awal hanya dibuat jika stage belum punya versi.
INSERT INTO public.blueprint_stage_versions (stage_id, effective_from, assessment_mode, assessment_note)
SELECT s.id, DATE '2026-10-01', v.mode, v.note
FROM public.blueprint_stages s
JOIN (
  VALUES
    ('move', 'observation_1_2_3', 'Observasi 1–2–3 (belum mahir · berkembang · mahir). Tanpa norma angka.'),
    ('active-start', 'stars_1_5', 'Bintang 1–5 dari norma efisiensi, plus observasi sosial.'),
    ('fundamentals', 'stars_1_5', 'Bintang 1–5 dari norma efisiensi per umur × gender.'),
    ('learn-to-train', 'stars_1_5', 'Belum ditetapkan. Lengkapi mode penilaian sebelum LP bisa dibuat.')
) AS v(code, mode, note) ON v.code = s.code
WHERE NOT EXISTS (
  SELECT 1 FROM public.blueprint_stage_versions x WHERE x.stage_id = s.id
);

DO $$
DECLARE
  v_id uuid;
  g_id uuid;
BEGIN
  -- MOVE slots / rules only if version has no slots yet
  SELECT v.id INTO v_id
  FROM public.blueprint_stage_versions v
  JOIN public.blueprint_stages s ON s.id = v.stage_id
  WHERE s.code = 'move'
  ORDER BY v.effective_from DESC
  LIMIT 1;
  IF v_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.blueprint_session_slots WHERE version_id = v_id) THEN
    INSERT INTO public.blueprint_session_slots (version_id, slot_key, name, duration_min, sort_order, is_locked) VALUES
      (v_id, 'opening', 'Opening', 5, 0, true),
      (v_id, 'warm', 'Pemanasan', 8, 1, false),
      (v_id, 'skill', 'Skill fokus', 12, 2, false),
      (v_id, 'game', 'Game', 12, 3, false),
      (v_id, 'psy', 'Psy/sosial', 8, 4, false),
      (v_id, 'cool', 'Pendinginan', 5, 5, false),
      (v_id, 'closing', 'Closing', 5, 6, true);
    INSERT INTO public.blueprint_required_rules (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Rasio 1:6', 'Rasio pelatih : anak maksimal 1 : 6', 0),
      (v_id, 'Alat aman', 'Alat kecil tidak boleh ditelan; cek sebelum sesi', 1),
      (v_id, 'Transisi tenang', 'Satu transisi tenang antara setiap balok', 2);
    INSERT INTO public.blueprint_guard_groups (version_id, group_key, minimum) VALUES
      (v_id, 'A', 2), (v_id, 'B', 2), (v_id, 'C', 1);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'A';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Berdiri bantuan', 'Berdiri dengan bantuan', 0),
      (g_id, 'Langkah samping', 'Melangkah ke samping', 1),
      (g_id, 'Meniru kasar', 'Meniru gerakan kasar', 2);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'B';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Duduk-berdiri', 'Duduk–berdiri', 0),
      (g_id, 'Merangkak terarah', 'Merangkak/melata terarah', 1),
      (g_id, 'Lempar bawah', 'Melempar bawah', 2),
      (g_id, 'Tendang diam', 'Menendang bola diam', 3);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'C';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Menunggu giliran', 'Menunggu giliran', 0),
      (g_id, 'Kontak mata', 'Kontak mata saat dipanggil', 1),
      (g_id, 'Melepas orang tua', 'Melepas orang tua di pintu', 2);
    INSERT INTO public.blueprint_transition_criteria (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Usia 4 tahun', 'Usia memasuki 4 tahun, atau', 0),
      (v_id, 'Mandiri 45 menit', 'Anak mandiri mengikuti sesi 45 menit tanpa pendamping terus-menerus', 1),
      (v_id, 'Skill dasar MOVE', 'Observasi skill dasar ≥ 2 pada 4 dari 6 item MOVE', 2);
  END IF;

  SELECT v.id INTO v_id
  FROM public.blueprint_stage_versions v
  JOIN public.blueprint_stages s ON s.id = v.stage_id
  WHERE s.code = 'active-start'
  ORDER BY v.effective_from DESC LIMIT 1;
  IF v_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.blueprint_session_slots WHERE version_id = v_id) THEN
    INSERT INTO public.blueprint_session_slots (version_id, slot_key, name, duration_min, sort_order, is_locked) VALUES
      (v_id, 'opening', 'Opening', 5, 0, true),
      (v_id, 'warm', 'Pemanasan', 8, 1, false),
      (v_id, 'skill', 'Skill fokus', 15, 2, false),
      (v_id, 'game', 'Game', 12, 3, false),
      (v_id, 'psy', 'Psy/sosial', 8, 4, false),
      (v_id, 'cool', 'Pendinginan', 5, 5, false),
      (v_id, 'closing', 'Closing', 5, 6, true);
    INSERT INTO public.blueprint_required_rules (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Skill lokomotor + object', 'Setiap sesi memuat 1 skill lokomotor dan 1 object control', 0),
      (v_id, 'Game bukan skill', 'Game tidak boleh menggantikan skill fokus', 1),
      (v_id, 'Feedback singkat', 'Feedback singkat, 1 isyarat per anak', 2);
    INSERT INTO public.blueprint_guard_groups (version_id, group_key, minimum) VALUES
      (v_id, 'A', 3), (v_id, 'B', 2), (v_id, 'C', 2);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'A';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Lari terarah', 'Lari terarah', 0),
      (g_id, 'Loncat dua kaki', 'Loncat dua kaki', 1),
      (g_id, 'Lempar atas', 'Lempar atas', 2),
      (g_id, 'Tangkap bola besar', 'Tangkap bola besar', 3);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'B';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Keseimbangan 5 dtk', 'Keseimbangan 5 dtk', 0),
      (g_id, 'Hop 3 langkah', 'Hop 3 langkah', 1),
      (g_id, 'Tendang sasaran', 'Menendang ke sasaran', 2),
      (g_id, 'Menggiring 4 m', 'Menggiring 4 m', 3);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'C';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Antri', 'Antri tanpa dorong', 0),
      (g_id, 'Menerima kalah', 'Menerima giliran kalah', 1),
      (g_id, 'Minta bantuan', 'Minta bantuan dengan kata', 2);
    INSERT INTO public.blueprint_transition_criteria (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Usia 6 tahun', 'Usia 6 tahun dan', 0),
      (v_id, '3 item bintang 3', 'Minimal 3 item efisiensi di bintang 3, dan', 1),
      (v_id, 'Hadir 80%', 'Hadir ≥ 80% pada 8 minggu terakhir', 2);
  END IF;

  SELECT v.id INTO v_id
  FROM public.blueprint_stage_versions v
  JOIN public.blueprint_stages s ON s.id = v.stage_id
  WHERE s.code = 'fundamentals'
  ORDER BY v.effective_from DESC LIMIT 1;
  IF v_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.blueprint_session_slots WHERE version_id = v_id) THEN
    INSERT INTO public.blueprint_session_slots (version_id, slot_key, name, duration_min, sort_order, is_locked) VALUES
      (v_id, 'opening', 'Opening', 5, 0, true),
      (v_id, 'warm', 'Pemanasan', 8, 1, false),
      (v_id, 'skill', 'Skill fokus', 15, 2, false),
      (v_id, 'game', 'Game', 12, 3, false),
      (v_id, 'psy', 'Psy/sosial', 8, 4, false),
      (v_id, 'cool', 'Pendinginan', 5, 5, false),
      (v_id, 'closing', 'Closing', 5, 6, true);
    INSERT INTO public.blueprint_required_rules (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Objektif primer', 'Skill fokus memakai 1 objektif primer dari library', 0),
      (v_id, 'Tanpa balok ekstra', 'Tidak menambah balok di luar struktur sesi', 1),
      (v_id, 'Pendinginan wajib', 'Pendinginan wajib ada, tidak boleh dipotong untuk game', 2);
    INSERT INTO public.blueprint_guard_groups (version_id, group_key, minimum) VALUES
      (v_id, 'A', 3), (v_id, 'B', 2), (v_id, 'C', 2);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'A';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Skip berirama', 'Skip berirama', 0),
      (g_id, 'Lompat tali 8x', 'Lompat tali 8x', 1),
      (g_id, 'Lempar akurat 4 m', 'Lempar akurat 4 m', 2),
      (g_id, 'Tangkap bola tenis', 'Tangkap bola tenis', 3),
      (g_id, 'Tendang bergerak', 'Tendang bola bergerak', 4);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'B';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Pivot', 'Pivot', 0),
      (g_id, 'Change of direction', 'Change of direction', 1),
      (g_id, 'Dribble 8 m', 'Dribble 8 m', 2),
      (g_id, 'Strike raket/stick', 'Strike dengan raket/stick', 3);
    SELECT id INTO g_id FROM public.blueprint_guard_groups WHERE version_id = v_id AND group_key = 'C';
    INSERT INTO public.blueprint_group_criteria (group_id, checker_name, detail, sort_order) VALUES
      (g_id, 'Peran tim mini', 'Peran dalam tim mini', 0),
      (g_id, 'Pujian rekan', 'Memberi pujian rekan', 1),
      (g_id, 'Ikut aturan wasit', 'Mengikuti aturan wasit', 2);
    INSERT INTO public.blueprint_transition_criteria (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Usia 8–9', 'Usia 8–9 tahun, dan', 0),
      (v_id, '4 item bintang 3', '4 item efisiensi di bintang 3 atau lebih, dan', 1),
      (v_id, 'Sesi 60 menit', 'Siap sesi 60 menit dengan instruksi kompleks', 2);
  END IF;

  SELECT v.id INTO v_id
  FROM public.blueprint_stage_versions v
  JOIN public.blueprint_stages s ON s.id = v.stage_id
  WHERE s.code = 'learn-to-train'
  ORDER BY v.effective_from DESC LIMIT 1;
  IF v_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.blueprint_session_slots WHERE version_id = v_id) THEN
    INSERT INTO public.blueprint_session_slots (version_id, slot_key, name, duration_min, sort_order, is_locked) VALUES
      (v_id, 'opening', 'Opening', 5, 0, true),
      (v_id, 'warm', 'Pemanasan', 0, 1, false),
      (v_id, 'skill', 'Skill fokus', 0, 2, false),
      (v_id, 'game', 'Game', 0, 3, false),
      (v_id, 'psy', 'Psy/sosial', 0, 4, false),
      (v_id, 'cool', 'Pendinginan', 0, 5, false),
      (v_id, 'closing', 'Closing', 5, 6, true);
    INSERT INTO public.blueprint_required_rules (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Struktur rancangan', 'Struktur sesi masih rancangan. Guardrail wajib belum ditinjau.', 0);
    INSERT INTO public.blueprint_guard_groups (version_id, group_key, minimum) VALUES
      (v_id, 'A', 0), (v_id, 'B', 0), (v_id, 'C', 0);
    INSERT INTO public.blueprint_transition_criteria (version_id, checker_name, detail, sort_order) VALUES
      (v_id, 'Transisi belum disusun', 'Kriteria naik stage belum disusun.', 0);
  END IF;
END $$;

ALTER TABLE public.blueprint_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_stage_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_session_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_required_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_guard_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_group_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_transition_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_stage_lp_refs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage blueprint stages" ON public.blueprint_stages;
CREATE POLICY "Staff can manage blueprint stages"
  ON public.blueprint_stages FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint stage versions" ON public.blueprint_stage_versions;
CREATE POLICY "Staff can manage blueprint stage versions"
  ON public.blueprint_stage_versions FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint session slots" ON public.blueprint_session_slots;
CREATE POLICY "Staff can manage blueprint session slots"
  ON public.blueprint_session_slots FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint required rules" ON public.blueprint_required_rules;
CREATE POLICY "Staff can manage blueprint required rules"
  ON public.blueprint_required_rules FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint guard groups" ON public.blueprint_guard_groups;
CREATE POLICY "Staff can manage blueprint guard groups"
  ON public.blueprint_guard_groups FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint group criteria" ON public.blueprint_group_criteria;
CREATE POLICY "Staff can manage blueprint group criteria"
  ON public.blueprint_group_criteria FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint transition criteria" ON public.blueprint_transition_criteria;
CREATE POLICY "Staff can manage blueprint transition criteria"
  ON public.blueprint_transition_criteria FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage blueprint stage lp refs" ON public.blueprint_stage_lp_refs;
CREATE POLICY "Staff can manage blueprint stage lp refs"
  ON public.blueprint_stage_lp_refs FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_stages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_stage_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_session_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_required_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_guard_groups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_group_criteria TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_transition_criteria TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.blueprint_stage_lp_refs TO authenticated;

NOTIFY pgrst, 'reload schema';
