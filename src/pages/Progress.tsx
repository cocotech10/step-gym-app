import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, Eye, Users, Calendar, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ViewEditProgressDialog } from "@/components/students/profile/ViewEditProgressDialog";

interface ProgressPeriodWithStudents {
  id: string;
  student_id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  created_at: string;
  students: {
    id: string;
    student_name: string;
    preferred_name: string | null;
  } | null;
}

interface GroupedProgress {
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  students: Array<{
    id: string;
    student_id: string;
    student_name: string;
    preferred_name: string | null;
    period_id: string;
  }>;
}

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
}

export default function Progress() {
  const navigate = useNavigate();
  const [progressRecords, setProgressRecords] = useState<GroupedProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectStudentDialogOpen, setSelectStudentDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<GroupedProgress | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<ProgressPeriod | null>(null);

  const fetchProgressRecords = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("student_progress_periods")
      .select(`
        id,
        student_id,
        period_start_date,
        period_end_date,
        description,
        created_at,
        students (
          id,
          student_name,
          preferred_name
        )
      `)
      .order("period_end_date", { ascending: false });

    if (error) {
      toast.error("Failed to load progress records");
      setLoading(false);
      return;
    }

    // Group by date range
    const grouped = new Map<string, GroupedProgress>();
    
    (data || []).forEach((record: ProgressPeriodWithStudents) => {
      const key = `${record.period_start_date}_${record.period_end_date}`;
      
      if (!grouped.has(key)) {
        grouped.set(key, {
          period_start_date: record.period_start_date,
          period_end_date: record.period_end_date,
          description: record.description,
          students: [],
        });
      }
      
      if (record.students) {
        grouped.get(key)!.students.push({
          id: record.students.id,
          student_id: record.student_id,
          student_name: record.students.student_name,
          preferred_name: record.students.preferred_name,
          period_id: record.id,
        });
      }
    });

    setProgressRecords(Array.from(grouped.values()));
    setLoading(false);
  };

  useEffect(() => {
    fetchProgressRecords();
  }, []);

  const handleDeleteGroup = async (group: GroupedProgress) => {
    const studentCount = group.students.length;
    if (!confirm(`Are you sure you want to delete this progress record for ${studentCount} student(s)?`)) return;

    // Delete all period records for this date range
    const periodIds = group.students.map(s => s.period_id);
    
    const { error } = await supabase
      .from("student_progress_periods")
      .delete()
      .in("id", periodIds);

    if (error) {
      toast.error("Failed to delete progress records");
    } else {
      toast.success("Progress records deleted");
      fetchProgressRecords();
    }
  };

  const handleViewStudent = (studentId: string) => {
    navigate(`/students/${studentId}?tab=progress`);
  };

  const handleEditGroup = (group: GroupedProgress) => {
    if (group.students.length === 1) {
      // Only one student, directly open the edit dialog
      const student = group.students[0];
      setSelectedPeriod({
        id: student.period_id,
        period_start_date: group.period_start_date,
        period_end_date: group.period_end_date,
        description: group.description,
      });
      setEditDialogOpen(true);
    } else {
      // Multiple students, show selection dialog
      setSelectedGroup(group);
      setSelectStudentDialogOpen(true);
    }
  };

  const handleSelectStudentForEdit = (student: GroupedProgress["students"][0]) => {
    if (!selectedGroup) return;
    
    setSelectedPeriod({
      id: student.period_id,
      period_start_date: selectedGroup.period_start_date,
      period_end_date: selectedGroup.period_end_date,
      description: selectedGroup.description,
    });
    setSelectStudentDialogOpen(false);
    setEditDialogOpen(true);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading progress records...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">Progress Evaluations</h1>
            <p className="text-muted-foreground">Manage progress evaluations for students</p>
          </div>
          <Button onClick={() => navigate("/progress/create")}>
            <Plus className="h-4 w-4 mr-2" />
            Add Record
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Progress Records</CardTitle>
          </CardHeader>
          <CardContent>
            {progressRecords.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No progress records yet. Create your first evaluation.
              </p>
            ) : (
              <div className="space-y-4">
                {progressRecords.map((group, index) => (
                  <div
                    key={`${group.period_start_date}_${group.period_end_date}_${index}`}
                    className="p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="flex-1 space-y-3">
                        {/* Date Range */}
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span className="font-medium text-foreground">
                            {format(new Date(group.period_start_date), "d MMMM yyyy", { locale: idLocale })} -{" "}
                            {format(new Date(group.period_end_date), "d MMMM yyyy", { locale: idLocale })}
                          </span>
                        </div>

                        {/* Description */}
                        {group.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {group.description.split("---")[0].trim()}
                          </p>
                        )}

                        {/* Students */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Users className="h-4 w-4" />
                            <span>{group.students.length} student(s)</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {group.students.map((student) => (
                              <Badge
                                key={student.period_id}
                                variant="secondary"
                                className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                                onClick={() => handleViewStudent(student.id)}
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                {student.preferred_name || student.student_name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditGroup(group)}
                        >
                          <Pencil className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteGroup(group)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Select Student Dialog (for multi-student groups) */}
      <Dialog open={selectStudentDialogOpen} onOpenChange={setSelectStudentDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select Student to Edit</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <p className="text-sm text-muted-foreground mb-4">
              This progress record includes multiple students. Select which student's evaluation you want to edit:
            </p>
            {selectedGroup?.students.map((student) => (
              <Button
                key={student.period_id}
                variant="outline"
                className="w-full justify-start"
                onClick={() => handleSelectStudentForEdit(student)}
              >
                <Pencil className="h-4 w-4 mr-2" />
                {student.preferred_name || student.student_name}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Progress Dialog */}
      <ViewEditProgressDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        period={selectedPeriod}
        onUpdate={() => {
          fetchProgressRecords();
        }}
      />
    </DashboardLayout>
  );
}
