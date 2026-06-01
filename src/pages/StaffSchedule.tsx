import { useState, useEffect, useCallback, useMemo } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, X, CalendarPlus, ChevronLeft, ChevronRight, Copy, Wand2, Info, Filter, Download, DoorOpen } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { ScheduleAssignDialog } from "@/components/staff/ScheduleAssignDialog";
import { AddTimeSlotDialog } from "@/components/staff/AddTimeSlotDialog";
import { AddEventDialog } from "@/components/staff/AddEventDialog";
import { ScheduleAssignRoomDialog } from "@/components/staff/ScheduleAssignRoomDialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { checkConsecutiveHours, RATIO_CONFIG, type ScheduleEntry as ScheduleEntryType } from "@/lib/scheduleUtils";
import { getWeeksOfMonth, formatWeekRange, getCurrentWeekOfMonth } from "@/lib/weekUtils";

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

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"];
const DAYS = [1, 2, 3, 4, 5, 6];
const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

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
  class_category: string;
  color: string;
}

interface CellDialog {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classCategory: string;
  assignedStaffIds: string[];
}

interface RoomAssignment {
  room_id: string;
  room_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: string;
}

interface RoomCellDialog {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classCategory: string;
  assignedRoomIds: string[];
}

const formatTime = (t: string) => t.slice(0, 5).replace(":", ".");

