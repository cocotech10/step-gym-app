import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DoorOpen } from "lucide-react";

interface Room {
  id: string;
  name: string;
}

interface ScheduleAssignRoomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classCategory: string;
  assignedRoomIds: string[];
  onSaved: () => void;
  scheduleMonth: number;
  scheduleYear: number;
  weekNumber: number;
}

const dayNames = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ScheduleAssignRoomDialog({
  open,
  onOpenChange,
  dayOfWeek,
  startTime,
  endTime,
  classCategory,
  assignedRoomIds,
  onSaved,
  scheduleMonth,
  scheduleYear,
  weekNumber,
}: ScheduleAssignRoomDialogProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setSelectedIds([...assignedRoomIds]);
    supabase
      .from("rooms")
      .select("id, name")
      .ilike("name", `${classCategory}%`)
      .order("name")
      .then(({ data }) => setRooms((data as Room[]) ?? []));
  }, [open, assignedRoomIds, classCategory]);

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSave = async () => {
    setSaving(true);
    try {
      await supabase
        .from("room_schedules")
        .delete()
        .eq("day_of_week", dayOfWeek)
        .eq("start_time", startTime)
        .eq("end_time", endTime)
        .eq("class_category", classCategory)
        .eq("schedule_month", scheduleMonth)
        .eq("schedule_year", scheduleYear)
        .eq("week_number", weekNumber);

      if (selectedIds.length > 0) {
        const rows = selectedIds.map((room_id) => ({
          room_id,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          class_category: classCategory,
          schedule_month: scheduleMonth,
          schedule_year: scheduleYear,
          week_number: weekNumber,
        }));
        const { error } = await supabase.from("room_schedules").insert(rows as any);
        if (error) throw error;
      }
      toast({ title: "Rooms updated" });
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4" /> Assign Rooms — {dayNames[dayOfWeek]}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {startTime.slice(0, 5)} - {endTime.slice(0, 5)} / {classCategory}
          </p>
        </DialogHeader>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {rooms.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No rooms found for {classCategory}. Add a room in the Rooms menu that starts with "{classCategory}".
            </p>
          )}
          {rooms.map((r) => (
            <div
              key={r.id}
              onClick={() => toggle(r.id)}
              className="flex items-center gap-2 p-2 rounded border cursor-pointer hover:bg-accent"
            >
              <Checkbox
                checked={selectedIds.includes(r.id)}
                onCheckedChange={() => toggle(r.id)}
                onClick={(e) => e.stopPropagation()}
              />
              <span className="text-sm flex-1">{r.name}</span>
            </div>
          ))}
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
