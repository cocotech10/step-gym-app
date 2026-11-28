-- Izinkan slot jadwal Minggu (day_of_week = 7).
-- Sebelumnya hanya Senin–Sabtu (1–6).
-- Jalankan di Supabase SQL Editor jika belum di-apply otomatis.
-- Aman dijalankan ulang.

ALTER TABLE public.class_teaching_slots
  DROP CONSTRAINT IF EXISTS class_teaching_slots_day_of_week_check;

ALTER TABLE public.class_teaching_slots
  ADD CONSTRAINT class_teaching_slots_day_of_week_check
  CHECK (day_of_week BETWEEN 1 AND 7);
