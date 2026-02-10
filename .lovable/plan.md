
# Plan: Add Staff Schedule Submenu

## Overview
Add a new "Schedule" submenu under Staff Menu that displays a weekly teaching schedule grid. Admins can assign staff members to specific time slots and classes (BABY, TODDLER, KIDS, PRETEEN) for each day of the week (Monday-Saturday), similar to the reference table you shared.

---

## What Gets Built

### The Schedule Page
A table-based view showing:
- **Rows**: Time slots + Class combinations (e.g., 10.00-11.00 / TODDLER)
- **Columns**: Days of the week (Monday through Saturday)
- **Cells**: List of assigned staff names
- Admins can click any cell to add/remove staff assignments
- A dialog will appear allowing selection of active staff members (with checkboxes)

### Adding/Editing Assignments
- Click on any cell in the grid to open an assignment dialog
- The dialog shows all active staff with checkboxes
- Already-assigned staff are pre-checked
- Save updates the assignments for that time slot + class + day combination

### Managing Time Slots
- A button to "Add Time Slot" (e.g., 10.00-11.00, 11.00-12.00)
- Ability to remove unused time slots

---

## Technical Details

### 1. New Database Table: `staff_schedules`

| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | Auto-generated |
| staff_id | uuid (FK -> staff) | The staff member |
| day_of_week | integer | 1=Monday, 2=Tuesday, ... 6=Saturday |
| start_time | text | e.g., "10:00" |
| end_time | text | e.g., "11:00" |
| class_category | text | BABY, TODDLER, KIDS, or PRETEEN |
| notes | text (nullable) | Optional notes like "(Trial)" |
| created_at | timestamptz | Default now() |

### 2. New Files
- `src/pages/StaffSchedule.tsx` - Main schedule page with the weekly grid
- `src/components/staff/ScheduleAssignDialog.tsx` - Dialog for assigning staff to a cell
- `src/components/staff/AddTimeSlotDialog.tsx` - Dialog for adding new time slots

### 3. Modified Files
- `src/App.tsx` - Add route `/staff-schedule`
- `src/components/layout/AppSidebar.tsx` - Add "Schedule" item under Staff Menu
- `src/types/database.ts` - Add `StaffSchedule` interface
- Supabase migration for the new table

### 4. Page Layout
- Header with "Staff Schedule" title
- Grid/table displaying the schedule:
  - First column: Row number
  - Second column: Time slot (e.g., "10.00-11.00")
  - Third column: Class category (BABY, TODDLER, etc.)
  - Remaining columns: Monday through Saturday
- Each day cell shows comma-separated staff names
- Clicking a cell opens the assignment dialog
- "Add Time Slot" button at the top

### 5. Navigation
- New sidebar item "Schedule" with a CalendarClock icon under Staff Menu, right after "Staff"
