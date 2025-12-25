import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Upload, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import * as XLSX from "xlsx";

interface ActivityRow {
  id: string;
  duration: string;
  domain: string;
  objective: string;
  activity: string;
}

export default function CreateLesson() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    period_start_date: "",
    period_end_date: ""
  });
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [activityMode, setActivityMode] = useState<"manual" | "excel">("manual");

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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, string>>(worksheet);

      const parsedActivities: ActivityRow[] = jsonData.map((row, index) => ({
        id: crypto.randomUUID(),
        duration: row.duration || row.Duration || row.DURATION || "",
        domain: row.domain || row.Domain || row.DOMAIN || "",
        objective: row.objective || row.Objective || row.OBJECTIVE || "",
        activity: row.activity || row.Activity || row.ACTIVITY || ""
      }));

      setActivities(parsedActivities);
      toast.success(`Imported ${parsedActivities.length} activities from Excel`);
    } catch (error) {
      toast.error("Failed to parse Excel file");
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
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
            <CardHeader>
              <CardTitle>Lesson Activities</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs value={activityMode} onValueChange={(v) => setActivityMode(v as "manual" | "excel")}>
                <TabsList>
                  <TabsTrigger value="manual">Create Manually</TabsTrigger>
                  <TabsTrigger value="excel">Import from Excel</TabsTrigger>
                </TabsList>

                <TabsContent value="excel" className="space-y-4">
                  <div className="border-2 border-dashed rounded-lg p-8 text-center">
                    <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground mb-4">
                      Upload an Excel file with columns: Duration, Domain, Objective, Activity
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="h-4 w-4 mr-2" />
                      Choose File
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="manual" className="space-y-4">
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" onClick={addActivity}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Activity
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>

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
                            <Input
                              placeholder="e.g., Physical"
                              value={activity.domain}
                              onChange={(e) => updateActivity(activity.id, "domain", e.target.value)}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              placeholder="Learning objective..."
                              value={activity.objective}
                              onChange={(e) => updateActivity(activity.id, "objective", e.target.value)}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              placeholder="Activity description..."
                              value={activity.activity}
                              onChange={(e) => updateActivity(activity.id, "activity", e.target.value)}
                              className="h-8"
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
                  No activities added yet. Add activities manually or import from Excel.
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