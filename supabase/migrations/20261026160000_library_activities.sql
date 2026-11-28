-- Library aktivitas resep (Library · Blueprint & Norms · tab Library)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, paket, invoice,
-- FMS, rooms, cabang, class, stok, blueprint_*, norm_*, atau curriculum_*.
-- Disarankan sudah menjalankan 20261026140000_blueprint_stage_rules.sql
-- agar stage bisa dipilih. Jika belum, tab tetap terbuka; daftar stage kosong.
--
-- =============================================================================
-- RINGKASAN KONTRAK 3
-- =============================================================================
-- Tab Library adalah katalog aktivitas berversi untuk resep sesi. Dipakai
-- Lesson plan (nanti) lewat version_id. LP terbit menyimpan snapshot versi;
-- draft memakai versi terbaru dan ditandai "Perlu dicek ulang" bila aktivitas
-- berubah. Aktivitas terbit tidak dihapus, hanya diarsipkan. Isi otomatis
-- hanya memilih aktivitas Aktif, stage cocok, slot cocok, dan punya kriteria.
--
-- =============================================================================
-- MODEL DATA
-- =============================================================================
-- asset_kinds
--   Master jenis alat Class & aset. Library memilih dari sini, tidak diketik.
--   kind small = alat kecil (bisa jumlah), large = aset class (tanpa jumlah).
--   is_active false = diarsipkan; baris Library yang merujuk tetap ada.
--
-- library_settings
--   min_sesi_feedback_ditampilkan: di bawah angka ini, feedback tampil mentah.
--
-- library_activities
--   Identitas. status active | archived. updated_at untuk kunci optimis
--   (dua orang mengedit).
--
-- library_activity_versions
--   Snapshot nama, deskripsi, durasi default + rentang opsional.
--
-- library_activity_slots
--   Tipe slot yang boleh diisi: warm, skill, game, cool.
--   Opening/Closing/Psy tidak memakai aktivitas.
--
-- library_activity_stages
--   Stage yang berlaku (satu atau lebih). Merujuk blueprint_stages bila ada.
--
-- library_activity_criteria
--   Checker name dari katalog Blueprint. Dicocokkan by nama (ID Blueprint
--   berganti tiap versi stage).
--
-- library_activity_tools
--   qty_mode: fixed | per_child | present (alat besar, tanpa jumlah).
--
-- library_activity_tags
--   Tag tambahan bebas.
--
-- library_activity_lp_refs
--   Jejak LP. Diisi modul Lesson plan. is_published membedakan terbit/draft.
--   needs_recheck / slot_needs_replace diisi saat aktivitas diubah/diarsipkan.
--
-- library_activity_feedback
--   Ringkasan Ya/Sebagian/Tidak per periode. Diisi pipeline Prompt 5.
--
-- =============================================================================
-- ALUR
-- =============================================================================
-- Buat: insert activity active + version 1.
-- Ubah: bila ada LP terbit, insert versi baru. Draft refs → needs_recheck.
--        bila belum dipakai terbit, versi terbaru boleh di-update.
-- Arsip: status archived. Draft refs → slot_needs_replace (blokir Terbitkan).
-- Hapus: hanya jika 0 LP terbit dan 0 draft.
--
-- =============================================================================
-- KRITERIA PENERIMAAN
-- =============================================================================
-- G1 Given aktivitas belum dipakai LP, When admin mengisi nama+slot+stage dan
--    simpan, Then tersimpan sebagai versi 1 status Aktif.
-- G2 Given aktivitas dipakai 3 LP terbit, When admin mengubah durasi, Then
--    versi baru dibuat dan 3 LP terbit tetap merujuk versi lama.
-- G3 Given 2 draft memakai aktivitas, When admin menyimpan versi baru, Then
--    muncul daftar 2 draft terdampak dan refs mendapat needs_recheck.
-- G4 Given draft memakai aktivitas, When aktivitas diarsipkan, Then slot draft
--    slot_needs_replace = true (blokir Terbitkan sampai diganti).
-- G5 Given aktivitas tanpa kriteria, When disimpan, Then status "tanpa kriteria"
--    dan isEligibleForAutoFill = false.
-- G6 Given kriteria "Skip berirama" diarsipkan di Blueprint, When Library
--    dimuat, Then aktivitas yang memakainya bertanda "perlu ditinjau".
-- G7 Given jenis alat Cone diarsipkan di master, When aktivitas yang memakai
--    Cone dibuka, Then alat ditandai arsip, tidak dihapus diam-diam.
-- G8 Given dua staf mengedit, When yang kedua menyimpan setelah yang pertama,
--    Then simpan ditolak: muat ulang dulu.
--
-- =============================================================================
-- EDGE CASE
-- =============================================================================
-- 1. Jenis alat dihapus/diarsip dari master: baris tool tetap, ditandai arsip.
-- 2. Kriteria diarsipkan di Blueprint: aktivitas "perlu ditinjau".
-- 3. Aktivitas dipakai banyak draft: dialog daftar terdampak sebelum simpan.
-- 4. Dua orang mengedit: updated_at tidak cocok → tolak simpan.

