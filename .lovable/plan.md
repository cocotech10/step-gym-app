

## Staff Schedule Assignment Rules

This plan adds three validation and filtering rules to the staff schedule assignment process.

### What Changes

**1. Filter staff by class assignment**
When opening the "Assign Staff" dialog for a cell (e.g., TODDLER class), only staff members whose `class_category` array includes that class will appear in the list. Staff without a matching class will be hidden.

**2. Break after 2 consecutive hours**
When a staff member is selected, the system checks their existing assignments on that day. If assigning them would result in more than 2 consecutive hours without a gap, a warning is shown and the assignment is prevented. The check works by looking at all time slots for the same day/class-category and detecting if the staff would span 3+ consecutive slots without a break.

**3. Staff-to-student ratio guidance**
The dialog will show the number of students currently scheduled in the matching room for that day and time, along with the recommended number of staff based on:
- TODDLER: 1 staff per 2-3 students
- KIDS: 1 staff per 4 students  
- PRETEEN: 1 staff per 4 students
- BABY: displayed but no ratio enforced (can be added later)

A warning appears if the current number of assigned staff is below the recommendation.

### Technical Details

**File: `src/components/staff/ScheduleAssignDialog.tsx`**
- Add `class_category` to the staff query: `.select("id, name, class_category")`
- Filter `staffList` to only show staff where `class_category` array contains the dialog's `classCategory`
- On save, fetch all same-day assignments for each selected staff member from `staff_schedules`, then check for 3+ consecutive time slots with no gap; block save with a toast error if violated
- Query `student_schedules` joined with `students` and `rooms` to count students in matching rooms (room name starts with the class category) for the given day and overlapping time
- Display student count and recommended staff count in the dialog header area
- Show a warning badge if assigned staff count is below the ratio recommendation

**File: `src/pages/StaffSchedule.tsx`**
- Pass the full `timeSlots` array to `ScheduleAssignDialog` so it can determine consecutive slots for break validation
- Pass `scheduleEntries` so the dialog can check existing assignments without extra queries

### UI Behavior
- Staff not assigned to the cell's class simply won't appear in the checkbox list
- If a staff member would exceed 2 consecutive hours, a toast error explains which staff member needs a break
- The student count and ratio recommendation are shown as informational text below the dialog subtitle (e.g., "5 students scheduled - Recommended: 2 staff")
- An orange warning appears if current staff assignment is below the recommendation

