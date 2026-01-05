import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Search, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ActivityRow {
  id: string;
  duration: string;
  domain: string;
  objective: string;
  activity: string;
}

interface Domain {
  id: string;
  name: string;
}

interface Objective {
  id: string;
  title: string | null;
  exercise_raw: string;
}

interface Activity {
  id: string;
  exercise_raw: string;
  exercise_enhanced: string | null;
}

// Searchable Select Component
interface SearchableSelectProps<T> {
  items: T[];
  value: string;
  onSelect: (value: string) => void;
  getItemLabel: (item: T) => string;
  getItemValue: (item: T) => string;
  placeholder: string;
}

function SearchableSelect<T extends { id: string }>({
  items,
  value,
  onSelect,
  getItemLabel,
  getItemValue,
  placeholder,
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredItems = items.filter((item) =>
    getItemLabel(item).toLowerCase().includes(search.toLowerCase())
  );

  const selectedLabel = items.find((item) => getItemValue(item) === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-8 w-full justify-between font-normal text-left"
        >
          <span className="truncate">
            {selectedLabel ? getItemLabel(selectedLabel) : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0 bg-popover" align="start">
        <div className="p-2 border-b">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8"
            />
          </div>
        </div>
        <ScrollArea className="h-[200px]">
          {filteredItems.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground text-center">No results found</p>
          ) : (
            <div className="p-1">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(getItemValue(item));
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full text-left px-2 py-1.5 text-sm rounded-sm hover:bg-accent hover:text-accent-foreground flex items-center gap-2",
                    value === getItemValue(item) && "bg-accent"
                  )}
                >
                  <Check
                    className={cn(
                      "h-4 w-4 shrink-0",
                      value === getItemValue(item) ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="truncate">{getItemLabel(item)}</span>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

export default function CreateLesson() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    period_start_date: "",
    period_end_date: ""
  });
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  
  // Library data
  const [domains, setDomains] = useState<Domain[]>([]);
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [libraryActivities, setLibraryActivities] = useState<Activity[]>([]);

  useEffect(() => {
    fetchLibraryData();
  }, []);

  const fetchLibraryData = async () => {
    const [domainsRes, objectivesRes, activitiesRes] = await Promise.all([
      supabase.from("domains").select("id, name").order("name"),
      supabase.from("objectives").select("id, title, exercise_raw").order("title"),
      supabase.from("activities").select("id, exercise_raw, exercise_enhanced").order("exercise_raw")
    ]);

    if (domainsRes.data) setDomains(domainsRes.data);
    if (objectivesRes.data) setObjectives(objectivesRes.data);
    if (activitiesRes.data) setLibraryActivities(activitiesRes.data);
  };

  const addActivity = () => {
    setActivities([
      ...activities,
      {
        id: crypto.randomUUID(),
        duration: "",
        domain: "",
        objective: "",
        activity: ""
      }
    ]);
  };

  const updateActivity = (id: string, field: keyof ActivityRow, value: string) => {
    setActivities(activities.map(a => 
      a.id === id ? { ...a, [field]: value } : a
    ));
  };

  const removeActivity = (id: string) => {
    setActivities(activities.filter(a => a.id !== id));
  };

  const getObjectiveTitle = (obj: Objective) => {
    if (obj.title) return obj.title;
    const firstLine = obj.exercise_raw.split('\n')[0];
    return firstLine.length > 50 ? firstLine.substring(0, 50) + '...' : firstLine;
  };

  const getActivityTitle = (act: Activity) => {
    const text = act.exercise_enhanced || act.exercise_raw;
    const firstLine = text.split('\n')[0];
    return firstLine.length > 50 ? firstLine.substring(0, 50) + '...' : firstLine;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.code || !formData.period_start_date || !formData.period_end_date) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSaving(true);

    try {
      // Create lesson
      const { data: lesson, error: lessonError } = await supabase
        .from("lessons")
        .insert({
          name: formData.name,
          code: formData.code,
          period_start_date: formData.period_start_date,
          period_end_date: formData.period_end_date
        })
        .select()
        .single();

      if (lessonError) throw lessonError;

      // Create activities if any
      if (activities.length > 0 && lesson) {
        const activitiesPayload = activities.map((a, index) => ({
          lesson_id: lesson.id,
          duration: a.duration || null,
          domain: a.domain || null,
          objective: a.objective || null,
          activity: a.activity || null,
          sort_order: index
        }));

        const { error: activitiesError } = await supabase
          .from("lesson_activities")
          .insert(activitiesPayload);

        if (activitiesError) throw activitiesError;
      }

      toast.success("Lesson created successfully");
      navigate(`/lessons/${lesson.id}`);
    } catch (error: any) {
      toast.error(error.message || "Failed to create lesson");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/lessons")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold">Create Lesson</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Lesson Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Lesson Name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g., Multisport Program"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">Lesson Code *</Label>
                  <Input
                    id="code"
                    placeholder="e.g., MS"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="period_start_date">Period Start Date *</Label>
                  <Input
                    id="period_start_date"
                    type="date"
                    value={formData.period_start_date}
                    onChange={(e) => setFormData({ ...formData, period_start_date: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="period_end_date">Period End Date *</Label>
                  <Input
                    id="period_end_date"
                    type="date"
                    value={formData.period_end_date}
                    onChange={(e) => setFormData({ ...formData, period_end_date: e.target.value })}
                    required
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lesson Activities */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Lesson Activities</CardTitle>
              <Button type="button" variant="outline" onClick={addActivity}>
                <Plus className="h-4 w-4 mr-2" />
                Add Activity
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Activities Table */}
              {activities.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[100px]">Duration</TableHead>
                        <TableHead className="w-[150px]">Domain</TableHead>
                        <TableHead>Objective</TableHead>
                        <TableHead>Activity</TableHead>
                        <TableHead className="w-[60px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activities.map((activity) => (
                        <TableRow key={activity.id}>
                          <TableCell>
                            <Input
                              placeholder="e.g., 15 min"
                              value={activity.duration}
                              onChange={(e) => updateActivity(activity.id, "duration", e.target.value)}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Select
                              value={activity.domain}
                              onValueChange={(value) => updateActivity(activity.id, "domain", value)}
                            >
                              <SelectTrigger className="h-8">
                                <SelectValue placeholder="Select domain" />
                              </SelectTrigger>
                              <SelectContent>
                                {domains.map((domain) => (
                                  <SelectItem key={domain.id} value={domain.name}>
                                    {domain.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <SearchableSelect
                              items={objectives}
                              value={activity.objective}
                              onSelect={(value) => updateActivity(activity.id, "objective", value)}
                              getItemLabel={getObjectiveTitle}
                              getItemValue={(obj) => obj.title || getObjectiveTitle(obj)}
                              placeholder="Select objective"
                            />
                          </TableCell>
                          <TableCell>
                            <SearchableSelect
                              items={libraryActivities}
                              value={activity.activity}
                              onSelect={(value) => updateActivity(activity.id, "activity", value)}
                              getItemLabel={getActivityTitle}
                              getItemValue={getActivityTitle}
                              placeholder="Select activity"
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeActivity(activity.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {activities.length === 0 && (
                <p className="text-center text-muted-foreground py-8">
                  No activities added yet. Click "Add Activity" to add activities from the library.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Save Button */}
          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={() => navigate("/lessons")}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Lesson"}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
