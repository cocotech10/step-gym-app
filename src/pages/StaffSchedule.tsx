import { useState, useEffect, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ScheduleAssignDialog } from "@/components/staff/ScheduleAssignDialog";
import { AddTimeSlotDialog } from "@/components/staff/AddTimeSlotDialog";
import { useToast } from "@/hooks/use-toast";

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN"];
const DAYS = [1, 2, 3, 4, 5, 6];
const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

interface CellDialog {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classCategory: string;
  assignedStaffIds: string[];
}

const formatTime = (t: string) => t.slice(0, 5).replace(":", ".");

export default function StaffSchedule() {
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);
  const [cellDialog, setCellDialog] = useState<CellDialog | null>(null);
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    const [slotsRes, schedRes] = await Promise.all([
      supabase.from("schedule_time_slots").select("*").order("sort_order"),
      supabase.from("staff_schedules").select("*, staff:staff_id(name)"),
    ]);
    if (slotsRes.data) setTimeSlots(slotsRes.data as TimeSlot[]);
    if (schedRes.data) {
      setScheduleEntries(
        schedRes.data.map((r: any) => ({
          staff_id: r.staff_id,
          staff_name: (r.staff as any)?.name ?? "Unknown",
          day_of_week: r.day_of_week,
          start_time: r.start_time,
          end_time: r.end_time,
          class_category: r.class_category,
        }))
      );
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getStaffForCell = (startTime: string, endTime: string, category: string, day: number) =>
    scheduleEntries.filter(
      (e) => e.start_time === startTime && e.end_time === endTime && e.class_category === category && e.day_of_week === day
    );

  const openCell = (startTime: string, endTime: string, category: string, day: number) => {
    const staff = getStaffForCell(startTime, endTime, category, day);
    setCellDialog({
      dayOfWeek: day,
      startTime,
      endTime,
      classCategory: category,
      assignedStaffIds: staff.map((s) => s.staff_id),
    });
  };

  const deleteTimeSlot = async (slot: TimeSlot) => {
    // Delete all schedule entries for this time slot first
    await supabase
      .from("staff_schedules")
      .delete()
      .eq("start_time", slot.start_time)
      .eq("end_time", slot.end_time);
    await supabase.from("schedule_time_slots").delete().eq("id", slot.id);
    toast({ title: "Time slot removed" });
    fetchData();
  };

  // Build rows: each time slot x each class category
  const rows: { slot: TimeSlot; category: string; rowIndex: number }[] = [];
  let idx = 1;
  timeSlots.forEach((slot) => {
    CLASS_CATEGORIES.forEach((cat) => {
      rows.push({ slot, category: cat, rowIndex: idx++ });
    });
  });

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Staff Schedule</h1>
          <Button onClick={() => setAddSlotOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" /> Add Time Slot
          </Button>
        </div>

        <div className="overflow-x-auto border rounded-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-2 text-center w-10">#</th>
                <th className="border px-2 py-2 text-center w-28">Time</th>
                <th className="border px-2 py-2 text-center w-24">Class</th>
                {DAYS.map((d) => (
                  <th key={d} className="border px-2 py-2 text-center min-w-[100px]">
                    {DAY_NAMES[d]}
                  </th>
                ))}
                <th className="border px-2 py-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-muted-foreground">
                    No time slots yet. Add one to get started.
                  </td>
                </tr>
              )}
              {rows.map(({ slot, category, rowIndex }) => {
                const isFirstInSlot = category === CLASS_CATEGORIES[0];
                return (
                  <tr key={`${slot.id}-${category}`} className="hover:bg-muted/50">
                    <td className="border px-2 py-1 text-center text-muted-foreground">{rowIndex}</td>
                    {isFirstInSlot ? (
                      <td className="border px-2 py-1 text-center font-medium" rowSpan={CLASS_CATEGORIES.length}>
                        {formatTime(slot.start_time)}-{formatTime(slot.end_time)}
                      </td>
                    ) : null}
                    <td className="border px-2 py-1 text-center font-medium text-xs">{category}</td>
                    {DAYS.map((day) => {
                      const staff = getStaffForCell(slot.start_time, slot.end_time, category, day);
                      return (
                        <td
                          key={day}
                          className="border px-2 py-1 text-center cursor-pointer hover:bg-accent transition-colors"
                          onClick={() => openCell(slot.start_time, slot.end_time, category, day)}
                        >
                          <span className="text-xs">
                            {staff.map((s) => s.staff_name).join(", ")}
                          </span>
                        </td>
                      );
                    })}
                    {isFirstInSlot ? (
                      <td className="border px-1 py-1 text-center" rowSpan={CLASS_CATEGORIES.length}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => deleteTimeSlot(slot)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {cellDialog && (
        <ScheduleAssignDialog
          open={!!cellDialog}
          onOpenChange={(open) => !open && setCellDialog(null)}
          dayOfWeek={cellDialog.dayOfWeek}
          startTime={cellDialog.startTime}
          endTime={cellDialog.endTime}
          classCategory={cellDialog.classCategory}
          assignedStaffIds={cellDialog.assignedStaffIds}
          onSaved={fetchData}
        />
      )}

      <AddTimeSlotDialog
        open={addSlotOpen}
        onOpenChange={setAddSlotOpen}
        onAdded={fetchData}
        nextSortOrder={timeSlots.length}
      />
    </DashboardLayout>
  );
}
