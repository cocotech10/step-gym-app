import { useState, useEffect, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ScheduleAssignDialog } from "@/components/staff/ScheduleAssignDialog";
import { AddTimeSlotDialog } from "@/components/staff/AddTimeSlotDialog";
import { AddEventDialog } from "@/components/staff/AddEventDialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const STAFF_TAG_COLORS = [
  { bg: "bg-blue-100 dark:bg-blue-900/40", text: "text-blue-700 dark:text-blue-300", border: "border-blue-300 dark:border-blue-700" },
  { bg: "bg-emerald-100 dark:bg-emerald-900/40", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-300 dark:border-emerald-700" },
  { bg: "bg-violet-100 dark:bg-violet-900/40", text: "text-violet-700 dark:text-violet-300", border: "border-violet-300 dark:border-violet-700" },
  { bg: "bg-amber-100 dark:bg-amber-900/40", text: "text-amber-700 dark:text-amber-300", border: "border-amber-300 dark:border-amber-700" },
  { bg: "bg-rose-100 dark:bg-rose-900/40", text: "text-rose-700 dark:text-rose-300", border: "border-rose-300 dark:border-rose-700" },
  { bg: "bg-cyan-100 dark:bg-cyan-900/40", text: "text-cyan-700 dark:text-cyan-300", border: "border-cyan-300 dark:border-cyan-700" },
  { bg: "bg-orange-100 dark:bg-orange-900/40", text: "text-orange-700 dark:text-orange-300", border: "border-orange-300 dark:border-orange-700" },
  { bg: "bg-teal-100 dark:bg-teal-900/40", text: "text-teal-700 dark:text-teal-300", border: "border-teal-300 dark:border-teal-700" },
  { bg: "bg-pink-100 dark:bg-pink-900/40", text: "text-pink-700 dark:text-pink-300", border: "border-pink-300 dark:border-pink-700" },
  { bg: "bg-indigo-100 dark:bg-indigo-900/40", text: "text-indigo-700 dark:text-indigo-300", border: "border-indigo-300 dark:border-indigo-700" },
];

const getStaffColor = (staffId: string) => {
  let hash = 5381;
  for (let i = 0; i < staffId.length; i++) {
    hash = ((hash << 5) + hash) ^ staffId.charCodeAt(i);
  }
  return STAFF_TAG_COLORS[Math.abs(hash) % STAFF_TAG_COLORS.length];
};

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

interface ScheduleEvent {
  id: string;
  name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: string | null;
  staff_ids: string[];
  color: string;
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
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [staffMap, setStaffMap] = useState<Record<string, string>>({});
  const [cellDialog, setCellDialog] = useState<CellDialog | null>(null);
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [addEventDay, setAddEventDay] = useState<number | null>(null);
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    const [slotsRes, schedRes, eventsRes, staffRes] = await Promise.all([
      supabase.from("schedule_time_slots").select("*").order("sort_order"),
      supabase.from("staff_schedules").select("*, staff:staff_id(name)"),
      supabase.from("schedule_events").select("*"),
      supabase.from("staff").select("id, name").eq("status", "active"),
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
    if (eventsRes.data) setEvents(eventsRes.data as ScheduleEvent[]);
    if (staffRes.data) {
      const map: Record<string, string> = {};
      staffRes.data.forEach((s: any) => { map[s.id] = s.name; });
      setStaffMap(map);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getStaffForCell = (startTime: string, endTime: string, category: string, day: number) =>
    scheduleEntries.filter(
      (e) => e.start_time === startTime && e.end_time === endTime && e.class_category === category && e.day_of_week === day
    );

  const getEventsForCell = (startTime: string, endTime: string, category: string, day: number) =>
    events.filter(
      (e) =>
        e.day_of_week === day &&
        e.start_time === startTime &&
        e.end_time === endTime &&
        (e.class_category === null || e.class_category === category)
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

  const removeStaffFromCell = async (staffId: string, startTime: string, endTime: string, category: string, day: number) => {
    await supabase
      .from("staff_schedules")
      .delete()
      .eq("staff_id", staffId)
      .eq("day_of_week", day)
      .eq("start_time", startTime)
      .eq("end_time", endTime)
      .eq("class_category", category);
    toast({ title: "Staff removed" });
    fetchData();
  };

  const deleteEvent = async (eventId: string) => {
    await supabase.from("schedule_events").delete().eq("id", eventId);
    toast({ title: "Event removed" });
    fetchData();
  };

  const deleteTimeSlot = async (slot: TimeSlot) => {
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
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="hover:text-primary hover:underline font-semibold w-full">
                          {DAY_NAMES[d]}
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-44 p-2" align="center">
                        <p className="text-xs text-muted-foreground mb-2">{DAY_NAMES[d]}</p>
                        <Button
                          size="sm"
                          className="w-full bg-amber-400 hover:bg-amber-500 text-amber-900"
                          onClick={() => setAddEventDay(d)}
                        >
                          <Plus className="h-3 w-3 mr-1" /> Add Event
                        </Button>
                      </PopoverContent>
                    </Popover>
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
                      const cellEvents = getEventsForCell(slot.start_time, slot.end_time, category, day);
                      const hasEvent = cellEvents.length > 0;
                      return (
                        <td
                          key={day}
                          className={`border px-2 py-1 cursor-pointer transition-colors ${
                            hasEvent ? "bg-amber-100 dark:bg-amber-900/30" : "hover:bg-accent/50"
                          }`}
                          onClick={() => openCell(slot.start_time, slot.end_time, category, day)}
                        >
                          <div className="flex flex-wrap gap-1 justify-center">
                            {cellEvents.map((ev) => (
                              <Badge
                                key={ev.id}
                                className="bg-amber-300 dark:bg-amber-700 text-amber-900 dark:text-amber-100 border-amber-400 dark:border-amber-600 border text-[10px] px-1.5 py-0 gap-0.5 font-semibold hover:opacity-80"
                              >
                                {ev.name}
                                {ev.staff_ids.length > 0 && (
                                  <span className="font-normal ml-0.5">
                                    ({ev.staff_ids.map((sid) => staffMap[sid] || "?").join(", ")})
                                  </span>
                                )}
                                <button
                                  className="text-amber-900 dark:text-amber-100 hover:opacity-60 ml-0.5"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteEvent(ev.id);
                                  }}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                            {staff.map((s) => {
                              const color = getStaffColor(s.staff_id);
                              return (
                                <Badge
                                  key={s.staff_id}
                                  className={`${color.bg} ${color.text} ${color.border} border text-[10px] px-1.5 py-0 gap-0.5 font-medium hover:opacity-80`}
                                >
                                  {s.staff_name}
                                  <button
                                    className={`${color.text} hover:opacity-60 ml-0.5`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeStaffFromCell(s.staff_id, slot.start_time, slot.end_time, category, day);
                                    }}
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </Badge>
                              );
                            })}
                          </div>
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

      <AddEventDialog
        open={addEventDay !== null}
        onOpenChange={(open) => !open && setAddEventDay(null)}
        dayOfWeek={addEventDay ?? 1}
        timeSlots={timeSlots}
        onAdded={fetchData}
      />
    </DashboardLayout>
  );
}
