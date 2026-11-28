-- Norma penilaian (Library · Blueprint & Norms · tab Norma)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Setelah sukses, muat ulang /library/blueprint-norms.
-- Aman dijalankan ulang (idempotent). Tidak mengubah data siswa, paket, invoice,
-- FMS, rooms, cabang, blueprint_*, atau baris curriculum_*.
-- Tidak men-seed item dummy (Lari 10 m, loncat, dsb.). Item test, kelompok umur,
-- band bintang, dan observasi diisi dari data nyata di tab Norma / catalog
-- Program & Level yang sudah ada.
--
-- =============================================================================
-- RINGKASAN KONTRAK 2
-- =============================================================================
-- Tab Norma adalah satu-satunya tempat item test, kelompok umur, band bintang,
-- item observasi MOVE, dan label status parent dikelola. Penghitung
-- public.calculate_norm_star (SQL) dan calculateStar (TypeScript) adalah
-- satu-satunya sumber kebenaran. Modul assessment wajib memanggil fungsi itu
-- dan menyimpan version_id bersama hasilnya. Hasil lama tidak dihitung ulang.
--
-- =============================================================================
-- MODEL DATA
-- =============================================================================
-- norm_versions
--   Versi katalog. status draft | active. effective_from = tanggal tes yang
--   mulai memakai versi ini. Versi terpakai (ada di norm_assessment_refs)
--   tidak diubah isinya; simpan/aktifkan membuat versi baru.
--
-- norm_test_items
--   Nama, satuan, arah nilai (higher|lower), rentang valid.
--
-- norm_age_groups
--   Kelompok umur dalam bulan selesai. min inklusif, max eksklusif.
--   Tidak merujuk level Program & Level.
--
-- norm_star_bands
--   5 baris per kombinasi item × kelompok umur × gender. lower inklusif,
--   upper eksklusif. Urutan harus konsisten dengan arah nilai.
--
-- norm_status_labels
--   Pemetaan rentang skor ke label parent. mode stars_1_5 | observation_1_2_3.
--   Tidak ada label hardcode di aplikasi.
--
-- norm_observation_items
--   Item observasi MOVE (skala 1-2-3) plus deskripsi tiap skor.
--
-- norm_assessment_refs
--   Jejak hasil assessment yang memakai version_id. Diisi modul assessment.
--
-- =============================================================================
-- ALGORITMA PENGHITUNG (5 contoh, termasuk tepat di batas)
-- =============================================================================
-- Umur = bulan selesai dari tanggal lahir s.d. tanggal tes.
-- Pilih versi active dengan effective_from terbaru yang <= tanggal tes.
-- Gender wajib. Nilai di luar rentang valid = perlu verifikasi (tanpa bintang).
-- Umur di luar semua kelompok = "Di luar norma" (tanpa bintang).
-- Band: lower <= nilai < upper.
--
-- Contoh (bukan data yang di-insert): Lari 10 m, L, 4–5 th, lower is better,
-- edges [2.0, 3.2, 3.5, 3.9, 4.3, 8.0] → ★5 [2.0,3.2) … ★1 [4.3,8.0)
--
-- E1 nilai 3.19 → ★5 (di dalam [2.0, 3.2))
-- E2 nilai 3.2  → ★4 (tepat batas atas ★5, masuk ★4)
-- E3 loncat jauh P 4 th 0 bln, 85 cm, higher, [65,80,95,110,125,250]
--    85 ≥ 80 dan < 95 → ★2
-- E4 umur 60 bln (tepat 5 th 0 bln) → kelompok 5–6, bukan 4–5
-- E5 umur 3 th, atau gender kosong, atau nilai 9.0 dtk (di luar 2–8)
--    → di luar norma / data anak belum lengkap / perlu verifikasi
--
-- =============================================================================
-- KRITERIA PENERIMAAN
-- =============================================================================
-- G1 Given band [3.2, 3.5) untuk ★4, When nilai = 3.2, Then bintang 4.
-- G2 Given kelompok 4–5 = [48, 60), When umur 60 bulan, Then kelompok 5–6.
-- G3 Given tidak ada kelompok untuk umur anak, When dihitung, Then
--    "Di luar norma" tanpa bintang, bukan dipaksa 1 atau 5.
-- G4 Given gender kosong, When dihitung, Then "Data anak belum lengkap".
-- G5 Given nilai di luar valid_min/valid_max, When dihitung, Then
--    "Perlu verifikasi" tanpa bintang.
-- G6 Given versi A dipakai assessment, When Q&D mengubah band dan Head
--    mengaktifkan, Then hasil lama tetap merujuk version_id A.
-- G7 Given item lengkap untuk L tetapi kosong untuk P, When matriks
--    dibuka, Then status item = perlu perhatian.
--
-- =============================================================================
-- EDGE CASE
-- =============================================================================
-- 1. Umur tepat di batas kelompok: masuk kelompok berikutnya (max eksklusif).
-- 2. Nilai tepat di batas band: masuk band berikutnya (upper eksklusif).
-- 3. Item belum lengkap salah satu gender: attention, penghitung
--    mengembalikan item_incomplete untuk kombinasi itu.
-- 4. Penggantian versi di tengah term: tes memakai versi effective_from
--    <= tanggal tes; hasil tersimpan tidak dihitung ulang.

