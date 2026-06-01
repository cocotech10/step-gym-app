import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Users, DoorOpen } from "lucide-react";
import { checkConsecutiveHours, RATIO_CONFIG, type ScheduleEntry, type TimeSlot } from "@/lib/scheduleUtils";

interface Staff {
  id: string;
  name: string;
  class_category: string[] | null;
}

interface Room {
  id: string;
  name: string;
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
  weekNumber: number;
  timeSlots: TimeSlot[];
  scheduleEntries: ScheduleEntry[];
}

const dayNames = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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
  weekNumber,
  timeSlots,
  scheduleEntries,
}: ScheduleAssignDialogProps) {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [studentCount, setStudentCount] = useState<number>(0);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setSelectedIds([...assignedStaffIds]);

    supabase
      .from("staff")
      .select("id, name, class_category")
      .eq("status", "active")
      .eq("role", "teacher")
      .order("name")
      .then(({ data }) => {
        if (data) setStaffList(data as Staff[]);
      });

    // Load rooms matching this class category
    supabase
      .from("rooms")
      .select("id, name")
      .ilike("name", `${classCategory}%`)
      .order("name")
      .then(({ data }) => setRooms((data as Room[]) ?? []));

    // Load currently assigned room ids for this slot
    (supabase as any)
      .from("room_schedules")
      .select("room_id")
      .eq("day_of_week", dayOfWeek)
      .eq("start_time", startTime)
      .eq("end_time", endTime)
      .eq("class_category", classCategory)
      .eq("schedule_month", scheduleMonth)
      .eq("schedule_year", scheduleYear)
      .eq("week_number", weekNumber)
      .then(({ data }: any) => {
        setSelectedRoomIds((data ?? []).map((r: any) => r.room_id));
      });

    fetchStudentCount();
  }, [open, assignedStaffIds, classCategory, dayOfWeek, startTime, endTime, scheduleMonth, scheduleYear, weekNumber]);

  const fetchStudentCount = async () => {
    const { data: rooms } = await supabase
      .from("rooms")
      .select("id")
      .ilike("name", `${classCategory}%`);

    if (!rooms || rooms.length === 0) { setStudentCount(0); return; }

    const roomIds = rooms.map((r) => r.id);
    const { data: students } = await supabase
      .from("students")
      .select("id")
      .in("room_id", roomIds)
      .eq("status", "active");

    if (!students) { setStudentCount(0); return; }

    const studentIds = students.map((s) => s.id);
    if (studentIds.length === 0) { setStudentCount(0); return; }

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

  const toggleRoom = (id: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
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

  const entriesExcludingCurrentCell = scheduleEntries.filter(
    (e) => !(e.start_time === startTime && e.end_time === endTime && e.class_category === classCategory && e.day_of_week === dayOfWeek)
  );

  const getDisabledReason = (s: Staff): string | null => {
    if (selectedIds.includes(s.id)) return null;
    if (!s.class_category?.includes(classCategory)) {
      return `This staff member is not qualified to teach the ${classCategory} class.`;
    }
    const conflict = scheduleEntries.find(
      (e) =>
        e.staff_id === s.id &&
        e.day_of_week === dayOfWeek &&
        e.start_time === startTime &&
        e.end_time === endTime &&
        e.class_category !== classCategory
    );
    if (conflict) {
      return `This staff member is already assigned to the ${conflict.class_category} class in the same time slot on the same day.`;
    }
    return null;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Staff
      await supabase
        .from("staff_schedules")
        .delete()
        .eq("day_of_week", dayOfWeek)
        .eq("start_time", startTime)
        .eq("end_time", endTime)
        .eq("class_category", classCategory)
        .eq("schedule_month", scheduleMonth)
        .eq("schedule_year", scheduleYear)
        .eq("week_number", weekNumber)
        .is("event_name", null)
        .not("staff_id", "is", null);

      if (selectedIds.length > 0) {
        const rows = selectedIds.map((staff_id) => ({
          staff_id,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          class_category: classCategory,
          schedule_month: scheduleMonth,
          schedule_year: scheduleYear,
          week_number: weekNumber,
        }));
        const { error } = await supabase.from("staff_schedules").insert(rows as any);
        if (error) throw error;
      }

      // Rooms
      await (supabase as any)
        .from("room_schedules")
        .delete()
        .eq("day_of_week", dayOfWeek)
        .eq("start_time", startTime)
        .eq("end_time", endTime)
        .eq("class_category", classCategory)
        .eq("schedule_month", scheduleMonth)
        .eq("schedule_year", scheduleYear)
        .eq("week_number", weekNumber);

      if (selectedRoomIds.length > 0) {
        const roomRows = selectedRoomIds.map((room_id) => ({
          room_id,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          class_category: classCategory,
          schedule_month: scheduleMonth,
          schedule_year: scheduleYear,
          week_number: weekNumber,
        }));
        const { error: roomErr } = await (supabase as any).from("room_schedules").insert(roomRows);
        if (roomErr) throw roomErr;
      }

      toast({ title: "Schedule updated" });
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      const isDup = e?.code === "23505" || /duplicate key|unique constraint/i.test(e?.message ?? "");
      toast({
        title: isDup ? "Penugasan sudah ada" : "Error saving schedule",
        description: isDup ? "Salah satu staff/room sudah pernah ditugaskan di slot ini — coba muat ulang halaman." : e.message,
        variant: "destructive",
      });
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
            Assign — {dayNames[dayOfWeek]}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {startTime.slice(0, 5)} - {endTime.slice(0, 5)} / {classCategory}
          </p>
        </DialogHeader>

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

        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Staff</p>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {[...staffList]
              .map((s) => ({ s, reason: getDisabledReason(s) }))
              .sort((a, b) => {
                const da = a.reason ? 1 : 0;
                const db = b.reason ? 1 : 0;
                if (da !== db) return da - db;
                return a.s.name.localeCompare(b.s.name);
              })
              .map(({ s, reason }) => {
              const disabled = !!reason;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    if (disabled) {
                      toast({ title: "Cannot assign staff", description: reason!, variant: "destructive" });
                    } else {
                      toggleStaff(s.id);
                    }
                  }}
                  className={`flex items-center gap-2 p-2 rounded border ${disabled ? "cursor-not-allowed bg-destructive/10 border-destructive/30 text-destructive" : "cursor-pointer hover:bg-accent border-transparent"}`}
                  title={reason ?? ""}
                >
                  <Checkbox
                    checked={selectedIds.includes(s.id)}
                    disabled={disabled}
                    onCheckedChange={() => !disabled && toggleStaff(s.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <span className="text-sm flex-1">{s.name}</span>
                  {disabled && <AlertTriangle className="h-3.5 w-3.5" />}
                </div>
              );
            })}
            {staffList.length === 0 && (
              <p className="text-sm text-muted-foreground">No active staff found.</p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <DoorOpen className="h-3.5 w-3.5" /> Rooms
          </p>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {rooms.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No rooms found for {classCategory}. Add a room in the Rooms menu that starts with "{classCategory}".
              </p>
            )}
            {rooms.map((r) => (
              <div
                key={r.id}
                onClick={() => toggleRoom(r.id)}
                className="flex items-center gap-2 p-2 rounded border border-transparent cursor-pointer hover:bg-accent"
              >
                <Checkbox
                  checked={selectedRoomIds.includes(r.id)}
                  onCheckedChange={() => toggleRoom(r.id)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="text-sm flex-1">{r.name}</span>
              </div>
            ))}
          </div>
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
