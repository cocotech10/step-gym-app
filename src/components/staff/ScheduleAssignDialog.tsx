import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Users } from "lucide-react";

interface Staff {
  id: string;
  name: string;
  class_category: string[] | null;
}

interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  sort_order: number;
}

interface ScheduleEntry {
  staff_id: string;
  staff_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: string;
}

interface ScheduleAssignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classCategory: string;
  assignedStaffIds: string[];
  onSaved: () => void;
  scheduleMonth: number;
  scheduleYear: number;
  timeSlots: TimeSlot[];
  scheduleEntries: ScheduleEntry[];
}

const dayNames = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const RATIO_CONFIG: Record<string, { min: number; max: number } | null> = {
  TODDLER: { min: 2, max: 3 },
  KIDS: { min: 4, max: 4 },
  PRETEEN: { min: 4, max: 4 },
  BABY: null,
};

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function checkConsecutiveHours(
  staffId: string,
  dayOfWeek: number,
  selectedSlotStart: string,
  selectedSlotEnd: string,
  allEntries: ScheduleEntry[],
  timeSlots: TimeSlot[],
  currentCellStaffIds: string[],
  classCategory: string
): boolean {
  // Get all slots for this day where this staff member is assigned (across all categories)
  const staffDayEntries = allEntries.filter(
    (e) => e.staff_id === staffId && e.day_of_week === dayOfWeek
  );

  // Collect unique time ranges where this staff is working
  const workingSlots = new Set<string>();
  staffDayEntries.forEach((e) => workingSlots.add(`${e.start_time}-${e.end_time}`));

  // Add the current slot being assigned
  workingSlots.add(`${selectedSlotStart}-${selectedSlotEnd}`);

  // Also consider other staff in the current cell that are being assigned
  // (they share the same slot so this is already covered by the line above)

  // Convert to sorted time ranges
  const ranges = Array.from(workingSlots)
    .map((s) => {
      const [start, end] = s.split("-");
      return { start: timeToMinutes(start), end: timeToMinutes(end) };
    })
    .sort((a, b) => a.start - b.start);

  // Merge consecutive/overlapping ranges
  const merged: { start: number; end: number }[] = [];
  for (const r of ranges) {
    if (merged.length > 0 && r.start <= merged[merged.length - 1].end) {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  // Check if any merged range exceeds 120 minutes (2 hours)
  return merged.some((r) => r.end - r.start > 120);
}

export function ScheduleAssignDialog({
  open,
  onOpenChange,
  dayOfWeek,
  startTime,
  endTime,
  classCategory,
  assignedStaffIds,
  onSaved,
  scheduleMonth,
  scheduleYear,
  timeSlots,
  scheduleEntries,
}: ScheduleAssignDialogProps) {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [studentCount, setStudentCount] = useState<number>(0);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setSelectedIds([...assignedStaffIds]);

    // Fetch staff filtered by class_category
    supabase
      .from("staff")
      .select("id, name, class_category")
      .eq("status", "active")
      .contains("class_category", [classCategory])
      .order("name")
      .then(({ data }) => {
        if (data) setStaffList(data as Staff[]);
      });

    // Fetch student count for matching rooms on this day/time
    fetchStudentCount();
  }, [open, assignedStaffIds, classCategory, dayOfWeek, startTime, endTime]);

  const fetchStudentCount = async () => {
    // Get rooms that match this class category (room name starts with category)
    const { data: rooms } = await supabase
      .from("rooms")
      .select("id")
      .ilike("name", `${classCategory}%`);

    if (!rooms || rooms.length === 0) {
      setStudentCount(0);
      return;
    }

    const roomIds = rooms.map((r) => r.id);

    // Get active students in those rooms
    const { data: students } = await supabase
      .from("students")
      .select("id")
      .in("room_id", roomIds)
      .eq("status", "active");

    if (!students) {
      setStudentCount(0);
      return;
    }

    const studentIds = students.map((s) => s.id);
    if (studentIds.length === 0) {
      setStudentCount(0);
      return;
    }

    // Count students with schedules on this day overlapping this time
    const { data: schedules } = await supabase
      .from("student_schedules")
      .select("student_id")
      .in("student_id", studentIds)
      .eq("day_of_week", dayOfWeek)
      .eq("is_active", true)
      .lte("start_time", endTime)
      .gte("end_time", startTime);

    const uniqueStudents = new Set(schedules?.map((s) => s.student_id) || []);
    setStudentCount(uniqueStudents.size);
  };

  const toggleStaff = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const getRecommendedStaff = (): { recommended: number; label: string } | null => {
    const config = RATIO_CONFIG[classCategory];
    if (!config || studentCount === 0) return null;
    const recommended = Math.ceil(studentCount / config.max);
    const label = config.min === config.max
      ? `1:${config.max}`
      : `1:${config.min}-${config.max}`;
    return { recommended, label };
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Check consecutive hours for each selected staff
      for (const staffId of selectedIds) {
        const staff = staffList.find((s) => s.id === staffId);
        const exceeds = checkConsecutiveHours(
          staffId,
          dayOfWeek,
          startTime,
          endTime,
          // Exclude current cell's existing entries to avoid double-counting
          scheduleEntries.filter(
            (e) => !(e.start_time === startTime && e.end_time === endTime && e.class_category === classCategory && e.day_of_week === dayOfWeek)
          ),
          timeSlots,
          selectedIds,
          classCategory
        );
        if (exceeds) {
          toast({
            title: "Break required",
            description: `${staff?.name || "Staff"} would exceed 2 consecutive hours on ${dayNames[dayOfWeek]}. Please ensure a break.`,
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      }

      // Remove all current assignments for this cell in this month
      await supabase
        .from("staff_schedules")
        .delete()
        .eq("day_of_week", dayOfWeek)
        .eq("start_time", startTime)
        .eq("end_time", endTime)
        .eq("class_category", classCategory)
        .eq("schedule_month", scheduleMonth)
        .eq("schedule_year", scheduleYear)
        .is("event_name", null)
        .not("staff_id", "is", null);

      // Insert new assignments
      if (selectedIds.length > 0) {
        const rows = selectedIds.map((staff_id) => ({
          staff_id,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          class_category: classCategory,
          schedule_month: scheduleMonth,
          schedule_year: scheduleYear,
        }));
        const { error } = await supabase.from("staff_schedules").insert(rows as any);
        if (error) throw error;
      }

      toast({ title: "Schedule updated" });
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Error saving schedule", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const ratio = getRecommendedStaff();
  const isBelowRatio = ratio && selectedIds.length < ratio.recommended;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            Assign Staff — {dayNames[dayOfWeek]}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {startTime.slice(0, 5)} - {endTime.slice(0, 5)} / {classCategory}
          </p>
        </DialogHeader>

        {/* Student count & ratio guidance */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{studentCount} student{studentCount !== 1 ? "s" : ""} scheduled</span>
            {ratio && (
              <span className="text-muted-foreground">
                — Recommended: {ratio.recommended} staff (ratio {ratio.label})
              </span>
            )}
          </div>
          {isBelowRatio && (
            <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 text-xs font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Below recommended staff ratio ({selectedIds.length}/{ratio!.recommended})</span>
            </div>
          )}
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {staffList.map((s) => (
            <label key={s.id} className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-accent">
              <Checkbox
                checked={selectedIds.includes(s.id)}
                onCheckedChange={() => toggleStaff(s.id)}
              />
              <span className="text-sm">{s.name}</span>
            </label>
          ))}
          {staffList.length === 0 && (
            <p className="text-sm text-muted-foreground">No staff assigned to {classCategory} class.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
