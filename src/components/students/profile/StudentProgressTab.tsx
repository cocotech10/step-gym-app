import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, Eye, FileText, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ViewEditProgressDialog } from "./ViewEditProgressDialog";
import { generateProgressReportPDF } from "@/lib/generateProgressReportPDF";

interface ProgressPeriod {
  id: string;
  student_id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  created_at: string;
  evaluation_name?: string | null;
}

interface ProgressReport {
  id: string;
  progress_period_id: string;
  development_feedback_enhanced: string | null;
  future_planning_enhanced: string | null;
}

interface StudentProgressTabProps {
  studentId: string;
  studentName: string;
}

export function StudentProgressTab({ studentId, studentName }: StudentProgressTabProps) {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<ProgressPeriod[]>([]);
  const [reports, setReports] = useState<Record<string, ProgressReport>>({});
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<ProgressPeriod | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const fetchPeriods = async () => {
    // Fetch periods with evaluation names
    const { data: periodsData, error } = await supabase
      .from("student_progress_periods")
      .select("*")
      .eq("student_id", studentId)
      .order("period_end_date", { ascending: false });

    if (error) {
      toast.error("Failed to load records");
      setLoading(false);
      return;
    }

    // Fetch evaluation names for each period
    const periodsWithNames: ProgressPeriod[] = [];
    for (const period of periodsData || []) {
      const { data: evalData } = await supabase
        .from("progress_evaluation_students")
        .select("progress_evaluations(name)")
        .eq("progress_period_id", period.id)
        .maybeSingle();
      
      periodsWithNames.push({
        ...period,
        evaluation_name: (evalData?.progress_evaluations as { name: string } | null)?.name || null,
      });
    }

    setPeriods(periodsWithNames);
    setLoading(false);
  };

  const fetchReports = async () => {
    const { data } = await supabase
      .from("student_progress_reports")
      .select("id, progress_period_id, development_feedback_enhanced, future_planning_enhanced")
      .eq("student_id", studentId);

    if (data) {
      const reportsMap: Record<string, ProgressReport> = {};
      data.forEach((r) => {
        reportsMap[r.progress_period_id] = r;
      });
      setReports(reportsMap);
    }
  };

  useEffect(() => {
    fetchPeriods();
    fetchReports();
  }, [studentId]);

  const handleDelete = async (periodId: string) => {
    if (!confirm("Are you sure you want to delete this record?")) return;

    const { error } = await supabase
      .from("student_progress_periods")
      .delete()
      .eq("id", periodId);

    if (error) {
      toast.error("Failed to delete record");
    } else {
      toast.success("Record deleted");
      fetchPeriods();
      fetchReports();
    }
  };

  const handleViewEdit = (period: ProgressPeriod) => {
    setSelectedPeriod(period);
    setDialogOpen(true);
  };

  const handleDownloadReport = async (period: ProgressPeriod) => {
    const report = reports[period.id];
    if (!report?.development_feedback_enhanced || !report?.future_planning_enhanced) {
      toast.error("Please create and generate the report first");
      return;
    }

    setDownloadingId(period.id);

    try {
      // Fetch student data
      const { data: student } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, date_of_birth")
        .eq("id", studentId)
        .single();

      if (!student) throw new Error("Student not found");

      // Fetch all required data
      const [measurementRes, allMeasurementsRes, attendanceRes, bodyMgmtRes, locomotorRes, objectCtrlRes, socialRes] = await Promise.all([
        supabase
          .from("student_body_measurements")
          .select("*")
          .eq("student_id", studentId)
          .order("measurement_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("student_body_measurements")
          .select("*")
          .eq("student_id", studentId)
          .order("measurement_date", { ascending: true }),
        supabase
          .from("attendance_records")
          .select("status")
          .eq("student_id", studentId),
        supabase
          .from("student_progress_body_management")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_locomotor_skills")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_object_control")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_social_emotional")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
      ]);

      const attendanceRecords = attendanceRes.data || [];
      const totalAttendance = attendanceRecords.length;
      const presentCount = attendanceRecords.filter((r: { status: string }) => r.status === "present").length;
      const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

      await generateProgressReportPDF({
        student,
        period,
        measurement: measurementRes.data,
        allMeasurements: allMeasurementsRes.data || [],
        attendanceRate,
        bodyManagement: bodyMgmtRes.data,
        locomotorSkills: locomotorRes.data,
        objectControl: objectCtrlRes.data,
        socialEmotional: socialRes.data,
        developmentFeedback: report.development_feedback_enhanced,
        futurePlanning: report.future_planning_enhanced,
      });

      toast.success("PDF downloaded!");
    } catch (error) {
      console.error("Error downloading report:", error);
      toast.error("Failed to download report");
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading records...</div>;
  }

  return (
    <div className="space-y-6">

      <Card>
        <CardHeader>
          <CardTitle>Records</CardTitle>
        </CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No records yet. Add your first evaluation.
            </p>
          ) : (
            <div className="space-y-3">
              {periods.map((period) => {
                const hasReport = reports[period.id]?.development_feedback_enhanced && reports[period.id]?.future_planning_enhanced;
                
                return (
                  <div
                    key={period.id}
                    className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      {period.evaluation_name && (
                        <p className="text-sm font-semibold text-primary">
                          {period.evaluation_name}
                        </p>
                      )}
                      <p className="font-medium text-muted-foreground">
                        {format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })} -{" "}
                        {format(new Date(period.period_end_date), "d MMMM yyyy", { locale: idLocale })}
                      </p>
                      {hasReport && (
                        <span className="inline-flex items-center text-xs text-green-600 mt-1">
                          <FileText className="h-3 w-3 mr-1" />
                          Report ready
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewEdit(period)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/students/${studentId}/create-report?periodId=${period.id}`)}
                      >
                        <FileText className="h-4 w-4 mr-1" />
                        Create Report
                      </Button>
                      {hasReport && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadReport(period)}
                          disabled={downloadingId === period.id}
                        >
                          {downloadingId === period.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(period.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ViewEditProgressDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        period={selectedPeriod}
      />
    </div>
  );
}
