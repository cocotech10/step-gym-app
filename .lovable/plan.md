

# Fix: Merge Events and Time Slots into `staff_schedules`

## Problem
The `schedule_time_slots` table is not recognized in the Supabase schema cache, causing errors. Having three separate tables (`staff_schedules`, `schedule_events`, `schedule_time_slots`) adds unnecessary complexity.

## Solution
Consolidate everything into the existing `staff_schedules` table by:
1. Adding event-related columns to `staff_schedules`
2. Dropping the `schedule_events` table
3. Dropping the `schedule_time_slots` table
4. Managing time slots as unique `start_time/end_time` pairs derived from the data itself, plus a simple local state approach for adding new slots

## Database Changes

**Add columns to `staff_schedules`:**
- `event_name` (TEXT, nullable) -- if set, this row is an event, not a staff assignment
- `event_color` (TEXT, nullable, default '#F59E0B')
- `sort_order` (INTEGER, default 0) -- for ordering time slots

**Make `staff_id` nullable** (events don't have a staff member assigned)

**Drop tables:**
- `schedule_events`
- `schedule_time_slots`

## How It Works After the Change

- **Staff assignment rows**: `staff_id` is set, `event_name` is NULL
- **Event rows**: `event_name` is set, `staff_id` is NULL
- **Time slots**: Derived from distinct `start_time/end_time/sort_order` combinations in `staff_schedules`. When adding a new time slot, a placeholder row is inserted with just the time info.

Actually, deriving time slots from staff_schedules is fragile (empty slots disappear). A better approach:

**Revised approach -- keep `schedule_time_slots` but fix the type issue, and merge only `schedule_events` into `staff_schedules`:**

1. Add `event_name` and `event_color` columns to `staff_schedules`
2. Make `staff_id` nullable (for event rows)
3. Drop the `schedule_events` table
4. Keep `schedule_time_slots` but remove the `(supabase as any)` casts since the types now include it -- wait, the types DON'T include it. The error is precisely that.

**Final approach -- simplest fix:**

Since `schedule_events` IS in the types but `schedule_time_slots` is NOT, the real issue is the missing `schedule_time_slots` type. But the user wants to merge into one table. So:

1. Drop `schedule_events` table
2. Drop `schedule_time_slots` table  
3. Add to `staff_schedules`: `event_name`, `event_color`, `is_time_slot_definition` (boolean), `sort_order`
4. Make `staff_id` nullable
5. Time slot definitions = rows where `is_time_slot_definition = true` (no staff, no event, just defines a slot)
6. Events = rows where `event_name` is not null
7. Staff assignments = rows where `staff_id` is not null

## Technical Details

### Migration SQL
- ALTER `staff_schedules` to add `event_name TEXT`, `event_color TEXT DEFAULT '#F59E0B'`, `sort_order INTEGER DEFAULT 0`
- ALTER `staff_schedules` drop NOT NULL and FK on `staff_id` (make nullable)
- Add `is_time_slot_marker BOOLEAN DEFAULT false`
- DROP TABLE `schedule_events`
- DROP TABLE `schedule_time_slots`
- Remove the CHECK constraint on `class_category` (events may not need it)

### File Changes

**`src/pages/StaffSchedule.tsx`**:
- Fetch all data from `staff_schedules` only
- Derive time slots from rows where `is_time_slot_marker = true`
- Derive events from rows where `event_name IS NOT NULL AND is_time_slot_marker = false`
- Derive staff assignments from rows where `staff_id IS NOT NULL AND event_name IS NULL`
- Remove all `(supabase as any)` casts
- Update `removeEvent` to delete from `staff_schedules`
- Update `deleteTimeSlot` to delete from `staff_schedules`

**`src/components/staff/AddTimeSlotDialog.tsx`**:
- Insert into `staff_schedules` with `is_time_slot_marker = true`, a dummy `class_category` and `day_of_week`
- Remove `(supabase as any)` cast

**`src/components/staff/AddEventDialog.tsx`**:
- Insert into `staff_schedules` instead of `schedule_events`
- For each selected class category, insert one row with `event_name`, `event_color`, no `staff_id`
- Remove `(supabase as any)` cast

**`src/components/staff/ScheduleAssignDialog.tsx`**:
- No major changes (already uses `staff_schedules`)

**`src/types/database.ts`**:
- Remove `ScheduleEvent` and `ScheduleTimeSlot` interfaces
- Update `StaffSchedule` interface with new optional fields

