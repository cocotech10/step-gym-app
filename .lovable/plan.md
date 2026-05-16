
# AI Assistant — Scheduling Helper

Memperluas floating AI Assistant supaya bisa membantu admin **menjadwalkan teacher** di dua tempat: **Staff Schedule** (mingguan per bulan) dan **Room Lessons** (lesson per tanggal). Termasuk **deteksi konflik** (teacher dobel-booking di waktu yang sama) dan **auto-fix opsional**. Semua perubahan butuh **konfirmasi admin** sebelum disimpan. Aturan rasio/breaks dihilangkan dulu untuk versi ini.

## Yang dibangun

### 1. Tools baru di edge function `ai-assistant`

**Read tools (tambahan):**
- `query_staff_schedule({ month, year, day_of_week?, class_category? })` — lihat siapa di-assign di bulan tertentu.
- `query_room_lessons({ from_date, to_date, room_id?, staff_id? })` — list lesson + teacher per tanggal.
- `query_available_staff({ day_of_week?, date?, start_time, end_time, class_category? })` — staff aktif yang tidak bentrok di waktu itu (cek `staff_schedules` + `room_lessons`).
- `detect_schedule_conflicts({ scope: 'staff_schedule'|'room_lessons'|'both', month?, year?, from_date?, to_date? })` — return daftar konflik (staff yang muncul di ≥2 cell di waktu sama).

**Write tools (semua return `proposal` dulu, tidak langsung tulis):**
- `propose_assign_staff_schedule({ staff_id, day_of_week, start_time, end_time, class_category, month, year })`
- `propose_unassign_staff_schedule({ schedule_id })`
- `propose_assign_room_lesson({ room_lesson_id, staff_id })` — set/replace teacher di room_lessons.
- `propose_swap_staff({ from_schedule_id, to_staff_id })` — ganti teacher di slot.
- `propose_bulk({ changes: [...] })` — kumpulan perubahan (untuk auto-fix konflik atau auto-schedule).

**Apply tool (single-step setelah konfirmasi):**
- `apply_proposal({ proposal_id })` — eksekusi proposal yang sudah disetujui admin.

Setiap proposal disimpan **di memory request** (state-less antar request) — atau lebih sederhana: proposal dikirim balik ke client sebagai struktur JSON, lalu saat user klik "Apply", client kirim ulang proposal ke endpoint `apply_proposal` di edge function yang sama untuk dieksekusi. Tidak perlu tabel baru.

### 2. UI di `FloatingAIAssistant.tsx`

- Saat assistant balas dengan `proposals` di payload, render **ProposalCard** di bawah message: ringkasan perubahan (tabel: action, staff, slot, before → after) + tombol **Apply** dan **Discard**.
- Klik **Apply** → panggil `ai-assistant` dengan `{ action: 'apply', proposal }`, tampilkan toast sukses + refresh halaman terkait (kalau admin sedang di `/staff-schedule`, trigger refetch via custom event).
- Bila ada konflik terdeteksi, assistant menampilkan list konflik dan menawarkan tombol "Cari auto-fix" yang men-trigger prompt internal untuk membuat proposal swap.

### 3. System prompt update

Tambah konteks:
- Jelaskan dua model jadwal: `staff_schedules` (recurring weekly per month/year) vs `room_lessons` (one-off per tanggal).
- Aturan ketat: **selalu** pakai `propose_*` tool — **jangan pernah** klaim sudah menyimpan kecuali setelah `apply_proposal` sukses.
- Bila ambigu (mis. "jadwalkan Sarah Senin pagi" tanpa class/jam), **balik bertanya** maksimal 3 pertanyaan.
- Bila tidak ada staff available untuk slot, jelaskan kenapa (mis. "John sudah di-assign di KIDS jam 09:00, Maya tidak aktif") dan tawarkan alternatif.
- Bila menemukan konflik, laporkan dulu, lalu tanyakan apakah mau auto-fix.

### 4. Hal yang TIDAK dibangun

- Enforcement rasio staff/student & 2-hour break rule (sengaja di-skip per request).
- Auto-apply tanpa konfirmasi.
- Riwayat percakapan persisten.
- Notifikasi ke teacher tentang perubahan jadwal.

## Detail teknis

**File diubah:**
- `supabase/functions/ai-assistant/index.ts` — tambah 4 read + 5 write + 1 apply tool, update system prompt, handle `action: 'apply'` di request body.
- `src/components/ai-assistant/FloatingAIAssistant.tsx` — render `ProposalCard`, tombol Apply/Discard, custom event `schedule:refresh` setelah apply sukses.
- `src/pages/StaffSchedule.tsx` — listen `schedule:refresh` event → refetch.
- (opsional) halaman room lessons listener serupa.

**Bentuk proposal (JSON):**
```ts
type Proposal = {
  id: string;           // uuid client-side
  summary: string;      // human readable
  changes: Array<
    | { type: 'assign_staff_schedule'; staff_id; staff_name; day_of_week; start_time; end_time; class_category; month; year }
    | { type: 'unassign_staff_schedule'; schedule_id; staff_name; slot_label }
    | { type: 'assign_room_lesson'; room_lesson_id; lesson_label; staff_id; staff_name; previous_staff_name? }
  >;
};
```

**Flow apply:** client kirim `{ action: 'apply', proposal }` → edge function validasi (admin role + setiap change dicek ulang konflik) → eksekusi insert/update/delete ke `staff_schedules` / `room_lessons` dalam loop transactional-ish (best effort, return per-change result).

**Deteksi konflik (definisi):** satu staff_id muncul di ≥2 baris dengan:
- Untuk `staff_schedules`: `month`, `year`, `day_of_week`, overlap `[start_time, end_time)`.
- Untuk `room_lessons`: `lesson_date`, overlap `[start_time, end_time)`.
- Cross-table: staff schedule mingguan (mis. Senin 09:00) vs room_lesson di tanggal yang jatuh di Senin di bulan yang sama.

## Contoh interaksi

> Admin: "Tolong jadwalkan Maya jadi teacher KIDS Senin pagi bulan ini."
> AI: "Slot KIDS Senin pagi yang tersedia: 08:00–09:00 atau 09:00–10:00. Pilih yang mana?"
> Admin: "09:00–10:00"
> AI: *(propose_assign_staff_schedule)* "Saya siapkan perubahan: assign Maya ke Senin 09:00–10:00 KIDS untuk November 2026. [Apply] [Discard]"

> Admin: "Cek apakah ada konflik jadwal bulan ini."
> AI: *(detect_schedule_conflicts)* "Ada 1 konflik: John di-assign ke KIDS dan TODDLER Senin 09:00–10:00. Mau saya cari pengganti otomatis untuk salah satunya?"
