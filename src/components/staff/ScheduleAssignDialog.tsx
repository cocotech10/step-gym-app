import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DoorOpen, Users } from "lucide-react";
import type { ScheduleEntry, TimeSlot } from "@/lib/scheduleUtils";

interface Staff {
  id: string;
  name: string;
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
  classCategory: string | null;
  assignedStaffIds: string[];
  onSaved: () => void;
  scheduleMonth: number;
  scheduleYear: number;
  weekNumber: number;
  timeSlots: TimeSlot[];
  scheduleEntries: ScheduleEntry[];
  mode?: "staff" | "rooms" | "both";
}

const dayNames = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ScheduleAssignDialog({
  open,
  onOpenChange,
  dayOfWeek,
  startTime,
  endTime,
  assignedStaffIds,
  onSaved,
  scheduleMonth,
  scheduleYear,
  weekNumber,
  mode = "both",
}: ScheduleAssignDialogProps) {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setSelectedIds([...assignedStaffIds]);

    supabase
      .from("staff")
      .select("id, name")
      .eq("status", "active")
      .order("name")
      .then(({ data }) => setStaffList((data as Staff[]) ?? []));

    // Load ALL rooms (no class filter)
    supabase
      .from("rooms")
      .select("id, name")
      .order("name")
      .then(({ data }) => setRooms((data as Room[]) ?? []));

    // Load currently assigned room ids for this slot+day (any category)
    (supabase as any)
      .from("room_schedules")
      .select("room_id")
      .eq("day_of_week", dayOfWeek)
      .eq("start_time", startTime)
      .eq("end_time", endTime)
      .eq("schedule_month", scheduleMonth)
      .eq("schedule_year", scheduleYear)
      .eq("week_number", weekNumber)
      .then(({ data }: any) => {
        const ids = Array.from(new Set((data ?? []).map((r: any) => r.room_id))) as string[];
        setSelectedRoomIds(ids);
      });
  }, [open, assignedStaffIds, dayOfWeek, startTime, endTime, scheduleMonth, scheduleYear, weekNumber]);

  const toggleStaff = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const toggleRoom = (id: string) =>
    setSelectedRoomIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));

  const handleSave = async () => {
    setSaving(true);
    try {
      if (mode === "staff" || mode === "both") {
        await supabase
          .from("staff_schedules")
          .delete()
          .eq("day_of_week", dayOfWeek)
          .eq("start_time", startTime)
          .eq("end_time", endTime)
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
            class_category: null,
            schedule_month: scheduleMonth,
            schedule_year: scheduleYear,
            week_number: weekNumber,
          }));
          const { error } = await supabase.from("staff_schedules").insert(rows as any);
          if (error) throw error;
        }
      }

      if (mode === "rooms" || mode === "both") {
        await (supabase as any)
          .from("room_schedules")
          .delete()
          .eq("day_of_week", dayOfWeek)
          .eq("start_time", startTime)
          .eq("end_time", endTime)
          .eq("schedule_month", scheduleMonth)
          .eq("schedule_year", scheduleYear)
          .eq("week_number", weekNumber);

        if (selectedRoomIds.length > 0) {
          const roomRows = selectedRoomIds.map((room_id) => ({
            room_id,
            day_of_week: dayOfWeek,
            start_time: startTime,
            end_time: endTime,
            class_category: null,
            schedule_month: scheduleMonth,
            schedule_year: scheduleYear,
            week_number: weekNumber,
          }));
          const { error: roomErr } = await (supabase as any).from("room_schedules").insert(roomRows);
          if (roomErr) throw roomErr;
        }
      }

      toast({ title: "Schedule updated" });
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast({
        title: "Error saving schedule",
        description: e.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {mode === "rooms" ? "Assign Rooms" : mode === "staff" ? "Assign Staff" : "Assign"} — {dayNames[dayOfWeek]}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {startTime.slice(0, 5)} - {endTime.slice(0, 5)}
          </p>
        </DialogHeader>

        {(mode === "staff" || mode === "both") && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Staff
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {staffList.length === 0 && (
                <p className="text-sm text-muted-foreground">No active staff found.</p>
              )}
              {staffList.map((s) => (
                <div
                  key={s.id}
                  onClick={() => toggleStaff(s.id)}
                  className="flex items-center gap-2 p-2 rounded border border-transparent cursor-pointer hover:bg-accent"
                >
                  <Checkbox
                    checked={selectedIds.includes(s.id)}
                    onCheckedChange={() => toggleStaff(s.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <span className="text-sm flex-1">{s.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === "rooms" || mode === "both") && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <DoorOpen className="h-3.5 w-3.5" /> Rooms
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {rooms.length === 0 && (
                <p className="text-sm text-muted-foreground">No rooms available.</p>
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
        )}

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
