import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2, Upload, FileSpreadsheet, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import * as XLSX from "xlsx";

interface Lesson {
  id: string;
  name: string;
  code: string;
  period_start_date: string;
  period_end_date: string;
  created_at: string;
}

interface LessonActivity {
  id: string;
  lesson_id: string;
  duration: string | null;
  domain: string | null;
  objective: string | null;
  activity: string | null;
  sort_order: number;
}

export default function LessonDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [activities, setActivities] = useState<LessonActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    period_start_date: "",
    period_end_date: ""
  });
  const [editedActivities, setEditedActivities] = useState<LessonActivity[]>([]);

  const fetchData = async () => {
    if (!id) return;

    const [lessonRes, activitiesRes] = await Promise.all([
      supabase.from("lessons").select("*").eq("id", id).maybeSingle(),
      supabase.from("lesson_activities").select("*").eq("lesson_id", id).order("sort_order")
    ]);

    if (lessonRes.data) {
      setLesson(lessonRes.data as Lesson);
      setFormData({
        name: lessonRes.data.name,
        code: lessonRes.data.code,
        period_start_date: lessonRes.data.period_start_date,
        period_end_date: lessonRes.data.period_end_date
      });
    }
    if (activitiesRes.data) {
      setActivities(activitiesRes.data as LessonActivity[]);
      setEditedActivities(activitiesRes.data as LessonActivity[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const startEditing = () => {
    setEditing(true);
    setEditedActivities([...activities]);
  };

  const cancelEditing = () => {
    setEditing(false);
    setFormData({
      name: lesson?.name || "",
      code: lesson?.code || "",
      period_start_date: lesson?.period_start_date || "",
      period_end_date: lesson?.period_end_date || ""
    });
    setEditedActivities([...activities]);
  };

  const addActivity = () => {
    setEditedActivities([
      ...editedActivities,
      {
        id: crypto.randomUUID(),
        lesson_id: id!,
        duration: "",
        domain: "",
        objective: "",
        activity: "",
        sort_order: editedActivities.length
      }
    ]);
  };

  const updateActivity = (actId: string, field: keyof LessonActivity, value: string) => {
    setEditedActivities(editedActivities.map(a =>
      a.id === actId ? { ...a, [field]: value } : a
    ));
  };

  const removeActivity = (actId: string) => {
    setEditedActivities(editedActivities.filter(a => a.id !== actId));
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

      const parsedActivities: LessonActivity[] = jsonData.map((row, index) => ({
        id: crypto.randomUUID(),
        lesson_id: id!,
        duration: row.duration || row.Duration || row.DURATION || null,
        domain: row.domain || row.Domain || row.DOMAIN || null,
        objective: row.objective || row.Objective || row.OBJECTIVE || null,
        activity: row.activity || row.Activity || row.ACTIVITY || null,
        sort_order: index
      }));

      setEditedActivities(parsedActivities);
      toast.success(`Imported ${parsedActivities.length} activities from Excel`);
    } catch (error) {
      toast.error("Failed to parse Excel file");
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);

    try {
      // Update lesson details
      const { error: lessonError } = await supabase
        .from("lessons")
        .update({
          name: formData.name,
          code: formData.code,
          period_start_date: formData.period_start_date,
          period_end_date: formData.period_end_date
        })
        .eq("id", id);

      if (lessonError) throw lessonError;

      // Delete old activities and insert new ones
      await supabase.from("lesson_activities").delete().eq("lesson_id", id);

      if (editedActivities.length > 0) {
        const activitiesPayload = editedActivities.map((a, index) => ({
          lesson_id: id,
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

      toast.success("Lesson updated successfully");
      setEditing(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to update lesson");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;

    const { error } = await supabase.from("lessons").delete().eq("id", id);
    
    if (error) {
      toast.error("Failed to delete lesson");
    } else {
      toast.success("Lesson deleted");
      navigate("/lessons");
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!lesson) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Lesson not found</div>
      </DashboardLayout>
    );
  }

  const displayActivities = editing ? editedActivities : activities;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/lessons")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{lesson.name}</h1>
                <Badge variant="secondary">{lesson.code}</Badge>
              </div>
              <p className="text-muted-foreground">
                {format(new Date(lesson.period_start_date), "dd MMM yyyy")} - {format(new Date(lesson.period_end_date), "dd MMM yyyy")}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {editing ? (
              <>
                <Button variant="outline" onClick={cancelEditing} disabled={saving}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={startEditing}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Lesson Details */}
        {editing && (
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
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">Lesson Code *</Label>
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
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
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="period_end_date">Period End Date *</Label>
                  <Input
                    id="period_end_date"
                    type="date"
                    value={formData.period_end_date}
                    onChange={(e) => setFormData({ ...formData, period_end_date: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Activities Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Lesson Activities</CardTitle>
              {editing && (
                <div className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-4 w-4 mr-2" />
                    Import Excel
                  </Button>
                  <Button variant="outline" size="sm" onClick={addActivity}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Row
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {displayActivities.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No activities defined for this lesson.
              </p>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Duration</TableHead>
                      <TableHead className="w-[150px]">Domain</TableHead>
                      <TableHead>Objective</TableHead>
                      <TableHead>Activity</TableHead>
                      {editing && <TableHead className="w-[60px]"></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayActivities.map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell>
                          {editing ? (
                            <Input
                              value={activity.duration || ""}
                              onChange={(e) => updateActivity(activity.id, "duration", e.target.value)}
                              className="h-8"
                            />
                          ) : (
                            activity.duration || "-"
                          )}
                        </TableCell>
                        <TableCell>
                          {editing ? (
                            <Input
                              value={activity.domain || ""}
                              onChange={(e) => updateActivity(activity.id, "domain", e.target.value)}
                              className="h-8"
                            />
                          ) : (
                            activity.domain || "-"
                          )}
                        </TableCell>
                        <TableCell>
                          {editing ? (
                            <Input
                              value={activity.objective || ""}
                              onChange={(e) => updateActivity(activity.id, "objective", e.target.value)}
                              className="h-8"
                            />
                          ) : (
                            activity.objective || "-"
                          )}
                        </TableCell>
                        <TableCell>
                          {editing ? (
                            <Input
                              value={activity.activity || ""}
                              onChange={(e) => updateActivity(activity.id, "activity", e.target.value)}
                              className="h-8"
                            />
                          ) : (
                            activity.activity || "-"
                          )}
                        </TableCell>
                        {editing && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeActivity(activity.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Lesson</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{lesson.name}"? This action cannot be undone
                and will also delete all associated activities.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}