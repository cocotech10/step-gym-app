-- Parent App: quotes di Beranda disimpan di database.
-- Membuat tabel baru parent_app_quotes + RPC baca untuk Parent App. Tidak mengubah tabel/data lain.
-- Jalankan sekali di Supabase SQL Editor (butuh parent_app_dashboard_live.sql sudah dijalankan).
-- Aman dijalankan ulang: tabel/policy dibuat bila belum ada, quotes awal tidak diduplikasi.
--
-- {n} di dalam teks otomatis diganti dengan nama anak di aplikasi.
-- Kelola quotes lewat Table Editor: ubah body, urutan (sort_order), atau nonaktifkan (is_active = false).

CREATE TABLE IF NOT EXISTS public.parent_app_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT parent_app_quotes_body_key UNIQUE (body)
);

-- Hanya dibaca lewat RPC SECURITY DEFINER di bawah; akses langsung anon/authenticated ditutup.
ALTER TABLE public.parent_app_quotes ENABLE ROW LEVEL SECURITY;

-- Quotes yang sekarang tampil di aplikasi.
INSERT INTO public.parent_app_quotes (body, sort_order) VALUES
  ('Tiap gerak kecil {n} berarti besar.', 1),
  ('Anak belajar cepat saat ia senang.', 2),
  ('Jatuh, bangun, itu latihan terbaik.', 3),
  ('Hadir tepat waktu, {n} makin disiplin.', 4),
  ('Puji usahanya, {n} makin berani.', 5),
  ('10 menit gerak di rumah itu berarti.', 6),
  ('Setiap anak punya ritmenya sendiri.', 7)
ON CONFLICT (body) DO NOTHING;

CREATE OR REPLACE FUNCTION public.parent_app_list_quotes(
  p_parent_id uuid, p_parent_code text
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  parent public.parent_users;
  rows jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);

  SELECT coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'body', q.body) ORDER BY q.sort_order, q.created_at), '[]'::jsonb)
  INTO rows
  FROM public.parent_app_quotes q
  WHERE q.is_active AND btrim(q.body) <> '';

  RETURN jsonb_build_object('quotes', rows);
END;
$$;

GRANT EXECUTE ON FUNCTION public.parent_app_list_quotes(uuid, text) TO anon, authenticated;
