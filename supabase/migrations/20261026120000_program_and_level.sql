-- Program & Level (Library)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang halaman /library/program-level.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, paket, invoice,
-- blueprint mock, FMS, rooms, atau cabang yang sudah ada.
--
-- =============================================================================
-- MODEL DATA
-- =============================================================================
-- curriculum_programs
--   Katalog program (contoh: Kids, Baby). Admin yang membuat. is_active=false = arsip.
--
-- curriculum_levels
--   Level umur milik satu program. sort_order = urutan tampilan.
--
-- curriculum_stages
--   Stage blueprint kurikulum yang bisa dipilih admin (bukan data hardcode).
--
-- curriculum_test_items
--   Katalog item test. Dipakai ulang antar level.
--
-- curriculum_level_versions
--   Versi konfigurasi Program × Level. Tanggal efektif = kapan versi mulai berlaku.
--   Versi lama tidak diubah; penilaian tersimpan merujuk version_id.
--   Field versi: umur min/max (bulan), stage, kapasitas, rasio, mode rasio.
--
-- curriculum_version_items
--   Item test yang dinilai di versi ini, plus urutan.
--
-- curriculum_version_norms
--   Norma per item × gender (male/female) berupa rentang nilai min–max.
--
-- curriculum_version_report_sections
--   Bagian laporan perkembangan: nama, tampil/tidak, urutan.
--
-- curriculum_level_enrollments
--   Anak yang memakai level. Dipakai untuk hitung "sedang dipakai" dan arsip.
--   Menyimpan config_version_id saat daftar (snapshot).
--
-- curriculum_assessment_snapshots
--   Hasil penilaian yang mengunci version_id. Perubahan norma baru tidak
--   menimpa baris ini.
--
-- =============================================================================
-- ELIGIBILITY UMUR
-- =============================================================================
-- Umur dihitung sebagai bulan genap (completed months) pada tanggal daftar.
-- Eligible jika min_months <= umur <= max_months (kedua batas inklusif).
-- Anak tepat di batas (mis. 4 tahun 0 bulan) MASUK.
--
-- =============================================================================
-- PENEGAKAN RASIO
-- =============================================================================
-- max_anak = floor(jumlah_pengajar * rasio_peserta / rasio_pengajar)
-- Contoh 2 pengajar, rasio 1:8 → max 16 anak.
-- warning: boleh lanjut, sistem hanya memperingatkan.
-- block:   pendaftaran ditolak jika melebihi max.
-- Mode bisa berbeda per kombinasi Program × Level (tersimpan di versi).
--
-- =============================================================================
-- EDGE CASE
-- =============================================================================
-- 1. Anak tepat di batas umur → eligible.
-- 2. Norma diubah di tengah term → buat versi baru bertanggal efektif;
--    snapshot penilaian lama tetap memakai version_id lama.
-- 3. Norma salah satu gender kosong → status "perlu perhatian", bukan ditolak simpan.
-- 4. Rentang umur tumpang tindih dalam satu program → peringatan, tidak diblokir.
-- 5. Program/level yang punya enrollment atau snapshot tidak boleh dihapus, hanya diarsipkan.
-- 6. Dua versi dengan tanggal efektif sama pada level yang sama ditolak (unique).
--
-- =============================================================================
-- KRITERIA PENERIMAAN (Given / When / Then)
-- =============================================================================
-- G1 Given level umur 4:0–6:11, When anak berumur 4 tahun 0 bulan didaftarkan,
--    Then eligible.
-- G2 Given level umur 4:0–6:11, When anak berumur 7 tahun 0 bulan didaftarkan,
--    Then ditolak.
-- G3 Given rasio 1:8 mode blokir dan 1 pengajar 8 anak, When anak ke-9 didaftarkan,
--    Then ditolak.
-- G4 Given rasio 1:8 mode warning dan 1 pengajar 8 anak, When anak ke-9 didaftarkan,
--    Then diizinkan dengan peringatan.
-- G5 Given penilaian tersimpan pada versi A, When norma diubah jadi versi B,
--    Then snapshot versi A tidak berubah.
-- G6 Given dua level aktif di program yang sama dengan umur tumpang tindih,
--    When admin menyimpan, Then muncul peringatan tumpang tindih, simpan tetap boleh.
-- G7 Given level dipakai 1 anak aktif, When admin memilih Hapus, Then ditolak
--    dan hanya Arsipkan yang tersedia.

