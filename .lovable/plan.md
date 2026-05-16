# Perbaikan AI Assistant: Schedule Wizard + UI

## Masalah saat ini
Saat user minta "buatkan jadwal", AI mencoba menebak intent dari teks bebas → sering error / proposal tidak konsisten. Solusi: ganti dengan **questionnaire terstruktur** yang dikirim AI sebagai 1 pesan, lalu user jawab di UI dan klik Konfirmasi → baru AI generate proposal.

## Perubahan

### 1. Edge function `ai-assistant`
- Tambah tool baru `request_schedule_form` yang LLM panggil ketika user minta menjadwalkan teacher. Tool mengembalikan paket `schedule_form` ke frontend berisi 4–5 pertanyaan singkat:
  1. **Bulan & tahun** (select: bulan ini / bulan depan / custom input)
  2. **Class category** (choice: BABY / TODDLER / KIDS / PRETEEN / Semua)
  3. **Hari** (multi-choice: Mon–Sat, default semua)
  4. **Teacher** (choice dari `query_staff` aktif role teacher / "auto-assign" / input nama)
  5. **Catatan tambahan** (text bebas, opsional)
- System prompt diperbarui: bila user menyebut jadwal/schedule/assign teacher → panggil `request_schedule_form` dulu, **jangan** langsung `propose_changes`.
- Tambah handler `action: "submit_form"` di edge function: menerima jawaban form + history → LLM dijalankan ulang dengan jawaban sebagai context terstruktur → keluarkan `propose_changes` seperti biasa (alur Apply/Discard tetap sama).

### 2. UI `FloatingAIAssistant.tsx`
- **Background AI reply**: ganti dari transparan ke `bg-muted/50` (abu-abu terang sesuai tema) dengan padding & rounded corner; user bubble tetap `bg-primary`.
- **Komponen baru `ScheduleFormCard`** ditampilkan di assistant message jika response berisi `schedule_form`:
  - Layout **carousel horizontal**: 1 pertanyaan per slide, swipe / tombol panah ‹ › untuk navigasi, indikator titik di bawah.
  - Tiap pertanyaan render sesuai tipe: `single_choice` (radio chips), `multi_choice` (toggle chips), `text` (input), `month_year` (select bulan + input tahun).
  - Setiap opsi punya "Lainnya…" yang membuka text input bila dipilih.
  - Tombol **Konfirmasi & Kirim** muncul di slide terakhir (atau selalu di footer, disabled sampai semua required terjawab).
- Saat Konfirmasi → invoke `ai-assistant` dengan `{ action: "submit_form", answers, messages }` → tampilkan loader → response normal (proposal card seperti sekarang).
- Form card disabled & ditandai "✓ Terkirim" setelah submit.

### 3. File yang diubah
- `supabase/functions/ai-assistant/index.ts` — tambah tool `request_schedule_form`, handler `submit_form`, update system prompt.
- `src/components/ai-assistant/FloatingAIAssistant.tsx` — background AI bubble + integrasi form.
- `src/components/ai-assistant/ScheduleFormCard.tsx` — komponen carousel baru.

### Tidak diubah
- Alur Apply / Discard proposal (tetap sama).
- Tools query lain, PDF generation, scheduling rules.
- Skema database.

## Catatan teknis
- Carousel pakai state index lokal + `transform: translateX` (tanpa library tambahan).
- Tipe `schedule_form` di-share lewat interface TS di frontend; edge function kirim shape JSON yang sama.
- Validasi minimal di client (required), validasi penuh tetap di LLM saat generate proposal.
