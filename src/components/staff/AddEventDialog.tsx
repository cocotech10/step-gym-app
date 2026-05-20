import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"];
const DAY_OPTIONS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

const COLOR_OPTIONS = [
  { value: "#F59E0B", label: "Amber" },
  { value: "#EF4444", label: "Red" },
  { value: "#3B82F6", label: "Blue" },
  { value: "#10B981", label: "Green" },
  { value: "#8B5CF6", label: "Purple" },
  { value: "#EC4899", label: "Pink" },
  { value: "#F97316", label: "Orange" },
  { value: "#06B6D4", label: "Cyan" },
];

interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
}

interface AddEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  timeSlots: TimeSlot[];
  scheduleMonth: number;
  scheduleYear: number;
  weekNumber: number;
}

export function AddEventDialog({ open, onOpenChange, onAdded, timeSlots, scheduleMonth, scheduleYear, weekNumber }: AddEventDialogProps) {
  const [name, setName] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState<number>(6);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [color, setColor] = useState("#F59E0B");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const selectedSlot = timeSlots.find((s) => s.id === selectedSlotId);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async () => {
    if (!name.trim() || !selectedSlot || selectedCategories.length === 0) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const rows = selectedCategories.map((cat) => ({
        event_name: name.trim(),
        event_color: color,
        day_of_week: dayOfWeek,
        start_time: selectedSlot.start_time,
        end_time: selectedSlot.end_time,
        class_category: cat,
        schedule_month: scheduleMonth,
        schedule_year: scheduleYear,
        week_number: weekNumber,
      }));
      const { error } = await supabase.from("staff_schedules").insert(rows as any);
      if (error) throw error;
      toast({ title: "Event added" });
      onAdded();
      onOpenChange(false);
      setName("");
      setSelectedCategories([]);
      setSelectedSlotId("");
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
          <DialogTitle>Add Event</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Event Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. MEETING/SHARING SESSION" />
          </div>
          <div>
            <Label>Day</Label>
            <Select value={String(dayOfWeek)} onValueChange={(v) => setDayOfWeek(Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {DAY_OPTIONS.map((d) => (
                  <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Time Slot</Label>
            <Select value={selectedSlotId} onValueChange={setSelectedSlotId}>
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
            <Label>Classes</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {CLASS_CATEGORIES.map((cat) => (
                <label key={cat} className="flex items-center gap-1.5 cursor-pointer">
                  <Checkbox
                    checked={selectedCategories.includes(cat)}
                    onCheckedChange={() => toggleCategory(cat)}
                  />
                  <span className="text-sm">{cat}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label>Color</Label>
            <div className="flex gap-2 mt-1 flex-wrap">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`w-7 h-7 rounded-full border-2 transition-all ${color === c.value ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c.value }}
                  onClick={() => setColor(c.value)}
                  title={c.label}
                />
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Adding..." : "Add Event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
