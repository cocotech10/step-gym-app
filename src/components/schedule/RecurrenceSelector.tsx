import { useState } from "react";
import { format, getDay } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type RecurrenceType = 
  | "none" 
  | "daily" 
  | "weekly" 
  | "monthly" 
  | "annually" 
  | "weekdays" 
  | "custom";

export interface CustomRecurrence {
  interval: number;
  frequency: "day" | "week" | "month" | "year";
  weekDays: number[]; // 0 = Sunday, 1 = Monday, etc.
  endType: "never" | "on" | "after";
  endDate?: Date;
  occurrences?: number;
}

export interface RecurrenceConfig {
  type: RecurrenceType;
  custom?: CustomRecurrence;
}

interface RecurrenceSelectorProps {
  selectedDate: Date;
  value: RecurrenceConfig;
  onChange: (config: RecurrenceConfig) => void;
}

const DAY_NAMES = ["S", "M", "T", "W", "T", "F", "S"];
const FULL_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function RecurrenceSelector({ selectedDate, value, onChange }: RecurrenceSelectorProps) {
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [tempCustom, setTempCustom] = useState<CustomRecurrence>({
    interval: 1,
    frequency: "week",
    weekDays: [getDay(selectedDate)],
    endType: "never",
    occurrences: 13,
  });

  const dayOfWeek = getDay(selectedDate);
  const dayName = FULL_DAY_NAMES[dayOfWeek];
  const weekOfMonth = Math.ceil(selectedDate.getDate() / 7);
  const weekOrdinal = weekOfMonth === 1 ? "first" : weekOfMonth === 2 ? "second" : weekOfMonth === 3 ? "third" : weekOfMonth === 4 ? "fourth" : "fifth";

  const getRecurrenceLabel = (type: RecurrenceType): string => {
    switch (type) {
      case "none":
        return "Does not repeat";
      case "daily":
        return "Daily";
      case "weekly":
        return `Weekly on ${dayName}`;
      case "monthly":
        return `Monthly on the ${weekOrdinal} ${dayName}`;
      case "annually":
        return `Annually on ${format(selectedDate, "MMMM d")}`;
      case "weekdays":
        return "Every weekday (Monday to Friday)";
      case "custom":
        return getCustomLabel(value.custom);
      default:
        return "Does not repeat";
    }
  };

  const getCustomLabel = (custom?: CustomRecurrence): string => {
    if (!custom) return "Custom...";
    
    let label = `Every ${custom.interval > 1 ? custom.interval + " " : ""}`;
    
    if (custom.frequency === "week" && custom.weekDays.length > 0) {
      const days = custom.weekDays.sort().map(d => FULL_DAY_NAMES[d].slice(0, 3)).join(", ");
      label += `${custom.interval > 1 ? "weeks" : "week"} on ${days}`;
    } else {
      label += custom.frequency + (custom.interval > 1 ? "s" : "");
    }

    if (custom.endType === "on" && custom.endDate) {
      label += `, until ${format(custom.endDate, "MMM d, yyyy")}`;
    } else if (custom.endType === "after" && custom.occurrences) {
      label += `, ${custom.occurrences} times`;
    }

    return label;
  };

  const handleTypeChange = (type: string) => {
    if (type === "custom") {
      setTempCustom({
        interval: 1,
        frequency: "week",
        weekDays: [dayOfWeek],
        endType: "never",
        occurrences: 13,
      });
      setCustomDialogOpen(true);
    } else {
      onChange({ type: type as RecurrenceType });
    }
  };

  const handleCustomDone = () => {
    onChange({ type: "custom", custom: tempCustom });
    setCustomDialogOpen(false);
  };

  const toggleWeekDay = (day: number) => {
    setTempCustom(prev => ({
      ...prev,
      weekDays: prev.weekDays.includes(day)
        ? prev.weekDays.filter(d => d !== day)
        : [...prev.weekDays, day].sort()
    }));
  };

  return (
    <>
      <Select value={value.type} onValueChange={handleTypeChange}>
        <SelectTrigger className="bg-background">
          <SelectValue>
            {getRecurrenceLabel(value.type)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="bg-popover z-50">
          <SelectItem value="none">Does not repeat</SelectItem>
          <SelectItem value="daily">Daily</SelectItem>
          <SelectItem value="weekly">Weekly on {dayName}</SelectItem>
          <SelectItem value="monthly">Monthly on the {weekOrdinal} {dayName}</SelectItem>
          <SelectItem value="annually">Annually on {format(selectedDate, "MMMM d")}</SelectItem>
          <SelectItem value="weekdays">Every weekday (Monday to Friday)</SelectItem>
          <SelectItem value="custom">Custom...</SelectItem>
        </SelectContent>
      </Select>

      {/* Custom Recurrence Dialog */}
      <Dialog open={customDialogOpen} onOpenChange={setCustomDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-primary">Custom recurrence</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Repeat every */}
            <div className="flex items-center gap-4">
              <Label className="text-sm text-muted-foreground whitespace-nowrap">Repeat every</Label>
              <Input
                type="number"
                min={1}
                max={99}
                value={tempCustom.interval}
                onChange={(e) => setTempCustom(prev => ({ ...prev, interval: parseInt(e.target.value) || 1 }))}
                className="w-16 text-center"
              />
              <Select 
                value={tempCustom.frequency} 
                onValueChange={(v) => setTempCustom(prev => ({ ...prev, frequency: v as any }))}
              >
                <SelectTrigger className="w-24 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="day">day</SelectItem>
                  <SelectItem value="week">week</SelectItem>
                  <SelectItem value="month">month</SelectItem>
                  <SelectItem value="year">year</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Repeat on (only for weekly) */}
            {tempCustom.frequency === "week" && (
              <div className="space-y-3">
                <Label className="text-sm text-muted-foreground">Repeat on</Label>
                <div className="flex gap-2">
                  {DAY_NAMES.map((name, index) => (
                    <Button
                      key={index}
                      type="button"
                      variant="outline"
                      size="icon"
                      className={cn(
                        "h-8 w-8 rounded-full text-xs",
                        tempCustom.weekDays.includes(index) 
                          ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                          : "hover:bg-accent"
                      )}
                      onClick={() => toggleWeekDay(index)}
                    >
                      {name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Ends */}
            <div className="space-y-3">
              <Label className="text-sm text-muted-foreground">Ends</Label>
              <RadioGroup 
                value={tempCustom.endType} 
                onValueChange={(v) => setTempCustom(prev => ({ ...prev, endType: v as any }))}
                className="space-y-3"
              >
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="never" id="never" />
                  <Label htmlFor="never" className="font-normal cursor-pointer">Never</Label>
                </div>
                
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="on" id="on" />
                  <Label htmlFor="on" className="font-normal cursor-pointer">On</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        disabled={tempCustom.endType !== "on"}
                        className={cn(
                          "w-[140px] justify-start text-left font-normal",
                          !tempCustom.endDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {tempCustom.endDate ? format(tempCustom.endDate, "MMM d, yyyy") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={tempCustom.endDate}
                        onSelect={(date) => setTempCustom(prev => ({ ...prev, endDate: date }))}
                        disabled={(date) => date < selectedDate}
                        initialFocus
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="after" id="after" />
                  <Label htmlFor="after" className="font-normal cursor-pointer">After</Label>
                  <Input
                    type="number"
                    min={1}
                    max={999}
                    value={tempCustom.occurrences || 13}
                    onChange={(e) => setTempCustom(prev => ({ ...prev, occurrences: parseInt(e.target.value) || 1 }))}
                    disabled={tempCustom.endType !== "after"}
                    className="w-16 text-center"
                  />
                  <span className="text-sm text-muted-foreground">occurrences</span>
                </div>
              </RadioGroup>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setCustomDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCustomDone}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
