
# AI Assistant untuk Admin

Membangun AI assistant berbasis chat yang membantu **admin / super_admin** menganalisis data dari dashboard Step Gym dan menghasilkan **PDF report** yang bisa di-download. Menggunakan `OPENAI_API_KEY` yang sudah ada — tidak perlu secret baru.

## Ruang lingkup

- **Provider:** OpenAI (`gpt-4o-mini` untuk hemat, konsisten dengan `enhance-notes` & `generate-objective`).
- **Akses:** hanya staff dengan role `super_admin` atau `administrator` (sesuai fungsi `has_role` yang sudah ada).
- **Riwayat:** satu percakapan saja — tidak disimpan ke database, reset tiap reload (tombol "New conversation" untuk clear manual).
- **Output:** jawaban di chat + tombol **Download PDF** kapanpun assistant menghasilkan data tabular/laporan.

## Halaman & Navigasi

- Route baru `/ai-assistant` (protected, admin-only).
- Item menu **"AI Assistant"** di sidebar, terlihat hanya untuk admin/super_admin.
- Redirect non-admin ke `/` dengan toast peringatan.

## UI Chat

Menggunakan AI Elements (`conversation`, `message`, `prompt-input`, `shimmer`, `tool`):
- Assistant message tanpa background; user message memakai token `primary` / `primary-foreground`.
- Empty state dengan beberapa **suggested prompts** seperti:
  - "Berapa total siswa aktif per room?"
  - "Tunjukkan invoice yang belum dibayar bulan ini"
  - "Buat laporan PDF kehadiran siswa minggu ini"
  - "Ringkas evaluasi progress terbaru"
- Tool calls ditampilkan collapsed (`<Tool defaultOpen={false}>`) menampilkan query yang dijalankan dan ringkasan hasil.
- Tombol **Download PDF** muncul di bawah message assistant ketika ada tool call `generate_pdf_report` yang sukses — file langsung di-download (sesuai memory: PDF tidak diupload ke storage).

## Edge Function: `ai-assistant`

`supabase/functions/ai-assistant/index.ts` (verify_jwt = true di config.toml).

Flow:
1. Validasi JWT, ambil email user, cek `has_role(user_id, 'admin')` — kalau bukan admin → 403.
2. Terima `{ messages }` dari client.
3. Panggil OpenAI Chat Completions (`gpt-4o-mini`) dengan **function calling**.
4. System prompt: jelaskan konteks Step Gym (gym anak), schema ringkas tabel utama, role user adalah admin, jawab dalam bahasa user, tabel dirender markdown.
5. Tools (semua read-only, dieksekusi server-side dengan **service role**):
   - `query_students` — filter status/room/usia
   - `query_attendance` — rentang tanggal, room, status
   - `query_invoices` — status, periode, student
   - `query_staff` — role, status
   - `query_progress_evaluations` — periode, room
   - `query_rooms` — list rooms + class category
   - `generate_pdf_report({ title, columns, rows, summary })` — mengembalikan base64 PDF + filename
6. Loop tool-calling sampai assistant selesai (max 8 step), lalu return final message + lampiran PDF jika ada.

## PDF Generation

PDF dibuat di edge function menggunakan **jsPDF** (sudah dipakai di project) via npm import dengan `autoTable` untuk tabel. Konsisten dengan styling project (font default, header sederhana — bukan progress report theme). Return:
```json
{ "filename": "report-YYYYMMDD-HHmm.pdf", "base64": "..." }
```
Client decode base64 → trigger download lewat Blob (tanpa upload ke storage).

## Security

- Tool query hanya **SELECT** dengan whitelist kolom & filter — tidak ada raw SQL dari LLM.
- Semua tool divalidasi via Zod sebelum dieksekusi.
- Limit hasil per query (default 200 baris) supaya context tidak meledak.
- Service role hanya dipakai server-side; client tetap pakai anon key.

## File yang akan dibuat/diubah

**Baru:**
- `supabase/functions/ai-assistant/index.ts` — chat + tool execution + PDF generation
- `supabase/functions/_shared/cors.ts` (kalau belum ada)
- `src/pages/AIAssistant.tsx` — halaman chat
- `src/components/ai-assistant/ChatMessage.tsx`, `SuggestedPrompts.tsx`, `PdfAttachment.tsx`
- `src/hooks/useAdminAccess.ts` — guard hook
- AI Elements: `bun x ai-elements@latest add conversation message prompt-input shimmer tool`

**Diubah:**
- `src/App.tsx` — route `/ai-assistant`
- `src/components/Sidebar.tsx` (atau setara) — menu item admin-only
- `supabase/config.toml` — daftarkan function `ai-assistant`

## Catatan biaya

`gpt-4o-mini` ~$0.15/1M input + $0.6/1M output token. Untuk pemakaian admin internal biaya sangat kecil. Kalau nanti mau lebih powerful, tinggal ganti ke `gpt-4o` di satu tempat.

## Yang TIDAK dibangun (di luar scope)

- Riwayat percakapan persisten / multi-thread.
- Akses untuk teacher / parent.
- Tool yang melakukan write/update/delete data.
- Streaming SSE (pakai non-streaming response dulu agar lebih sederhana & PDF gampang dilampirkan; bisa di-upgrade nanti).