CREATE TABLE IF NOT EXISTS public.asset_kinds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('small', 'large')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asset_kinds_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.library_settings (
  id text PRIMARY KEY DEFAULT 'default',
  min_sesi_feedback_ditampilkan integer NOT NULL DEFAULT 8 CHECK (min_sesi_feedback_ditampilkan >= 0)
);

INSERT INTO public.library_settings (id, min_sesi_feedback_ditampilkan)
VALUES ('default', 8)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.library_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.library_activity_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.library_activities(id) ON DELETE CASCADE,
  version_no integer NOT NULL CHECK (version_no >= 1),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_min integer NOT NULL DEFAULT 0 CHECK (duration_min >= 0),
  duration_min_range integer CHECK (duration_min_range IS NULL OR duration_min_range >= 0),
  duration_max_range integer CHECK (duration_max_range IS NULL OR duration_max_range >= 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT library_activity_versions_unique UNIQUE (activity_id, version_no),
  CONSTRAINT library_activity_versions_range_ok CHECK (
    duration_min_range IS NULL OR duration_max_range IS NULL OR duration_min_range <= duration_max_range
  )
);

CREATE TABLE IF NOT EXISTS public.library_activity_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE CASCADE,
  slot_key text NOT NULL CHECK (slot_key IN ('warm', 'skill', 'game', 'cool')),
  CONSTRAINT library_activity_slots_unique UNIQUE (version_id, slot_key)
);

CREATE TABLE IF NOT EXISTS public.library_activity_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL,
  CONSTRAINT library_activity_stages_unique UNIQUE (version_id, stage_id)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'blueprint_stages'
  ) THEN
    BEGIN
      ALTER TABLE public.library_activity_stages
        ADD CONSTRAINT library_activity_stages_stage_fk
        FOREIGN KEY (stage_id) REFERENCES public.blueprint_stages(id) ON DELETE RESTRICT;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.library_activity_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE CASCADE,
  checker_name text NOT NULL,
  CONSTRAINT library_activity_criteria_unique UNIQUE (version_id, checker_name)
);

