## Status audit

Class PRIVATE sudah terintegrasi di:
- `src/pages/Rooms.tsx` ✅
- `src/pages/StaffSchedule.tsx` (kolom jadwal) ✅
- `src/components/staff/AddStaffDialog.tsx` ✅
- `src/components/staff/AddEventDialog.tsx` ✅
- `src/lib/scheduleUtils.ts` (RATIO_CONFIG.PRIVATE = null) ✅
- `src/lib/generateProgressReportPDF.tsx` (pakai background Baby) ✅
- `supabase/functions/ai-assistant/index.ts` (enum & system prompt) ✅

## Yang masih kurang (perlu diperbaiki)

1. **`src/pages/StaffProfile.tsx`** — `CLASS_CATEGORIES` & `CLASS_COLORS` belum punya PRIVATE → badge PRIVATE di profil staff tidak punya warna, dan PRIVATE tidak muncul saat edit assignment.
2. **`src/components/staff/StaffTable.tsx`** — `CLASS_COLORS` belum punya warna untuk PRIVATE → badge PRIVATE di tabel staff tampil tanpa warna khas.

## Perubahan
- Tambahkan `"PRIVATE"` ke `CLASS_CATEGORIES` di `StaffProfile.tsx`.
- Tambahkan entry warna PRIVATE (mis. `bg-emerald-100 text-emerald-700`) di kedua color map (`StaffProfile.tsx` & `StaffTable.tsx`) — beda dari Baby (pink) supaya mudah dibedakan secara visual.

Tidak ada perubahan database — `class_category` adalah text bebas dan PRIVATE sudah valid di semua filter/insert.
