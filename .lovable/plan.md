## Goal
Tambahkan kategori kelas baru **PRIVATE**. Untuk student di room dengan prefix `PRIVATE`, progress report menggunakan template/background yang sama dengan Baby class.

## Perubahan

### 1. Daftarkan kategori PRIVATE
- `src/pages/Rooms.tsx` → `ROOM_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"]`
- `src/components/staff/AddStaffDialog.tsx` → tambahkan `"PRIVATE"` ke `CLASS_CATEGORIES`
- `src/components/staff/AddEventDialog.tsx` → tambahkan `"PRIVATE"` ke `CLASS_CATEGORIES`
- `src/lib/scheduleUtils.ts` → tambahkan `PRIVATE: null` (sama seperti BABY — tanpa ratio constraint, atau gunakan ratio yang sesuai bila perlu)

### 2. Progress Report PDF (`src/lib/generateProgressReportPDF.tsx`)
- Tambahkan `RoomCategory` type → tambahkan `"private"`.
- Detection: `if (upper.startsWith("PRIVATE ")) return "private";`
- Untuk kategori `private`, **gunakan loader & background yang sama dengan baby** (`loadBabyBackgrounds`, `babyBgPage1Base64`, `babyBgPage2Base64`) — tidak perlu file gambar baru.
- Update blok `isBabyCategory || isPrivateCategory` agar memilih background baby.

### 3. Memory
- Update `mem://features/rooms/class-management` agar mandatory classes mencantumkan PRIVATE.
- Update `mem://features/students/progress-report-themes` agar mencatat PRIVATE memakai tema Baby.

## Catatan
Tidak ada perubahan skema database — `class_category` sudah berupa text array bebas. Tidak ada asset gambar baru yang perlu ditambah karena PRIVATE memakai background Baby.