export default function StaffSchedule() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedWeek, setSelectedWeek] = useState<number>(() => getCurrentWeekOfMonth(now.getMonth() + 1, now.getFullYear()));
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);
  const [scheduleEvents, setScheduleEvents] = useState<ScheduleEvent[]>([]);
  const [cellDialog, setCellDialog] = useState<CellDialog | null>(null);
  const [roomCellDialog, setRoomCellDialog] = useState<RoomCellDialog | null>(null);
  const [roomAssignments, setRoomAssignments] = useState<RoomAssignment[]>([]);
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<TimeSlot | null>(null);
  const [slotDeleteImpact, setSlotDeleteImpact] = useState<{ assignments: number; events: number }>({ assignments: 0, events: 0 });
  const [copying, setCopying] = useState(false);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copyTargetMonth, setCopyTargetMonth] = useState(selectedMonth === 12 ? 1 : selectedMonth + 1);
  const [copyTargetYear, setCopyTargetYear] = useState(selectedMonth === 12 ? selectedYear + 1 : selectedYear);
  const [copyTargetWeek, setCopyTargetWeek] = useState<number>(1);
  const [autoScheduling, setAutoScheduling] = useState(false);
  const [autoScheduleDialogOpen, setAutoScheduleDialogOpen] = useState(false);
  const [useRatioRule, setUseRatioRule] = useState(true);
  const [staffList, setStaffList] = useState<{ id: string; name: string }[]>([]);
  const [filterStaffId, setFilterStaffId] = useState<string>("all");
  const [monthlyStaffEntries, setMonthlyStaffEntries] = useState<{ day_of_week: number; start_time: string; end_time: string; class_category: string; week_number: number }[]>([]);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const { toast } = useToast();

  const weeksOfMonth = useMemo(() => getWeeksOfMonth(selectedMonth, selectedYear), [selectedMonth, selectedYear]);

  // Clamp selectedWeek when month changes (e.g., new month has fewer weeks)
  useEffect(() => {
    if (selectedWeek > weeksOfMonth.length) setSelectedWeek(weeksOfMonth.length);
  }, [weeksOfMonth, selectedWeek]);

  const fetchData = useCallback(async () => {
    const { data } = await supabase
      .from("staff_schedules")
      .select("*, staff:staff_id(name)")
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .order("sort_order");

    if (!data) return;

    // Time slot markers are shared across weeks — dedupe by start/end
    const slotMap = new Map<string, TimeSlot>();
    data
      .filter((r: any) => r.is_time_slot_marker === true)
      .forEach((r: any) => {
        const key = `${r.start_time}-${r.end_time}`;
        if (!slotMap.has(key)) {
          slotMap.set(key, {
            id: r.id,
            start_time: r.start_time,
            end_time: r.end_time,
            sort_order: r.sort_order ?? 0,
          });
        }
      });
    setTimeSlots(Array.from(slotMap.values()).sort((a, b) => a.sort_order - b.sort_order));

    // Events and staff entries are per-week
    const events: ScheduleEvent[] = data
      .filter((r: any) => r.event_name && !r.is_time_slot_marker && r.week_number === selectedWeek)
      .map((r: any) => ({
        id: r.id,
        name: r.event_name,
        day_of_week: r.day_of_week,
        start_time: r.start_time,
        end_time: r.end_time,
        class_category: r.class_category,
        color: r.event_color || "#F59E0B",
      }));
    setScheduleEvents(events);

    const entries: ScheduleEntry[] = data
      .filter((r: any) => r.staff_id && !r.event_name && !r.is_time_slot_marker && r.week_number === selectedWeek)
      .map((r: any) => ({
        staff_id: r.staff_id,
        staff_name: (r.staff as any)?.name ?? "Unknown",
        day_of_week: r.day_of_week,
        start_time: r.start_time,
        end_time: r.end_time,
        class_category: r.class_category,
      }));
    setScheduleEntries(entries);

    // Room assignments per week
    const { data: roomData } = await (supabase as any)
      .from("room_schedules")
      .select("*, room:room_id(name)")
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .eq("week_number", selectedWeek);
    const roomRows: RoomAssignment[] = (roomData ?? []).map((r: any) => ({
      room_id: r.room_id,
      room_name: r.room?.name ?? "Unknown",
      day_of_week: r.day_of_week,
      start_time: r.start_time,
      end_time: r.end_time,
      class_category: r.class_category,
    }));
    setRoomAssignments(roomRows);
  }, [selectedMonth, selectedYear, selectedWeek]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch active staff list once for the filter dropdown
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("staff")
        .select("id, name")
        .eq("status", "active")
        .eq("role", "teacher")
        .order("name");
      setStaffList(data ?? []);
    })();
  }, []);

  // Fetch all month rows for the filtered staff (across all weeks) for the monthly count
  useEffect(() => {
    if (filterStaffId === "all") {
      setMonthlyStaffEntries([]);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("staff_schedules")
        .select("day_of_week, start_time, end_time, class_category, week_number")
        .eq("schedule_month", selectedMonth)
        .eq("schedule_year", selectedYear)
        .eq("staff_id", filterStaffId)
        .eq("is_time_slot_marker", false)
        .is("event_name", null);
      setMonthlyStaffEntries(data ?? []);
    })();
  }, [filterStaffId, selectedMonth, selectedYear, scheduleEntries]);

  const toMinutes = (t: string) => {
    const [h, m] = String(t).split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const filteredStaff = staffList.find((s) => s.id === filterStaffId);
  const weekSessions = filterStaffId === "all"
    ? 0
    : scheduleEntries.filter((e) => e.staff_id === filterStaffId).length;
  const weekHours = filterStaffId === "all"
    ? 0
    : scheduleEntries
        .filter((e) => e.staff_id === filterStaffId)
        .reduce((s, e) => s + Math.max(0, (toMinutes(e.end_time) - toMinutes(e.start_time)) / 60), 0);
  const monthSessions = monthlyStaffEntries.length;
  const monthHours = monthlyStaffEntries.reduce(
    (s, e) => s + Math.max(0, (toMinutes(e.end_time) - toMinutes(e.start_time)) / 60),
    0,
  );

  useEffect(() => {
    const handler = () => fetchData();
    window.addEventListener("schedule:refresh", handler);
    return () => window.removeEventListener("schedule:refresh", handler);
  }, [fetchData]);

  const goToPrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const copyToMonth = async () => {
    const targetMonth = copyTargetMonth;
    const targetYear = copyTargetYear;
    const targetWeek = copyTargetWeek;

    if (targetMonth === selectedMonth && targetYear === selectedYear && targetWeek === selectedWeek) {
      toast({ title: "Cannot copy", description: "Target is the same as the source.", variant: "destructive" });
      return;
    }

    setCopying(true);
    try {
      // Copy only the current WEEK (entries + events). Time slot markers are handled separately.
      const { data: currentData } = await supabase
        .from("staff_schedules")
        .select("*")
        .eq("schedule_month", selectedMonth)
        .eq("schedule_year", selectedYear)
        .eq("week_number", selectedWeek)
        .eq("is_time_slot_marker", false);

      if (!currentData || currentData.length === 0) {
        toast({ title: "Nothing to copy", description: "Current week has no schedule data.", variant: "destructive" });
        setCopying(false);
        return;
      }

      // Remove existing entries/events for the target week first
      await supabase
        .from("staff_schedules")
        .delete()
        .eq("schedule_month", targetMonth)
        .eq("schedule_year", targetYear)
        .eq("week_number", targetWeek)
        .eq("is_time_slot_marker", false);

      // Ensure target month has the same time slot markers as source
      const { data: targetMarkers } = await supabase
        .from("staff_schedules")
        .select("start_time,end_time")
        .eq("schedule_month", targetMonth)
        .eq("schedule_year", targetYear)
        .eq("is_time_slot_marker", true);
      const targetMarkerKeys = new Set((targetMarkers || []).map((m: any) => `${m.start_time}-${m.end_time}`));

      const { data: sourceMarkers } = await supabase
        .from("staff_schedules")
        .select("start_time,end_time,sort_order")
        .eq("schedule_month", selectedMonth)
        .eq("schedule_year", selectedYear)
        .eq("is_time_slot_marker", true)
        .eq("week_number", 1);

      const markersToCreate = (sourceMarkers || [])
        .filter((m: any) => !targetMarkerKeys.has(`${m.start_time}-${m.end_time}`))
        .map((m: any) => ({
          start_time: m.start_time,
          end_time: m.end_time,
          sort_order: m.sort_order,
          is_time_slot_marker: true,
          schedule_month: targetMonth,
          schedule_year: targetYear,
          week_number: 1,
        }));

      if (markersToCreate.length > 0) {
        await supabase.from("staff_schedules").insert(markersToCreate as any);
      }

      const newRows = currentData.map((row: any) => {
        const { id, created_at, staff, ...rest } = row;
        return {
          ...rest,
          schedule_month: targetMonth,
          schedule_year: targetYear,
          week_number: targetWeek,
        };
      });

      const { error } = await supabase.from("staff_schedules").insert(newRows as any);
      if (error) throw error;

      toast({ title: "Schedule copied", description: `Copied to ${MONTH_NAMES[targetMonth]} ${targetYear} — Week ${targetWeek}` });
      setCopyDialogOpen(false);
      setSelectedMonth(targetMonth);
      setSelectedYear(targetYear);
      setSelectedWeek(targetWeek);
    } catch (e: any) {
      toast({ title: "Error copying", description: e.message, variant: "destructive" });
    } finally {
      setCopying(false);
    }
  };

  const getStaffForCell = (startTime: string, endTime: string, category: string, day: number) =>
    scheduleEntries.filter(
      (e) => e.start_time === startTime && e.end_time === endTime && e.class_category === category && e.day_of_week === day
    );

  const getEventForCell = (startTime: string, endTime: string, category: string, day: number) =>
    scheduleEvents.find(
      (e) => e.start_time === startTime && e.end_time === endTime && e.day_of_week === day && e.class_category === category
    );

  const getRoomsForCell = (startTime: string, endTime: string, category: string, day: number) =>
    roomAssignments.filter(
      (r) => r.start_time === startTime && r.end_time === endTime && r.class_category === category && r.day_of_week === day
    );

  const openRoomCell = (startTime: string, endTime: string, category: string, day: number) => {
    const rms = getRoomsForCell(startTime, endTime, category, day);
    setRoomCellDialog({
      dayOfWeek: day,
      startTime,
      endTime,
      classCategory: category,
      assignedRoomIds: rms.map((r) => r.room_id),
    });
  };

  const removeRoomFromCell = async (roomId: string, startTime: string, endTime: string, category: string, day: number) => {
    await (supabase as any)
      .from("room_schedules")
      .delete()
      .eq("room_id", roomId)
      .eq("day_of_week", day)
      .eq("start_time", startTime)
      .eq("end_time", endTime)
      .eq("class_category", category)
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .eq("week_number", selectedWeek);
    toast({ title: "Room removed" });
    fetchData();
  };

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

  const moveStaffAssignment = async (
    staffId: string,
    from: { startTime: string; endTime: string; category: string; day: number },
    to: { startTime: string; endTime: string; category: string; day: number }
  ) => {
    if (
      from.startTime === to.startTime &&
      from.endTime === to.endTime &&
      from.category === to.category &&
      from.day === to.day
    ) {
      return;
    }

    // Target cell must not have an event
    if (getEventForCell(to.startTime, to.endTime, to.category, to.day)) {
      toast({ title: "Cannot move", description: "Target cell has an event.", variant: "destructive" });
      return;
    }

    // Already assigned to target cell
    const targetCellStaff = getStaffForCell(to.startTime, to.endTime, to.category, to.day);
    if (targetCellStaff.some((s) => s.staff_id === staffId)) {
      toast({ title: "Already assigned", description: "Staff already in target cell.", variant: "destructive" });
      return;
    }

    // Validate staff has the target class_category
    const { data: staffRow } = await supabase
      .from("staff")
      .select("class_category")
      .eq("id", staffId)
      .maybeSingle();
    if (!staffRow?.class_category?.includes(to.category)) {
      toast({ title: "Cannot move", description: `Staff is not assigned to ${to.category} class.`, variant: "destructive" });
      return;
    }

    // Staff cannot teach more than 1 class in same time slot
    const conflictOtherClass = scheduleEntries.some(
      (e) =>
        e.staff_id === staffId &&
        e.day_of_week === to.day &&
        e.start_time === to.startTime &&
        e.end_time === to.endTime &&
        e.class_category !== to.category &&
        !(
          e.start_time === from.startTime &&
          e.end_time === from.endTime &&
          e.class_category === from.category &&
          e.day_of_week === from.day
        )
    );
    if (conflictOtherClass) {
      toast({ title: "Conflict", description: "Staff already teaches another class in this slot.", variant: "destructive" });
      return;
    }

    // Consecutive hours rule (exclude original cell)
    const entriesWithoutOriginal = scheduleEntries.filter(
      (e) =>
        !(
          e.staff_id === staffId &&
          e.start_time === from.startTime &&
          e.end_time === from.endTime &&
          e.class_category === from.category &&
          e.day_of_week === from.day
        )
    );
    if (
      checkConsecutiveHours(
        staffId, to.day, to.startTime, to.endTime,
        entriesWithoutOriginal, timeSlots, [], to.category
      )
    ) {
      toast({ title: "Cannot move", description: "Would exceed 2 consecutive hours without a break.", variant: "destructive" });
      return;
    }

    const { error } = await supabase
      .from("staff_schedules")
      .update({
        day_of_week: to.day,
        start_time: to.startTime,
        end_time: to.endTime,
        class_category: to.category,
      })
      .eq("staff_id", staffId)
      .eq("day_of_week", from.day)
      .eq("start_time", from.startTime)
      .eq("end_time", from.endTime)
      .eq("class_category", from.category)
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .eq("week_number", selectedWeek);

    if (error) {
      toast({ title: "Error moving staff", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Staff moved" });
    fetchData();
  };

  const removeStaffFromCell = async (staffId: string, startTime: string, endTime: string, category: string, day: number) => {
    await supabase
      .from("staff_schedules")
      .delete()
      .eq("staff_id", staffId)
      .eq("day_of_week", day)
      .eq("start_time", startTime)
      .eq("end_time", endTime)
      .eq("class_category", category)
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .eq("week_number", selectedWeek);
    toast({ title: "Staff removed" });
    fetchData();
  };

  const removeEvent = async (eventId: string) => {
    await supabase.from("staff_schedules").delete().eq("id", eventId);
    toast({ title: "Event removed" });
    fetchData();
  };

  const requestDeleteTimeSlot = async (slot: TimeSlot) => {
    // Count impacted rows across ALL weeks of this month so admin sees the real impact
    const { data } = await supabase
      .from("staff_schedules")
      .select("staff_id, event_name")
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear)
      .eq("start_time", slot.start_time)
      .eq("end_time", slot.end_time)
      .eq("is_time_slot_marker", false);
    const assignments = (data ?? []).filter((r: any) => r.staff_id && !r.event_name).length;
    const events = (data ?? []).filter((r: any) => r.event_name).length;
    setSlotDeleteImpact({ assignments, events });
    setSlotToDelete(slot);
  };

  const confirmDeleteTimeSlot = async () => {
    if (!slotToDelete) return;
    await supabase
      .from("staff_schedules")
      .delete()
      .eq("start_time", slotToDelete.start_time)
      .eq("end_time", slotToDelete.end_time)
      .eq("schedule_month", selectedMonth)
      .eq("schedule_year", selectedYear);
    toast({ title: "Time slot removed", description: "Semua penugasan & event di slot ini juga ikut terhapus." });
    setSlotToDelete(null);
    fetchData();
  };

  const autoSchedule = async () => {
    setAutoScheduling(true);
    try {
      // 1. Fetch all active staff with class_category
      const { data: allStaff } = await supabase
        .from("staff")
        .select("id, name, class_category")
        .eq("status", "active")
        .eq("role", "teacher");

      if (!allStaff || allStaff.length === 0) {
        toast({ title: "No active staff found", variant: "destructive" });
        setAutoScheduling(false);
        return;
      }

      // 2. Fetch rooms and students for ratio calculation
      const { data: allRooms } = await supabase.from("rooms").select("id, name");
      const { data: allStudents } = await supabase
        .from("students")
        .select("id, room_id")
        .eq("status", "active");
      const { data: allStudentSchedules } = await supabase
        .from("student_schedules")
        .select("student_id, day_of_week, start_time, end_time")
        .eq("is_active", true);

      const getStudentCountForCell = (category: string, day: number, startT: string, endT: string): number => {
        const matchingRoomIds = (allRooms || [])
          .filter((r) => r.name.toUpperCase().startsWith(category))
          .map((r) => r.id);
        const studentsInRooms = (allStudents || [])
          .filter((s) => s.room_id && matchingRoomIds.includes(s.room_id))
          .map((s) => s.id);
        if (studentsInRooms.length === 0) return 0;
        const scheduled = (allStudentSchedules || []).filter(
          (ss) =>
            studentsInRooms.includes(ss.student_id) &&
            ss.day_of_week === day &&
            ss.start_time <= endT &&
            ss.end_time >= startT
        );
        return new Set(scheduled.map((s) => s.student_id)).size;
      };

      // 3. Build assignments tracking existing entries
      const currentEntries: ScheduleEntryType[] = [...scheduleEntries];
      const newAssignments: {
        staff_id: string;
        day_of_week: number;
        start_time: string;
        end_time: string;
        class_category: string;
        schedule_month: number;
        schedule_year: number;
        week_number: number;
      }[] = [];

      // 4. Iterate each cell: timeslot × category × day
      for (const slot of timeSlots) {
        for (const category of CLASS_CATEGORIES) {
          for (const day of DAYS) {
            // Skip if cell has event
            const hasEvent = scheduleEvents.some(
              (e) =>
                e.start_time === slot.start_time &&
                e.end_time === slot.end_time &&
                e.day_of_week === day &&
                e.class_category === category
            );
            if (hasEvent) continue;

            // Get already-assigned staff for this cell
            const existingStaff = currentEntries.filter(
              (e) =>
                e.start_time === slot.start_time &&
                e.end_time === slot.end_time &&
                e.class_category === category &&
                e.day_of_week === day
            );

            // Calculate how many staff needed
            let neededStaff = 0;
            if (useRatioRule) {
              const studentCount = getStudentCountForCell(category, day, slot.start_time, slot.end_time);
              const ratioConfig = RATIO_CONFIG[category];
              if (ratioConfig && studentCount > 0) {
                neededStaff = Math.ceil(studentCount / ratioConfig.max);
              } else if (studentCount > 0) {
                neededStaff = 1; // Default for BABY or unknown
              }
            } else {
              // Without ratio rule, assign at least 1 staff per cell
              neededStaff = 1;
            }

            const currentCount = existingStaff.length;
            if (currentCount >= neededStaff) continue;

            // Find eligible staff (matching class, not exceeding 2hr rule, not in another class same slot)
            const eligibleStaff = allStaff.filter((s) => {
              if (!s.class_category || !s.class_category.includes(category)) return false;
              if (existingStaff.some((e) => e.staff_id === s.id)) return false;

              // Rule: staff can't teach more than 1 class in the same time slot
              const alreadyInOtherClass = currentEntries.some(
                (e) =>
                  e.staff_id === s.id &&
                  e.day_of_week === day &&
                  e.start_time === slot.start_time &&
                  e.end_time === slot.end_time &&
                  e.class_category !== category
              );
              if (alreadyInOtherClass) return false;

              // Check consecutive hours
              const entriesWithoutThisCell = currentEntries.filter(
                (e) =>
                  !(
                    e.start_time === slot.start_time &&
                    e.end_time === slot.end_time &&
                    e.class_category === category &&
                    e.day_of_week === day
                  )
              );
              return !checkConsecutiveHours(
                s.id, day, slot.start_time, slot.end_time,
                entriesWithoutThisCell, timeSlots, [], category
              );
            });

            // Assign staff up to the needed count
            const toAssign = neededStaff - currentCount;
            for (let i = 0; i < Math.min(toAssign, eligibleStaff.length); i++) {
              const staff = eligibleStaff[i];
              const newEntry: ScheduleEntryType = {
                staff_id: staff.id,
                staff_name: staff.name,
                day_of_week: day,
                start_time: slot.start_time,
                end_time: slot.end_time,
                class_category: category,
              };
              currentEntries.push(newEntry);
              newAssignments.push({
                staff_id: staff.id,
                day_of_week: day,
                start_time: slot.start_time,
                end_time: slot.end_time,
                class_category: category,
                schedule_month: selectedMonth,
                schedule_year: selectedYear,
                week_number: selectedWeek,
              });
            }
          }
        }
      }

      if (newAssignments.length === 0) {
        toast({ title: "No assignments needed", description: "All cells are already adequately staffed or no students are scheduled." });
        setAutoScheduleDialogOpen(false);
        setAutoScheduling(false);
        return;
      }

      // 5. Insert all new assignments
      const { error } = await supabase.from("staff_schedules").insert(newAssignments as any);
      if (error) throw error;

      toast({ title: "Auto schedule complete", description: `${newAssignments.length} staff assignment(s) added.` });
      setAutoScheduleDialogOpen(false);
      fetchData();
    } catch (e: any) {
      toast({ title: "Error auto scheduling", description: e.message, variant: "destructive" });
    } finally {
      setAutoScheduling(false);
    }
  };

  const rows: { slot: TimeSlot; category: string; rowIndex: number }[] = [];
  let idx = 1;
  timeSlots.forEach((slot) => {
    CLASS_CATEGORIES.forEach((cat) => {
      rows.push({ slot, category: cat, rowIndex: idx++ });
    });
  });

  const renderWeekPage = (
    doc: jsPDF,
    weekNum: number,
    entries: ScheduleEntry[],
    events: ScheduleEvent[],
    isFirst: boolean,
  ) => {
    if (!isFirst) doc.addPage();
    const weekRange = weeksOfMonth.find((w) => w.num === weekNum);
    const title = `Staff Schedule — ${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
    const subtitle = `Week ${weekNum}${weekRange ? ` (${formatWeekRange(weekRange)})` : ""}${filterStaffId !== "all" && filteredStaff ? ` · Filter: ${filteredStaff.name}` : ""}`;

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(title, 14, 14);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(subtitle, 14, 20);

    const head = [["Time", "Class", ...DAYS.map((d) => DAY_NAMES[d])]];
    const body: any[] = [];

    timeSlots.forEach((slot) => {
      CLASS_CATEGORIES.forEach((cat, catIdx) => {
        const row: any[] = [];
        if (catIdx === 0) {
          row.push({
            content: `${formatTime(slot.start_time)}-${formatTime(slot.end_time)}`,
            rowSpan: CLASS_CATEGORIES.length,
            styles: { valign: "middle", halign: "center", fontStyle: "bold" },
          });
        }
        row.push({ content: cat, styles: { halign: "center", fontStyle: "bold", fontSize: 8 } });
        DAYS.forEach((day) => {
          const event = events.find(
            (e) => e.start_time === slot.start_time && e.end_time === slot.end_time && e.day_of_week === day && e.class_category === cat,
          );
          if (event) {
            row.push({ content: event.name, styles: { fontStyle: "bold", halign: "center", fontSize: 8 } });
          } else {
            const staff = entries.filter(
              (e) => e.start_time === slot.start_time && e.end_time === slot.end_time && e.class_category === cat && e.day_of_week === day,
            );
            row.push({ content: staff.map((s) => s.staff_name).join(", "), styles: { fontSize: 8, halign: "center" } });
          }
        });
        body.push(row);
      });
    });

    autoTable(doc, {
      head,
      body,
      startY: 25,
      theme: "grid",
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9, halign: "center" },
      styles: { fontSize: 8, cellPadding: 1.5, overflow: "linebreak" },
      columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 18 } },
      margin: { left: 10, right: 10 },
    });
  };

  const downloadCurrentWeekPDF = () => {
    if (timeSlots.length === 0) {
      toast({ title: "Nothing to export", description: "No time slots in this schedule.", variant: "destructive" });
      return;
    }
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    renderWeekPage(doc, selectedWeek, scheduleEntries, scheduleEvents, true);
    doc.save(`staff-schedule-${MONTH_NAMES[selectedMonth].toLowerCase()}-${selectedYear}-w${selectedWeek}.pdf`);
    setPdfDialogOpen(false);
  };

  const downloadMonthPDF = async () => {
    if (timeSlots.length === 0) {
      toast({ title: "Nothing to export", description: "No time slots in this schedule.", variant: "destructive" });
      return;
    }
    setDownloadingPdf(true);
    try {
      const { data, error } = await supabase
        .from("staff_schedules")
        .select("*, staff:staff_id(name)")
        .eq("schedule_month", selectedMonth)
        .eq("schedule_year", selectedYear)
        .eq("is_time_slot_marker", false);
      if (error) throw error;

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      weeksOfMonth.forEach((w, i) => {
        const weekRows = (data ?? []).filter((r: any) => r.week_number === w.num);
        const entries: ScheduleEntry[] = weekRows
          .filter((r: any) => r.staff_id && !r.event_name)
          .map((r: any) => ({
            staff_id: r.staff_id,
            staff_name: (r.staff as any)?.name ?? "Unknown",
            day_of_week: r.day_of_week,
            start_time: r.start_time,
            end_time: r.end_time,
            class_category: r.class_category,
          }));
        const events: ScheduleEvent[] = weekRows
          .filter((r: any) => r.event_name)
          .map((r: any) => ({
            id: r.id,
            name: r.event_name,
            day_of_week: r.day_of_week,
            start_time: r.start_time,
            end_time: r.end_time,
            class_category: r.class_category,
            color: r.event_color || "#F59E0B",
          }));
        renderWeekPage(doc, w.num, entries, events, i === 0);
      });
      doc.save(`staff-schedule-${MONTH_NAMES[selectedMonth].toLowerCase()}-${selectedYear}-full-month.pdf`);
      setPdfDialogOpen(false);
    } catch (e: any) {
      toast({ title: "Error generating PDF", description: e.message, variant: "destructive" });
    } finally {
      setDownloadingPdf(false);
    }
  };




  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h1 className="text-2xl font-bold">Staff Schedule</h1>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => setPdfDialogOpen(true)} size="sm" variant="outline">
              <Download className="h-4 w-4 mr-1" /> Download PDF
            </Button>
            <Button onClick={() => setAutoScheduleDialogOpen(true)} size="sm" variant="outline">
              <Wand2 className="h-4 w-4 mr-1" /> Auto Schedule
            </Button>
            <Button onClick={() => {
              const nextWeek = selectedWeek < weeksOfMonth.length ? selectedWeek + 1 : 1;
              const wrap = selectedWeek >= weeksOfMonth.length;
              setCopyTargetMonth(wrap && selectedMonth === 12 ? 1 : wrap ? selectedMonth + 1 : selectedMonth);
              setCopyTargetYear(wrap && selectedMonth === 12 ? selectedYear + 1 : selectedYear);
              setCopyTargetWeek(nextWeek);
              setCopyDialogOpen(true);
            }} size="sm" variant="outline">
              <Copy className="h-4 w-4 mr-1" /> Copy Week
            </Button>
            <Button onClick={() => setAddEventOpen(true)} size="sm" variant="outline">
              <CalendarPlus className="h-4 w-4 mr-1" /> Add Event
            </Button>
            <Button onClick={() => setAddSlotOpen(true)} size="sm">
              <Plus className="h-4 w-4 mr-1" /> Add Time Slot
            </Button>
          </div>
        </div>

        {/* Month navigation */}
        <div className="flex items-center justify-center gap-3">
          <Button variant="ghost" size="icon" onClick={goToPrevMonth}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <span className="text-lg font-semibold min-w-[180px] text-center">
            {MONTH_NAMES[selectedMonth]} {selectedYear}
          </span>
          <Button variant="ghost" size="icon" onClick={goToNextMonth}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Week tabs */}
        <div className="flex items-center justify-center gap-1 flex-wrap">
          {weeksOfMonth.map((w) => {
            const active = w.num === selectedWeek;
            return (
              <button
                key={w.num}
                onClick={() => setSelectedWeek(w.num)}
                className={`px-3 py-1.5 rounded-md text-sm transition-colors border ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground/70 border-border hover:bg-muted"
                }`}
              >
                <span className="font-medium">Week {w.num}</span>
                <span className={`ml-2 text-xs ${active ? "opacity-90" : "text-muted-foreground"}`}>
                  {formatWeekRange(w)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Staff filter + live counts */}
        <div className="flex items-center justify-between gap-3 flex-wrap rounded-lg border bg-card px-3 py-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Label className="text-sm text-muted-foreground">Filter by Staff</Label>
            <Select value={filterStaffId} onValueChange={setFilterStaffId}>
              <SelectTrigger className="h-8 w-[220px]">
                <SelectValue placeholder="All staff" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All staff</SelectItem>
                {staffList.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filterStaffId !== "all" && (
              <Button variant="ghost" size="sm" className="h-8" onClick={() => setFilterStaffId("all")}>
                <X className="h-3.5 w-3.5 mr-1" /> Clear
              </Button>
            )}
          </div>
          {filterStaffId !== "all" && filteredStaff && (
            <div className="flex items-center gap-2 text-sm flex-wrap">
              <Badge variant="secondary" className="font-normal">
                Week {selectedWeek}: <span className="ml-1 font-semibold">{weekSessions}</span> sesi · {weekHours.toFixed(1)}j
              </Badge>
              <Badge variant="secondary" className="font-normal">
                {MONTH_NAMES[selectedMonth]}: <span className="ml-1 font-semibold">{monthSessions}</span> sesi · {monthHours.toFixed(1)}j
              </Badge>
            </div>
          )}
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
                      const event = getEventForCell(slot.start_time, slot.end_time, category, day);
                      const staff = getStaffForCell(slot.start_time, slot.end_time, category, day);

                      if (event) {
                        return (
                          <td
                            key={day}
                            className="border px-2 py-1 text-center text-xs font-bold"
                            style={{ backgroundColor: event.color + "40", color: event.color }}
                          >
                            <div className="flex items-center justify-center gap-1">
                              <span>{event.name}</span>
                              <button
                                className="opacity-60 hover:opacity-100"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeEvent(event.id);
                                }}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={day}
                          className="border px-2 py-1 cursor-pointer hover:bg-accent/50 transition-colors"
                          onClick={() => openCell(slot.start_time, slot.end_time, category, day)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const raw = e.dataTransfer.getData("application/json");
                            if (!raw) return;
                            try {
                              const payload = JSON.parse(raw);
                              moveStaffAssignment(
                                payload.staffId,
                                {
                                  startTime: payload.startTime,
                                  endTime: payload.endTime,
                                  category: payload.category,
                                  day: payload.day,
                                },
                                {
                                  startTime: slot.start_time,
                                  endTime: slot.end_time,
                                  category,
                                  day,
                                }
                              );
                            } catch {}
                          }}
                        >
                          <div className="flex flex-wrap gap-1 justify-center">
                            {staff.map((s) => {
                              const color = getStaffColor(s.staff_id);
                              const dimmed = filterStaffId !== "all" && s.staff_id !== filterStaffId;
                              return (
                                <Badge
                                  key={s.staff_id}
                                  draggable
                                  onDragStart={(e) => {
                                    e.stopPropagation();
                                    e.dataTransfer.effectAllowed = "move";
                                    e.dataTransfer.setData(
                                      "application/json",
                                      JSON.stringify({
                                        staffId: s.staff_id,
                                        startTime: slot.start_time,
                                        endTime: slot.end_time,
                                        category,
                                        day,
                                      })
                                    );
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className={`${color.bg} ${color.text} ${color.border} border text-[10px] px-1.5 py-0 gap-0.5 font-medium hover:opacity-80 cursor-grab active:cursor-grabbing transition-opacity ${dimmed ? "opacity-15 hover:opacity-40" : ""}`}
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
                          {(() => {
                            const rms = getRoomsForCell(slot.start_time, slot.end_time, category, day);
                            return (
                              <div className="flex flex-wrap gap-1 justify-center mt-1 pt-1 border-t border-dashed border-border/60">
                                {rms.map((r) => (
                                  <Badge
                                    key={r.room_id}
                                    variant="outline"
                                    onClick={(e) => e.stopPropagation()}
                                    className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 text-[10px] px-1.5 py-0 gap-0.5 font-medium"
                                  >
                                    <DoorOpen className="h-2.5 w-2.5" />
                                    {r.room_name}
                                    <button
                                      className="hover:opacity-60 ml-0.5"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeRoomFromCell(r.room_id, slot.start_time, slot.end_time, category, day);
                                      }}
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </Badge>
                                ))}
                                <button
                                  type="button"
                                  title="Assign rooms"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openRoomCell(slot.start_time, slot.end_time, category, day);
                                  }}
                                  className="text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5 px-1 rounded hover:bg-accent"
                                >
                                  <DoorOpen className="h-3 w-3" />
                                  {rms.length === 0 ? "Room" : "+"}
                                </button>
                              </div>
                            );
                          })()}
                        </td>
                      );
                    })}
                    {isFirstInSlot ? (
                      <td className="border px-1 py-1 text-center" rowSpan={CLASS_CATEGORIES.length}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => requestDeleteTimeSlot(slot)}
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

      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Copy Week Schedule</DialogTitle>
            <DialogDescription>
              Copy <strong>Week {selectedWeek}</strong> of {MONTH_NAMES[selectedMonth]} {selectedYear} to another week.
              Existing assignments in the target week will be replaced.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Target Month</Label>
              <div className="flex gap-2 mt-1">
                <Select value={String(copyTargetMonth)} onValueChange={(v) => setCopyTargetMonth(Number(v))}>
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.slice(1).map((name, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={String(copyTargetYear)} onValueChange={(v) => setCopyTargetYear(Number(v))}>
                  <SelectTrigger className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 5 }, (_, i) => selectedYear - 1 + i).map((y) => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Target Week</Label>
              <Select value={String(copyTargetWeek)} onValueChange={(v) => setCopyTargetWeek(Number(v))}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getWeeksOfMonth(copyTargetMonth, copyTargetYear).map((w) => (
                    <SelectItem key={w.num} value={String(w.num)}>
                      Week {w.num} — {formatWeekRange(w)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopyDialogOpen(false)}>Cancel</Button>
            <Button onClick={copyToMonth} disabled={copying}>
              {copying ? "Copying..." : "Copy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pdfDialogOpen} onOpenChange={(o) => !downloadingPdf && setPdfDialogOpen(o)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Download Schedule PDF</DialogTitle>
            <DialogDescription>
              Choose what to export from <strong>{MONTH_NAMES[selectedMonth]} {selectedYear}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="outline"
              className="justify-start h-auto py-3"
              onClick={downloadCurrentWeekPDF}
              disabled={downloadingPdf}
            >
              <Download className="h-4 w-4 mr-2" />
              <div className="text-left">
                <div className="font-medium">Current Week Only</div>
                <div className="text-xs text-muted-foreground">Week {selectedWeek} · 1 page</div>
              </div>
            </Button>
            <Button
              variant="outline"
              className="justify-start h-auto py-3"
              onClick={downloadMonthPDF}
              disabled={downloadingPdf}
            >
              <Download className="h-4 w-4 mr-2" />
              <div className="text-left">
                <div className="font-medium">Full Month</div>
                <div className="text-xs text-muted-foreground">All {weeksOfMonth.length} weeks · {weeksOfMonth.length} pages</div>
              </div>
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPdfDialogOpen(false)} disabled={downloadingPdf}>
              {downloadingPdf ? "Generating..." : "Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={autoScheduleDialogOpen} onOpenChange={setAutoScheduleDialogOpen}>

        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Auto Schedule Staff</DialogTitle>
            <DialogDescription>
              Automatically assign staff to empty cells based on scheduling rules:
            </DialogDescription>
          </DialogHeader>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
            <li>Staff are only assigned to their designated class categories</li>
            <li>A staff member cannot be assigned to more than one room/class in the same time slot on the same day</li>

            {useRatioRule && (
              <li>Assignments follow student-to-staff ratios (Toddler 1:2-3, Kids/Preteen 1:4)</li>
            )}
            {!useRatioRule && (
              <li>Each empty cell will be assigned at least 1 eligible staff</li>
            )}
          </ul>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="ratio-rule" className="text-sm font-medium">Use Student Ratio Rule</Label>
              <p className="text-xs text-muted-foreground">
                {useRatioRule ? "Staff count based on student-to-staff ratio" : "Assign 1 staff per cell regardless of student count"}
              </p>
            </div>
            <Switch id="ratio-rule" checked={useRatioRule} onCheckedChange={setUseRatioRule} />
          </div>
          <p className="text-sm font-medium">
            This will fill empty cells for <strong>Week {selectedWeek}</strong> of <strong>{MONTH_NAMES[selectedMonth]} {selectedYear}</strong>. Existing assignments will not be changed.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAutoScheduleDialogOpen(false)}>Cancel</Button>
            <Button onClick={autoSchedule} disabled={autoScheduling}>
              {autoScheduling ? "Scheduling..." : "Auto Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
          scheduleMonth={selectedMonth}
          scheduleYear={selectedYear}
          weekNumber={selectedWeek}
          timeSlots={timeSlots}
          scheduleEntries={scheduleEntries}
        />
      )}

      {roomCellDialog && (
        <ScheduleAssignRoomDialog
          open={!!roomCellDialog}
          onOpenChange={(open) => !open && setRoomCellDialog(null)}
          dayOfWeek={roomCellDialog.dayOfWeek}
          startTime={roomCellDialog.startTime}
          endTime={roomCellDialog.endTime}
          classCategory={roomCellDialog.classCategory}
          assignedRoomIds={roomCellDialog.assignedRoomIds}
          onSaved={fetchData}
          scheduleMonth={selectedMonth}
          scheduleYear={selectedYear}
          weekNumber={selectedWeek}
        />
      )}

      <AddTimeSlotDialog
        open={addSlotOpen}
        onOpenChange={setAddSlotOpen}
        onAdded={fetchData}
        existingSlots={timeSlots}
        scheduleMonth={selectedMonth}
        scheduleYear={selectedYear}
      />

      <AddEventDialog
        open={addEventOpen}
        onOpenChange={setAddEventOpen}
        onAdded={fetchData}
        timeSlots={timeSlots}
        scheduleMonth={selectedMonth}
        scheduleYear={selectedYear}
        weekNumber={selectedWeek}
      />

      <AlertDialog open={!!slotToDelete} onOpenChange={(open) => !open && setSlotToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Time Slot?</AlertDialogTitle>
            <AlertDialogDescription>
              Slot <strong>{slotToDelete && formatTime(slotToDelete.start_time)}–{slotToDelete && formatTime(slotToDelete.end_time)}</strong> akan dihapus dari {MONTH_NAMES[selectedMonth]} {selectedYear}.
              {(slotDeleteImpact.assignments > 0 || slotDeleteImpact.events > 0) ? (
                <>
                  {" "}Ini juga akan menghapus <strong>{slotDeleteImpact.assignments}</strong> penugasan staff
                  {slotDeleteImpact.events > 0 && <> dan <strong>{slotDeleteImpact.events}</strong> event</>}
                  {" "}di seluruh minggu pada bulan ini. Tindakan ini tidak bisa dibatalkan.
                </>
              ) : (
                <> Tidak ada penugasan/event di slot ini.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteTimeSlot} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