CREATE TABLE IF NOT EXISTS public.curriculum_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_programs_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.curriculum_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_stages_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.curriculum_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.curriculum_programs(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_levels_program_name_unique UNIQUE (program_id, name)
);

CREATE TABLE IF NOT EXISTS public.curriculum_test_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  unit text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_test_items_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.curriculum_level_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE CASCADE,
  effective_from date NOT NULL,
  age_min_months integer,
  age_max_months integer,
  stage_id uuid REFERENCES public.curriculum_stages(id) ON DELETE SET NULL,
  capacity integer,
  ratio_teachers integer,
  ratio_students integer,
  ratio_mode text CHECK (ratio_mode IS NULL OR ratio_mode IN ('warning', 'block')),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_level_versions_unique UNIQUE (level_id, effective_from),
  CONSTRAINT curriculum_level_versions_age_ok CHECK (
    age_min_months IS NULL OR age_max_months IS NULL OR age_min_months <= age_max_months
  ),
  CONSTRAINT curriculum_level_versions_age_nonneg CHECK (
    (age_min_months IS NULL OR age_min_months >= 0) AND
    (age_max_months IS NULL OR age_max_months >= 0)
  ),
  CONSTRAINT curriculum_level_versions_capacity_ok CHECK (capacity IS NULL OR capacity >= 1),
  CONSTRAINT curriculum_level_versions_ratio_ok CHECK (
    (ratio_teachers IS NULL OR ratio_teachers >= 1) AND
    (ratio_students IS NULL OR ratio_students >= 1)
  )
);

CREATE TABLE IF NOT EXISTS public.curriculum_version_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.curriculum_level_versions(id) ON DELETE CASCADE,
  test_item_id uuid NOT NULL REFERENCES public.curriculum_test_items(id) ON DELETE RESTRICT,
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT curriculum_version_items_unique UNIQUE (version_id, test_item_id)
);

CREATE TABLE IF NOT EXISTS public.curriculum_version_norms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.curriculum_level_versions(id) ON DELETE CASCADE,
  test_item_id uuid NOT NULL REFERENCES public.curriculum_test_items(id) ON DELETE RESTRICT,
  gender text NOT NULL CHECK (gender IN ('male', 'female')),
  min_value numeric,
  max_value numeric,
  CONSTRAINT curriculum_version_norms_unique UNIQUE (version_id, test_item_id, gender),
  CONSTRAINT curriculum_version_norms_range_ok CHECK (
    min_value IS NULL OR max_value IS NULL OR min_value <= max_value
  )
);

CREATE TABLE IF NOT EXISTS public.curriculum_version_report_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.curriculum_level_versions(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT curriculum_version_report_sections_unique UNIQUE (version_id, name)
);

