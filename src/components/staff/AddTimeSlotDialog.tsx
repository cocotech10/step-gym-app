import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  sort_order: number;
}

interface AddTimeSlotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  existingSlots: TimeSlot[];
  scheduleMonth: number;
  scheduleYear: number;
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function AddTimeSlotDialog({ open, onOpenChange, onAdded, existingSlots, scheduleMonth, scheduleYear }: AddTimeSlotDialogProps) {
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleSave = async () => {
    if (!startTime || !endTime) return;

    if (toMin(endTime) <= toMin(startTime)) {
      toast({
        title: "Invalid time range",
        description: "End time must be greater than start time.",
        variant: "destructive",
      });
      return;
    }

    if (existingSlots.some((s) => s.start_time === startTime && s.end_time === endTime)) {
      toast({ title: "Duplicate time slot", description: "This time slot already exists.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // Build new ordered list by start_time (then end_time) and assign sort_order accordingly
      const combined = [
        ...existingSlots.map((s) => ({ id: s.id, start_time: s.start_time, end_time: s.end_time, isNew: false })),
        { id: "__new__", start_time: startTime, end_time: endTime, isNew: true },
      ].sort((a, b) => {
        const d = toMin(a.start_time) - toMin(b.start_time);
        return d !== 0 ? d : toMin(a.end_time) - toMin(b.end_time);
      });

      const newSortOrder = combined.findIndex((s) => s.isNew);

      const { error: insertErr } = await supabase.from("staff_schedules").insert({
        start_time: startTime,
        end_time: endTime,
        sort_order: newSortOrder,
        is_time_slot_marker: true,
        schedule_month: scheduleMonth,
        schedule_year: scheduleYear,
      } as any);
      if (insertErr) throw insertErr;

      // Re-number existing slots so order matches chronological start_time
      const updates = combined
        .filter((s) => !s.isNew)
        .map((s, idx) => {
          const order = combined.findIndex((c) => c.id === s.id);
          return { id: s.id, sort_order: order };
        })
        .filter((u) => {
          const original = existingSlots.find((es) => es.id === u.id);
          return original && original.sort_order !== u.sort_order;
        });

      for (const u of updates) {
        await supabase.from("staff_schedules").update({ sort_order: u.sort_order }).eq("id", u.id);
      }

      toast({ title: "Time slot added" });
      onAdded();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle>Add Time Slot</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Start Time</Label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <Label>End Time</Label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Adding..." : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
