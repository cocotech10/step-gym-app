import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN"];
const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
}

interface Staff {
  id: string;
  name: string;
}

interface AddEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dayOfWeek: number;
  timeSlots: TimeSlot[];
  onAdded: () => void;
}

export function AddEventDialog({ open, onOpenChange, dayOfWeek, timeSlots, onAdded }: AddEventDialogProps) {
  const [name, setName] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [classCategory, setClassCategory] = useState<string>("");
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setName("");
      setSelectedSlot("");
      setClassCategory("");
      setSelectedStaffIds([]);
      supabase
        .from("staff")
        .select("id, name")
        .eq("status", "active")
        .order("name")
        .then(({ data }) => { if (data) setStaffList(data); });
    }
  }, [open]);

  const toggleStaff = (id: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!name.trim() || !selectedSlot) {
      toast({ title: "Please fill in event name and time slot", variant: "destructive" });
      return;
    }
    const slot = timeSlots.find((s) => s.id === selectedSlot);
    if (!slot) return;

    setSaving(true);
    try {
      const { error } = await supabase.from("schedule_events").insert({
        name: name.trim(),
        day_of_week: dayOfWeek,
        start_time: slot.start_time,
        end_time: slot.end_time,
        class_category: classCategory || null,
        staff_ids: selectedStaffIds,
      });
      if (error) throw error;
      toast({ title: "Event added" });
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Event — {DAY_NAMES[dayOfWeek]}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Event Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. MEETING/SHARING SESSION" />
          </div>
          <div>
            <Label>Time Slot</Label>
            <Select value={selectedSlot} onValueChange={setSelectedSlot}>
              <SelectTrigger><SelectValue placeholder="Select time slot" /></SelectTrigger>
              <SelectContent>
                {timeSlots.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Class (optional, leave empty for day-wide)</Label>
            <Select value={classCategory} onValueChange={setClassCategory}>
              <SelectTrigger><SelectValue placeholder="All classes (day-wide)" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes (day-wide)</SelectItem>
                {CLASS_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Assign Staff (optional)</Label>
            <div className="space-y-1 max-h-40 overflow-y-auto mt-1">
              {staffList.map((s) => (
                <label key={s.id} className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-accent">
                  <Checkbox checked={selectedStaffIds.includes(s.id)} onCheckedChange={() => toggleStaff(s.id)} />
                  <span className="text-sm">{s.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Adding..." : "Add Event"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
