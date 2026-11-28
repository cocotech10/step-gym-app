-- Jadwal level (tab Dasar) memakai tabel class_teaching_slots yang sudah ada.
-- Tidak ada perubahan skema baru.
--
-- Prasyarat (jalankan dulu jika belum):
--   1) 20261027140000_class_teaching_slots.sql
--   2) 20261114120000_curriculum_program_dates_and_class.sql
--      (agar curriculum_programs.branch_class_id ada dan program terikat class)
--
-- File ini hanya memuat ulang schema cache PostgREST.
-- Aman dijalankan ulang. Tidak mengubah / menghapus data.

NOTIFY pgrst, 'reload schema';