CREATE TABLE IF NOT EXISTS public.norm_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL CHECK (status IN ('draft', 'active')),
  effective_from date NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_by uuid,
  activated_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.norm_test_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE CASCADE,
  name text NOT NULL,
  unit text NOT NULL DEFAULT '',
  direction text NOT NULL CHECK (direction IN ('higher', 'lower')),
  valid_min numeric NOT NULL,
  valid_max numeric NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT norm_test_items_name_unique UNIQUE (version_id, name),
  CONSTRAINT norm_test_items_range_ok CHECK (valid_min < valid_max)
);

CREATE TABLE IF NOT EXISTS public.norm_age_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE CASCADE,
  name text NOT NULL,
  min_months integer NOT NULL CHECK (min_months >= 0),
  max_months integer NOT NULL CHECK (max_months > 0),
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT norm_age_groups_span_ok CHECK (min_months < max_months),
  CONSTRAINT norm_age_groups_span_unique UNIQUE (version_id, min_months, max_months)
);

CREATE TABLE IF NOT EXISTS public.norm_star_bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE CASCADE,
  test_item_id uuid NOT NULL REFERENCES public.norm_test_items(id) ON DELETE CASCADE,
  age_group_id uuid NOT NULL REFERENCES public.norm_age_groups(id) ON DELETE CASCADE,
  gender text NOT NULL CHECK (gender IN ('male', 'female')),
  star integer NOT NULL CHECK (star BETWEEN 1 AND 5),
  lower_value numeric NOT NULL,
  upper_value numeric NOT NULL,
  CONSTRAINT norm_star_bands_unique UNIQUE (version_id, test_item_id, age_group_id, gender, star),
  CONSTRAINT norm_star_bands_span_ok CHECK (lower_value < upper_value)
);

CREATE TABLE IF NOT EXISTS public.norm_status_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('stars_1_5', 'observation_1_2_3')),
  min_score integer NOT NULL,
  max_score integer NOT NULL,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT norm_status_labels_span_ok CHECK (min_score <= max_score)
);

CREATE TABLE IF NOT EXISTS public.norm_observation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE CASCADE,
  name text NOT NULL,
  score_1_desc text NOT NULL DEFAULT '',
  score_2_desc text NOT NULL DEFAULT '',
  score_3_desc text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT norm_observation_items_name_unique UNIQUE (version_id, name)
);

CREATE TABLE IF NOT EXISTS public.norm_assessment_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.norm_versions(id) ON DELETE RESTRICT,
  assessed_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS norm_versions_status_idx
  ON public.norm_versions (status, effective_from DESC);
CREATE INDEX IF NOT EXISTS norm_test_items_version_idx
  ON public.norm_test_items (version_id, sort_order);
CREATE INDEX IF NOT EXISTS norm_age_groups_version_idx
  ON public.norm_age_groups (version_id, min_months);
CREATE INDEX IF NOT EXISTS norm_star_bands_lookup_idx
  ON public.norm_star_bands (version_id, test_item_id, age_group_id, gender, star);
CREATE INDEX IF NOT EXISTS norm_status_labels_version_idx
  ON public.norm_status_labels (version_id, mode, sort_order);
CREATE INDEX IF NOT EXISTS norm_observation_items_version_idx
  ON public.norm_observation_items (version_id, sort_order);
CREATE INDEX IF NOT EXISTS norm_assessment_refs_version_idx
  ON public.norm_assessment_refs (version_id);

