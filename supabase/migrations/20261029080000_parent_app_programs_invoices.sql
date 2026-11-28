-- Parent App: paket/program per anak dan tagihan.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
-- Aman dijalankan ulang. Tidak mengubah invoice, paket, siswa, atau tautan yang sudah ada.
--
-- Prasyarat (jika belum): 20261028210000_package_program_levels.sql
-- Fungsi ini hanya membaca data anak yang tertaut ke orang tua.

CREATE OR REPLACE FUNCTION public.parent_app_list_programs_and_invoices(p_parent_id uuid, p_parent_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent public.parent_users;
  kids jsonb;
  bills jsonb;
BEGIN
  parent := public.parent_app_require_parent(p_parent_id, p_parent_code);

  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'student_name'), '[]'::jsonb)
  INTO kids
  FROM (
    SELECT jsonb_build_object(
      'id', st.id,
      'student_name', st.student_name,
      'preferred_name', st.preferred_name,
      'packages', coalesce((
        SELECT jsonb_agg(pkg_row ORDER BY pkg_row->>'sort_at' DESC)
        FROM (
          SELECT jsonb_build_object(
            'id', b.id,
            'package_id', b.package_id,
            'package_name', pk.name,
            'remaining_credits', b.remaining_credits,
            'credits_granted', b.credits_granted,
            'expires_at', b.expires_at,
            'status', b.status,
            'sort_at', b.purchased_at::text,
            'programs', coalesce((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'program_name', cp.name,
                  'level_name', cl.name
                )
                ORDER BY cp.name, cl.sort_order, cl.name
              )
              FROM public.package_program_levels ppl
              JOIN public.curriculum_programs cp ON cp.id = ppl.program_id
              JOIN public.curriculum_levels cl ON cl.id = ppl.level_id
              WHERE ppl.package_id = b.package_id
            ), '[]'::jsonb)
          ) AS pkg_row
          FROM public.student_package_balances b
          JOIN public.packages pk ON pk.id = b.package_id
          WHERE b.student_id = st.id
          UNION ALL
          SELECT jsonb_build_object(
            'id', pl.id,
            'package_id', pl.package_id,
            'package_name', coalesce(pk.name, pl.name_snapshot),
            'remaining_credits', coalesce(nullif(pl.credits_granted, 0), pk.credits, 0),
            'credits_granted', coalesce(nullif(pl.credits_granted, 0), pk.credits, 0),
            'expires_at', CASE
              WHEN coalesce(pl.validity_days_snapshot, pk.validity_days) IS NULL THEN NULL
              ELSE p.purchased_at + coalesce(pl.validity_days_snapshot, pk.validity_days)
            END,
            'status', 'active',
            'sort_at', p.purchased_at::text,
            'programs', coalesce((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'program_name', cp.name,
                  'level_name', cl.name
                )
                ORDER BY cp.name, cl.sort_order, cl.name
              )
              FROM public.package_program_levels ppl
              JOIN public.curriculum_programs cp ON cp.id = ppl.program_id
              JOIN public.curriculum_levels cl ON cl.id = ppl.level_id
              WHERE ppl.package_id = pl.package_id
            ), '[]'::jsonb)
          ) AS pkg_row
          FROM public.package_purchases p
          JOIN public.package_purchase_lines pl ON pl.purchase_id = p.id AND pl.line_kind = 'package'
          JOIN public.packages pk ON pk.id = pl.package_id
          WHERE p.student_id = st.id
            AND NOT EXISTS (
              SELECT 1
              FROM public.student_package_balances b
              WHERE b.student_id = p.student_id
                AND (b.purchase_line_id = pl.id OR b.package_id = pl.package_id)
            )
        ) pkg_src
      ), '[]'::jsonb),
      'enrollments', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', en.id,
            'program_name', cp.name,
            'level_name', cl.name,
            'status', en.status,
            'started_at', en.started_at
          )
          ORDER BY en.started_at DESC
        )
        FROM public.curriculum_level_enrollments en
        JOIN public.curriculum_levels cl ON cl.id = en.level_id
        JOIN public.curriculum_programs cp ON cp.id = cl.program_id
        WHERE en.student_id = st.id
      ), '[]'::jsonb)
    ) AS row_data
    FROM public.parent_user_students ln
    JOIN public.students st ON st.id = ln.student_id
    WHERE ln.parent_user_id = parent.id
  ) q;

  SELECT coalesce(jsonb_agg(row_data ORDER BY row_data->>'created_date' DESC), '[]'::jsonb)
  INTO bills
  FROM (
    SELECT jsonb_build_object(
      'id', inv.id,
      'invoice_number', inv.invoice_number,
      'student_id', inv.student_id,
      'student_name', st.student_name,
      'package_label', coalesce((
        SELECT ili.name_snapshot
        FROM public.invoice_line_items ili
        WHERE ili.invoice_id = inv.id
          AND ili.name_snapshot IS NOT NULL
        ORDER BY ili.created_at
        LIMIT 1
      ), '—'),
      'due_date', inv.due_date,
      'created_date', inv.created_date,
      'total_amount', inv.total_amount,
      'paid_amount', inv.paid_amount,
      'status', inv.status
    ) AS row_data
    FROM public.invoices inv
    JOIN public.students st ON st.id = inv.student_id
    WHERE inv.student_id IN (
      SELECT student_id FROM public.parent_user_students WHERE parent_user_id = parent.id
    )
  ) q;

  RETURN jsonb_build_object('children', kids, 'invoices', bills);
END;
$$;

REVOKE ALL ON FUNCTION public.parent_app_list_programs_and_invoices(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.parent_app_list_programs_and_invoices(uuid, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