CREATE TABLE IF NOT EXISTS public.library_activity_tools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE CASCADE,
  asset_kind_id uuid NOT NULL REFERENCES public.asset_kinds(id) ON DELETE RESTRICT,
  qty_mode text NOT NULL CHECK (qty_mode IN ('fixed', 'per_child', 'present')),
  quantity numeric CHECK (quantity IS NULL OR quantity >= 0),
  CONSTRAINT library_activity_tools_unique UNIQUE (version_id, asset_kind_id),
  CONSTRAINT library_activity_tools_qty_ok CHECK (
    (qty_mode = 'present' AND quantity IS NULL) OR
    (qty_mode IN ('fixed', 'per_child') AND quantity IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.library_activity_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE CASCADE,
  tag text NOT NULL,
  CONSTRAINT library_activity_tags_unique UNIQUE (version_id, tag)
);

CREATE TABLE IF NOT EXISTS public.library_activity_lp_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.library_activities(id) ON DELETE RESTRICT,
  version_id uuid NOT NULL REFERENCES public.library_activity_versions(id) ON DELETE RESTRICT,
  lesson_id uuid,
  is_published boolean NOT NULL DEFAULT false,
  needs_recheck boolean NOT NULL DEFAULT false,
  slot_needs_replace boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.library_activity_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.library_activities(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  yes_count integer NOT NULL DEFAULT 0 CHECK (yes_count >= 0),
  partial_count integer NOT NULL DEFAULT 0 CHECK (partial_count >= 0),
  no_count integer NOT NULL DEFAULT 0 CHECK (no_count >= 0),
  session_count integer NOT NULL DEFAULT 0 CHECK (session_count >= 0),
  CONSTRAINT library_activity_feedback_unique UNIQUE (activity_id, period_start, period_end)
);

CREATE INDEX IF NOT EXISTS library_activity_versions_activity_idx
  ON public.library_activity_versions (activity_id, version_no DESC);
CREATE INDEX IF NOT EXISTS library_activity_slots_version_idx
  ON public.library_activity_slots (version_id);
CREATE INDEX IF NOT EXISTS library_activity_stages_version_idx
  ON public.library_activity_stages (version_id);
CREATE INDEX IF NOT EXISTS library_activity_criteria_version_idx
  ON public.library_activity_criteria (version_id);
CREATE INDEX IF NOT EXISTS library_activity_tools_version_idx
  ON public.library_activity_tools (version_id);
CREATE INDEX IF NOT EXISTS library_activity_tags_version_idx
  ON public.library_activity_tags (version_id);
CREATE INDEX IF NOT EXISTS library_activity_lp_refs_activity_idx
  ON public.library_activity_lp_refs (activity_id, is_published);
CREATE INDEX IF NOT EXISTS library_activity_feedback_activity_idx
  ON public.library_activity_feedback (activity_id, period_start);

INSERT INTO public.asset_kinds (name, kind)
VALUES
  ('Cone', 'small'),
  ('Hoop', 'small'),
  ('Bola', 'small'),
  ('Matras', 'large'),
  ('Balok keseimbangan', 'large')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.asset_kinds (name, kind)
SELECT DISTINCT btrim(name), 'small'
FROM public.branch_supplies
WHERE btrim(name) <> ''
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.asset_kinds (name, kind)
SELECT DISTINCT btrim(name), 'large'
FROM public.branch_class_assets
WHERE btrim(name) <> ''
ON CONFLICT (name) DO NOTHING;

ALTER TABLE public.asset_kinds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_lp_refs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_activity_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage asset kinds" ON public.asset_kinds;
CREATE POLICY "Staff can manage asset kinds"
  ON public.asset_kinds FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library settings" ON public.library_settings;
CREATE POLICY "Staff can manage library settings"
  ON public.library_settings FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activities" ON public.library_activities;
CREATE POLICY "Staff can manage library activities"
  ON public.library_activities FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity versions" ON public.library_activity_versions;
CREATE POLICY "Staff can manage library activity versions"
  ON public.library_activity_versions FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity slots" ON public.library_activity_slots;
CREATE POLICY "Staff can manage library activity slots"
  ON public.library_activity_slots FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity stages" ON public.library_activity_stages;
CREATE POLICY "Staff can manage library activity stages"
  ON public.library_activity_stages FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity criteria" ON public.library_activity_criteria;
CREATE POLICY "Staff can manage library activity criteria"
  ON public.library_activity_criteria FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity tools" ON public.library_activity_tools;
CREATE POLICY "Staff can manage library activity tools"
  ON public.library_activity_tools FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity tags" ON public.library_activity_tags;
CREATE POLICY "Staff can manage library activity tags"
  ON public.library_activity_tags FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity lp refs" ON public.library_activity_lp_refs;
CREATE POLICY "Staff can manage library activity lp refs"
  ON public.library_activity_lp_refs FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage library activity feedback" ON public.library_activity_feedback;
CREATE POLICY "Staff can manage library activity feedback"
  ON public.library_activity_feedback FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.asset_kinds TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_stages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_criteria TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_tools TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_lp_refs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.library_activity_feedback TO authenticated;

NOTIFY pgrst, 'reload schema';
