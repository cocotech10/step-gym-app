## Tujuan

Memastikan tabel `staff_schedules` selalu konsisten supaya hitungan jumlah mengajar (di filter, AI Assistant, dan laporan) **selalu sama** dengan apa yang tampil di tabel Staff Schedule — untuk semua bulan, baik yang sudah ada maupun yang akan datang.

## Masalah yang ditemukan

1. **Orphan assignments** — ada baris penugasan staff / event yang `start_time` + `end_time`-nya tidak punya time slot marker yang sesuai di bulan & tahun yang sama. Datanya tetap dihitung tapi tidak terlihat di tabel.
2. **Duplikat penugasan** — kombinasi staff + hari + jam + kelas + minggu + bulan + tahun yang sama bisa tersimpan lebih dari sekali (misal Aul Selasa 08.00 muncul 2× per minggu).
3. **Format jam tidak konsisten** — sebagian baris memakai `"08:00:00"` dan sebagian `"08:00"` untuk slot yang sama, sehingga pencocokan ke time slot marker bisa gagal.
4. **Time slot dihapus tidak cascade** — saat admin menghapus time slot, penugasan staff & event di slot itu tidak ikut terhapus.

## Rencana perbaikan

### Bagian 1 — Pembersihan data lama (semua bulan, semua tahun)

Dijalankan sekali via migration:

1. **Normalisasi format waktu** — ubah semua `start_time` & `end_time` ke format konsisten `HH:MM` (tanpa detik) di seluruh tabel `staff_schedules`.
2. **Hapus duplikat penugasan** — sisakan satu baris per kombinasi unik (`staff_id`, `day_of_week`, `start_time`, `end_time`, `class_category`, `week_number`, `schedule_month`, `schedule_year`), buang sisanya.
3. **Hapus duplikat event** — sama, sisakan satu per kombinasi unik (`event_name`, `day_of_week`, `start_time`, `end_time`, `class_category`, `week_number`, `schedule_month`, `schedule_year`).
4. **Hapus orphan rows** — hapus penugasan staff & event yang tidak punya time slot marker yang cocok (start_time + end_time + schedule_month + schedule_year) di bulan & tahun yang sama.

### Bagian 2 — Cegah masalah berulang (constraint DB)

1. **Unique index untuk penugasan staff** pada (`staff_id`, `day_of_week`, `start_time`, `end_time`, `class_category`, `week_number`, `schedule_month`, `schedule_year`) — supaya database menolak duplikat secara otomatis.
2. **Unique index untuk event** pada (`event_name`, `day_of_week`, `start_time`, `end_time`, `class_category`, `week_number`, `schedule_month`, `schedule_year`).
3. **Index pendukung** untuk query orphan-check (start_time + end_time + month + year + is_time_slot_marker) supaya pengecekan cepat.

### Bagian 3 — Perbaikan UI / logika aplikasi

1. **Cascade delete time slot** di `StaffSchedule.tsx` — saat admin menghapus time slot, hapus juga semua penugasan staff & event di slot itu (untuk seluruh minggu di bulan tersebut). Tampilkan konfirmasi via `AlertDialog` yang memberitahu berapa baris akan ikut terhapus.
2. **Normalisasi waktu saat insert** — pastikan semua dialog (`AddTimeSlotDialog`, `AddEventDialog`, `ScheduleAssignDialog`) selalu menyimpan waktu dalam format `HH:MM`.
3. **Tangani error duplikat dengan ramah** — kalau unique constraint menolak insert (race / klik ganda), tampilkan toast "Penugasan sudah ada" alih-alih error mentah.
4. **Filter "All staff" tetap akurat** — karena data DB sudah bersih, hitungan di filter Staff Schedule dan AI Assistant otomatis konsisten dengan tampilan tabel.

### Bagian 4 — Update AI Assistant

- Filter di query_staff_schedule edge function sudah tidak butuh perubahan logika, tapi setelah pembersihan, jawaban AI otomatis sama dengan tabel. Saya akan jalankan satu pertanyaan uji ("berapa kali Aul mengajar di Mei 2026") sebelum menutup task untuk verifikasi.

## Yang akan tervalidasi setelah selesai

- Hitungan Aul di filter Staff Schedule untuk Mei 2026 = 3 sesi/minggu × 5 minggu = 15 sesi total — sama dengan tabel.
- Tidak ada lagi baris orphan di tabel `staff_schedules` di seluruh bulan/tahun.
- Mencoba insert manual baris duplikat di dialog assign akan ditolak oleh database.
- Menghapus time slot menghapus seluruh penugasan & event di slot itu sekaligus.

## Detail teknis (untuk referensi)

- Tabel yang tersentuh: `staff_schedules` saja.
- File yang diubah: `src/pages/StaffSchedule.tsx`, mungkin `ScheduleAssignDialog.tsx` & `AddEventDialog.tsx` untuk normalisasi format waktu + handle unique error.
- Tidak ada perubahan pada `supabase/functions/ai-assistant/index.ts` (logikanya sudah benar — masalahnya hanya di kualitas data).
- Memory `mem://features/staff/schedule-management` akan diperbarui untuk mencatat aturan cascade-delete + unique constraint.