CREATE TABLE IF NOT EXISTS public.curriculum_level_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE RESTRICT,
  config_version_id uuid REFERENCES public.curriculum_level_versions(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  started_at date NOT NULL DEFAULT CURRENT_DATE,
  ended_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.curriculum_assessment_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  level_id uuid NOT NULL REFERENCES public.curriculum_levels(id) ON DELETE RESTRICT,
  config_version_id uuid NOT NULL REFERENCES public.curriculum_level_versions(id) ON DELETE RESTRICT,
  assessed_on date NOT NULL DEFAULT CURRENT_DATE,
  scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS curriculum_levels_program_id_idx
  ON public.curriculum_levels (program_id, sort_order);
CREATE INDEX IF NOT EXISTS curriculum_level_versions_level_id_idx
  ON public.curriculum_level_versions (level_id, effective_from DESC);
CREATE INDEX IF NOT EXISTS curriculum_version_items_version_id_idx
  ON public.curriculum_version_items (version_id, sort_order);
CREATE INDEX IF NOT EXISTS curriculum_version_norms_version_id_idx
  ON public.curriculum_version_norms (version_id);
CREATE INDEX IF NOT EXISTS curriculum_version_report_sections_version_id_idx
  ON public.curriculum_version_report_sections (version_id, sort_order);
CREATE INDEX IF NOT EXISTS curriculum_level_enrollments_level_idx
  ON public.curriculum_level_enrollments (level_id, status);
CREATE INDEX IF NOT EXISTS curriculum_assessment_snapshots_version_idx
  ON public.curriculum_assessment_snapshots (config_version_id);

CREATE OR REPLACE FUNCTION public.curriculum_age_months(p_dob date, p_as_of date DEFAULT CURRENT_DATE)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_dob IS NULL OR p_as_of IS NULL THEN NULL
    ELSE GREATEST(
      (
        EXTRACT(YEAR FROM age(p_as_of, p_dob)) * 12
        + EXTRACT(MONTH FROM age(p_as_of, p_dob))
      )::integer,
      0
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.curriculum_is_age_eligible(
  p_dob date,
  p_min_months integer,
  p_max_months integer,
  p_as_of date DEFAULT CURRENT_DATE
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    p_min_months IS NOT NULL
    AND p_max_months IS NOT NULL
    AND public.curriculum_age_months(p_dob, p_as_of) BETWEEN p_min_months AND p_max_months;
$$;

CREATE OR REPLACE FUNCTION public.curriculum_ratio_decision(
  p_teachers integer,
  p_current_students integer,
  p_incoming integer,
  p_ratio_teachers integer,
  p_ratio_students integer,
  p_mode text
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  max_students integer;
  next_count integer;
BEGIN
  IF p_teachers IS NULL OR p_teachers < 1 OR p_ratio_teachers IS NULL OR p_ratio_students IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'status', 'block', 'message', 'Rasio belum diatur');
  END IF;
  max_students := floor(p_teachers * p_ratio_students::numeric / p_ratio_teachers)::integer;
  next_count := COALESCE(p_current_students, 0) + COALESCE(p_incoming, 0);
  IF next_count <= max_students THEN
    RETURN jsonb_build_object('ok', true, 'status', 'ok', 'max', max_students, 'next', next_count);
  END IF;
  IF p_mode = 'warning' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'status', 'warning',
      'max', max_students,
      'next', next_count,
      'message', format(
        'Rasio terlampaui (%s pengajar untuk %s anak, batas %s). Boleh lanjut dengan peringatan.',
        p_teachers, next_count, max_students
      )
    );
  END IF;
  RETURN jsonb_build_object(
    'ok', false,
    'status', 'block',
    'max', max_students,
    'next', next_count,
    'message', format(
      'Tidak bisa menambah anak. Rasio %s:%s membatasi %s anak untuk %s pengajar.',
      p_ratio_teachers, p_ratio_students, max_students, p_teachers
    )
  );
END;
$$;

ALTER TABLE public.curriculum_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_test_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_level_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_version_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_version_norms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_version_report_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_level_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_assessment_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage curriculum programs" ON public.curriculum_programs;
CREATE POLICY "Staff can manage curriculum programs"
  ON public.curriculum_programs FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum stages" ON public.curriculum_stages;
CREATE POLICY "Staff can manage curriculum stages"
  ON public.curriculum_stages FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum levels" ON public.curriculum_levels;
CREATE POLICY "Staff can manage curriculum levels"
  ON public.curriculum_levels FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum test items" ON public.curriculum_test_items;
CREATE POLICY "Staff can manage curriculum test items"
  ON public.curriculum_test_items FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum level versions" ON public.curriculum_level_versions;
CREATE POLICY "Staff can manage curriculum level versions"
  ON public.curriculum_level_versions FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum version items" ON public.curriculum_version_items;
CREATE POLICY "Staff can manage curriculum version items"
  ON public.curriculum_version_items FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum version norms" ON public.curriculum_version_norms;
CREATE POLICY "Staff can manage curriculum version norms"
  ON public.curriculum_version_norms FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum report sections" ON public.curriculum_version_report_sections;
CREATE POLICY "Staff can manage curriculum report sections"
  ON public.curriculum_version_report_sections FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum enrollments" ON public.curriculum_level_enrollments;
CREATE POLICY "Staff can manage curriculum enrollments"
  ON public.curriculum_level_enrollments FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage curriculum snapshots" ON public.curriculum_assessment_snapshots;
CREATE POLICY "Staff can manage curriculum snapshots"
  ON public.curriculum_assessment_snapshots FOR ALL TO authenticated
  USING (public.is_staff_user())
  WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_stages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_levels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_test_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_level_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_version_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_version_norms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_version_report_sections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_level_enrollments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curriculum_assessment_snapshots TO authenticated;

GRANT EXECUTE ON FUNCTION public.curriculum_age_months(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.curriculum_is_age_eligible(date, integer, integer, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.curriculum_ratio_decision(integer, integer, integer, integer, integer, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
