import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Staff {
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
}: ScheduleAssignDialogProps) {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setSelectedIds([...assignedStaffIds]);
      supabase
        .from("staff")
        .select("id, name")
        .eq("status", "active")
        .order("name")
        .then(({ data }) => {
          if (data) setStaffList(data);
        });
    }
  }, [open, assignedStaffIds]);

  const toggleStaff = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            Assign Staff — {dayNames[dayOfWeek]}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {startTime} - {endTime} / {classCategory}
          </p>
        </DialogHeader>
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
            <p className="text-sm text-muted-foreground">No active staff found.</p>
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
