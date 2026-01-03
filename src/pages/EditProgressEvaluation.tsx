import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, Search, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  room_id: string | null;
  room?: {
    name: string;
  } | null;
}

interface ProgressEvaluation {
  id: string;
  name: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
}

interface EvaluationStudent {
  id: string;
  student_id: string;
  progress_period_id: string | null;
}

export default function EditProgressEvaluation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [periodStartDate, setPeriodStartDate] = useState("");
  const [periodEndDate, setPeriodEndDate] = useState("");
  const [description, setDescription] = useState("");
  
  // Student selection
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [originalStudentIds, setOriginalStudentIds] = useState<Set<string>>(new Set());
  const [evaluationStudents, setEvaluationStudents] = useState<EvaluationStudent[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [loadingStudents, setLoadingStudents] = useState(true);

  useEffect(() => {
    const fetchEvaluation = async () => {
      if (!id) return;

      setLoading(true);
      
      // Fetch evaluation details
      const { data: evalData, error: evalError } = await supabase
        .from("progress_evaluations")
        .select("*")
        .eq("id", id)
        .single();

      if (evalError || !evalData) {
        toast.error("Failed to load evaluation");
        navigate("/progress");
        return;
      }

      setName(evalData.name);
      setPeriodStartDate(evalData.period_start_date);
      setPeriodEndDate(evalData.period_end_date);
      setDescription(evalData.description || "");

      // Fetch assigned students
      const { data: assignedStudents } = await supabase
        .from("progress_evaluation_students")
        .select("id, student_id, progress_period_id")
        .eq("progress_evaluation_id", id);

      if (assignedStudents) {
        setEvaluationStudents(assignedStudents);
        const studentIds = new Set(assignedStudents.map(s => s.student_id));
        setSelectedStudentIds(studentIds);
        setOriginalStudentIds(new Set(studentIds));
      }

      setLoading(false);
    };

    fetchEvaluation();
  }, [id, navigate]);

  useEffect(() => {
    const fetchStudents = async () => {
      setLoadingStudents(true);
      const { data, error } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, room_id, room:rooms(name)")
        .eq("status", "active")
        .order("student_name");

      if (error) {
        toast.error("Failed to load students");
        console.error(error);
      } else {
        setStudents(data || []);
      }
      setLoadingStudents(false);
    };

    fetchStudents();
  }, []);

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return newSet;
    });
  };

  const selectAllStudents = () => {
    setSelectedStudentIds(new Set(filteredStudents.map(s => s.id)));
  };

  const deselectAllStudents = () => {
    setSelectedStudentIds(new Set());
  };

  const filteredStudents = students.filter((student) => {
    const searchLower = studentSearch.toLowerCase();
    return (
      student.student_name.toLowerCase().includes(searchLower) ||
      student.preferred_name?.toLowerCase().includes(searchLower) ||
      student.room?.name?.toLowerCase().includes(searchLower)
    );
  });

  const handleSave = async () => {
    if (!id) return;

    // Validation
    if (!name.trim()) {
      toast.error("Please enter an evaluation name");
      return;
    }

    if (!periodStartDate || !periodEndDate) {
      toast.error("Please fill in the evaluation period dates");
      return;
    }

    if (new Date(periodEndDate) < new Date(periodStartDate)) {
      toast.error("End date must be after start date");
      return;
    }

    if (selectedStudentIds.size === 0) {
      toast.error("Please select at least one student");
      return;
    }

    setSaving(true);
    try {
      // 1. Update the progress evaluation
      const { error: updateError } = await supabase
        .from("progress_evaluations")
        .update({
          name: name.trim(),
          period_start_date: periodStartDate,
          period_end_date: periodEndDate,
          description: description.trim() || null,
        })
        .eq("id", id);

      if (updateError) throw updateError;

      // 2. Handle student changes
      const addedStudentIds = [...selectedStudentIds].filter(sid => !originalStudentIds.has(sid));
      const removedStudentIds = [...originalStudentIds].filter(sid => !selectedStudentIds.has(sid));

      // Remove students that were deselected
      for (const studentId of removedStudentIds) {
        const evalStudent = evaluationStudents.find(es => es.student_id === studentId);
        if (evalStudent) {
          // Delete the link
          await supabase
            .from("progress_evaluation_students")
            .delete()
            .eq("id", evalStudent.id);

          // Delete the associated progress period if it exists
          if (evalStudent.progress_period_id) {
            await supabase
              .from("student_progress_periods")
              .delete()
              .eq("id", evalStudent.progress_period_id);
          }
        }
      }

      // Add newly selected students
      for (const studentId of addedStudentIds) {
        // Create progress period for the student (with empty ratings - they can be edited individually)
        const { data: periodData, error: periodError } = await supabase
          .from("student_progress_periods")
          .insert({
            student_id: studentId,
            period_start_date: periodStartDate,
            period_end_date: periodEndDate,
            description: description.trim() || null,
          })
          .select()
          .single();

        if (periodError) throw periodError;

        // Link evaluation to student
        const { error: linkError } = await supabase
          .from("progress_evaluation_students")
          .insert({
            progress_evaluation_id: id,
            student_id: studentId,
            progress_period_id: periodData.id,
          });

        if (linkError) throw linkError;
      }

      // Update existing students' progress periods with new dates if changed
      for (const evalStudent of evaluationStudents) {
        if (selectedStudentIds.has(evalStudent.student_id) && evalStudent.progress_period_id) {
          await supabase
            .from("student_progress_periods")
            .update({
              period_start_date: periodStartDate,
              period_end_date: periodEndDate,
            })
            .eq("id", evalStudent.progress_period_id);
        }
      }

      toast.success("Evaluation updated successfully");
      navigate("/progress");
    } catch (error: any) {
      console.error("Error saving evaluation:", error);
      toast.error(error.message || "Failed to save evaluation");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading evaluation...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/progress")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">Edit Progress Evaluation</h1>
            <p className="text-sm text-muted-foreground">Update evaluation details and assigned students</p>
          </div>
        </div>

        {/* Evaluation Info Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Evaluation Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm">Evaluation Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Term 1 Evaluation 2025"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="periodStartDate" className="text-sm">Start Date *</Label>
                <Input
                  id="periodStartDate"
                  type="date"
                  value={periodStartDate}
                  onChange={(e) => setPeriodStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodEndDate" className="text-sm">End Date *</Label>
                <Input
                  id="periodEndDate"
                  type="date"
                  value={periodEndDate}
                  onChange={(e) => setPeriodEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Add a description for this evaluation..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Student Selection Section */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base md:text-lg">Assigned Students *</CardTitle>
              <Badge variant="outline">
                {selectedStudentIds.size} selected
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search students by name or room..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="pl-9"
                />
                {studentSearch && (
                  <button
                    onClick={() => setStudentSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  </button>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={selectAllStudents}
                disabled={filteredStudents.length === 0}
              >
                Select All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={deselectAllStudents}
                disabled={selectedStudentIds.size === 0}
              >
                Clear
              </Button>
            </div>

            {loadingStudents ? (
              <div className="text-center py-4 text-muted-foreground">Loading students...</div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">No students found</div>
            ) : (
              <ScrollArea className="h-[300px] border rounded-lg">
                <div className="p-2 space-y-1">
                  {filteredStudents.map((student) => {
                    const isSelected = selectedStudentIds.has(student.id);
                    const isOriginal = originalStudentIds.has(student.id);
                    return (
                      <div
                        key={student.id}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors",
                          isSelected ? "bg-primary/10 border border-primary/20" : "hover:bg-muted/50"
                        )}
                        onClick={() => toggleStudent(student.id)}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleStudent(student.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        {student.photo_url ? (
                          <img
                            src={student.photo_url}
                            alt={student.student_name}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-medium">
                            {student.student_name.charAt(0)}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">
                            {student.preferred_name || student.student_name}
                          </p>
                          {student.room?.name && (
                            <p className="text-xs text-muted-foreground">{student.room.name}</p>
                          )}
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 text-primary" />
                        )}
                        {isOriginal && isSelected && (
                          <Badge variant="secondary" className="text-xs">Already assigned</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}

            <p className="text-xs text-muted-foreground">
              Note: Removing a student will delete their associated progress period and ratings for this evaluation.
            </p>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end gap-3 pb-4">
          <Button variant="outline" onClick={() => navigate("/progress")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
