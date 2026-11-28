export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export type HourDraft = {
  day_of_week: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
};

export function toTimeInput(value: string | null) {
  if (!value) return "";
  return value.slice(0, 5);
}

export function defaultHours(): HourDraft[] {
  return DAYS.map((_, i) => ({
    day_of_week: i,
    is_closed: i === 6,
    open_time: i === 6 ? "" : "08:00",
    close_time: i === 6 ? "" : "20:00",
  }));
}

export function isMissingTableError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === "PGRST205" || /schema cache|could not find the table/i.test(error.message);
}

export function saveErrorMessage(error: { code?: string; message?: string }, fallback: string) {
  if (isMissingTableError(error)) {
    return "Tabel belum dibuat. Jalankan file SQL di Supabase SQL Editor, lalu muat ulang halaman.";
  }
  const detail = error.message ?? "";
  if (error.code === "23505") {
    if (/class_teaching_slots/i.test(detail)) {
      return "Jam hari itu sudah dipakai slot lain di class yang sama. Ubah jam atau pilih hari lain.";
    }
    if (/curriculum_level_versions/i.test(detail) || /effective_from/i.test(detail)) {
      return "Versi konfigurasi untuk tanggal ini sudah ada. Muat ulang halaman, lalu simpan lagi.";
    }
    if (/class_slot_staff|coach_session_roster|curriculum_level_coaches/i.test(detail)) {
      return "Data coach bentrok. Periksa penempatan coach, lalu simpan lagi.";
    }
    if (/curriculum_levels|curriculum_programs|curriculum_stages|curriculum_test_items|report_sections/i.test(detail) || /name/i.test(detail)) {
      return "Nama sudah dipakai. Gunakan nama lain.";
    }
    return detail || "Data bentrok dengan yang sudah ada. Muat ulang, lalu coba lagi.";
  }
  if (error.code === "23514" && /day_of_week/i.test(detail)) {
    return "Hari Minggu belum diizinkan di database. Jalankan SQL 20261115160000_teaching_slots_include_sunday.sql di Supabase, lalu simpan lagi.";
  }
  if (error.code === "lock") {
    return error.message || "Data baru diubah orang lain. Muat ulang, lalu simpan lagi.";
  }
  return error.message || fallback;
}