-- Penghitung tunggal. Assessment wajib memanggil ini (atau calculateStar di klien
-- yang menyalin aturan yang sama) dan menyimpan version_id dari hasilnya.
CREATE OR REPLACE FUNCTION public.calculate_norm_star(
  p_item_id uuid,
  p_gender text,
  p_dob date,
  p_test_date date,
  p_value numeric
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_version public.norm_versions%ROWTYPE;
  v_item public.norm_test_items%ROWTYPE;
  v_group public.norm_age_groups%ROWTYPE;
  v_age integer;
  v_star integer;
  v_label text;
BEGIN
  IF p_gender IS NULL OR btrim(p_gender) = '' THEN
    RETURN jsonb_build_object(
      'kind', 'incomplete_child',
      'stars', NULL,
      'label', NULL,
      'version_id', NULL,
      'age_months', NULL,
      'message', 'Data anak belum lengkap'
    );
  END IF;

  SELECT * INTO v_version
  FROM public.norm_versions
  WHERE status = 'active' AND effective_from <= p_test_date
  ORDER BY effective_from DESC
  LIMIT 1;

  IF v_version.id IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'no_version',
      'stars', NULL,
      'label', NULL,
      'version_id', NULL,
      'age_months', NULL,
      'message', 'Belum ada versi norma yang aktif untuk tanggal tes ini'
    );
  END IF;

  IF p_dob IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'incomplete_child',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', NULL,
      'message', 'Data anak belum lengkap'
    );
  END IF;

  v_age := (EXTRACT(YEAR FROM age(p_test_date, p_dob)) * 12
         + EXTRACT(MONTH FROM age(p_test_date, p_dob)))::integer;
  IF v_age < 0 THEN
    v_age := 0;
  END IF;

  SELECT * INTO v_item
  FROM public.norm_test_items
  WHERE version_id = v_version.id AND id = p_item_id;

  IF v_item.id IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'item_incomplete',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', v_age,
      'message', 'Item test tidak ada di versi norma ini'
    );
  END IF;

  IF p_value IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'invalid_value',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', v_age,
      'message', 'Nilai tes belum diisi'
    );
  END IF;

  IF p_value < v_item.valid_min OR p_value > v_item.valid_max THEN
    RETURN jsonb_build_object(
      'kind', 'needs_verification',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', v_age,
      'message', 'Perlu verifikasi'
    );
  END IF;

  SELECT * INTO v_group
  FROM public.norm_age_groups
  WHERE version_id = v_version.id
    AND v_age >= min_months
    AND v_age < max_months
  ORDER BY min_months
  LIMIT 1;

  IF v_group.id IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'out_of_norm',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', v_age,
      'message', 'Di luar norma'
    );
  END IF;

  SELECT star INTO v_star
  FROM public.norm_star_bands
  WHERE version_id = v_version.id
    AND test_item_id = v_item.id
    AND age_group_id = v_group.id
    AND gender = p_gender
    AND p_value >= lower_value
    AND p_value < upper_value
  LIMIT 1;

  IF v_star IS NULL THEN
    RETURN jsonb_build_object(
      'kind', 'item_incomplete',
      'stars', NULL,
      'label', NULL,
      'version_id', v_version.id,
      'age_months', v_age,
      'message', 'Norma item ini belum lengkap untuk umur dan gender anak'
    );
  END IF;

  SELECT label INTO v_label
  FROM public.norm_status_labels
  WHERE version_id = v_version.id
    AND mode = 'stars_1_5'
    AND v_star >= min_score
    AND v_star <= max_score
  ORDER BY sort_order
  LIMIT 1;

  RETURN jsonb_build_object(
    'kind', 'ok',
    'stars', v_star,
    'label', v_label,
    'version_id', v_version.id,
    'age_months', v_age,
    'message', 'Selesai'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_norm_star(uuid, text, date, date, numeric) TO authenticated;

-- Tidak ada seed dummy. Jangan isi Lari 10 m / loncat / band contoh.
-- Item nama mengikuti catalog curriculum_test_items yang sudah ada (jika ada).
-- Kelompok umur, band bintang, dan observasi diisi di tab Norma.

ALTER TABLE public.norm_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_test_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_age_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_star_bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_status_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_observation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.norm_assessment_refs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage norm versions" ON public.norm_versions;
CREATE POLICY "Staff can manage norm versions"
  ON public.norm_versions FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm test items" ON public.norm_test_items;
CREATE POLICY "Staff can manage norm test items"
  ON public.norm_test_items FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm age groups" ON public.norm_age_groups;
CREATE POLICY "Staff can manage norm age groups"
  ON public.norm_age_groups FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm star bands" ON public.norm_star_bands;
CREATE POLICY "Staff can manage norm star bands"
  ON public.norm_star_bands FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm status labels" ON public.norm_status_labels;
CREATE POLICY "Staff can manage norm status labels"
  ON public.norm_status_labels FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm observation items" ON public.norm_observation_items;
CREATE POLICY "Staff can manage norm observation items"
  ON public.norm_observation_items FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can manage norm assessment refs" ON public.norm_assessment_refs;
CREATE POLICY "Staff can manage norm assessment refs"
  ON public.norm_assessment_refs FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_test_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_age_groups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_star_bands TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_status_labels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_observation_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.norm_assessment_refs TO authenticated;

NOTIFY pgrst, 'reload schema';
