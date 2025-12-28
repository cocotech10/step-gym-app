import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Sparkles, FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { generateProgressReportPDF } from "@/lib/generateProgressReportPDF";

interface ProgressPeriod {
  id: string;
  student_id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
}

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  date_of_birth: string | null;
}

interface BodyMeasurement {
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  measurement_date: string;
}

interface ExistingReport {
  id: string;
  development_feedback_raw: string | null;
  development_feedback_enhanced: string | null;
  future_planning_raw: string | null;
  future_planning_enhanced: string | null;
}

export default function CreateProgressReport() {
  const { studentId } = useParams<{ studentId: string }>();
  const [searchParams] = useSearchParams();
  const periodId = searchParams.get("periodId");
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<Student | null>(null);
  const [period, setPeriod] = useState<ProgressPeriod | null>(null);
  const [existingReport, setExistingReport] = useState<ExistingReport | null>(null);
  
  const [developmentFeedback, setDevelopmentFeedback] = useState("");
  const [futurePlanning, setFuturePlanning] = useState("");
  const [enhancedDevelopment, setEnhancedDevelopment] = useState("");
  const [enhancedFuturePlanning, setEnhancedFuturePlanning] = useState("");
  
  const [enhancingDevelopment, setEnhancingDevelopment] = useState(false);
  const [enhancingFuture, setEnhancingFuture] = useState(false);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!studentId || !periodId) return;
    
    const fetchData = async () => {
      setLoading(true);
      
      // Fetch student
      const { data: studentData } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, date_of_birth")
        .eq("id", studentId)
        .single();
      
      if (studentData) setStudent(studentData);
      
      // Fetch period
      const { data: periodData } = await supabase
        .from("student_progress_periods")
        .select("*")
        .eq("id", periodId)
        .single();
      
      if (periodData) setPeriod(periodData);
      
      // Fetch existing report
      const { data: reportData } = await supabase
        .from("student_progress_reports")
        .select("*")
        .eq("progress_period_id", periodId)
        .maybeSingle();
      
      if (reportData) {
        setExistingReport(reportData);
        setDevelopmentFeedback(reportData.development_feedback_raw || "");
        setFuturePlanning(reportData.future_planning_raw || "");
        setEnhancedDevelopment(reportData.development_feedback_enhanced || "");
        setEnhancedFuturePlanning(reportData.future_planning_enhanced || "");
      }
      
      setLoading(false);
    };
    
    fetchData();
  }, [studentId, periodId]);

  const enhanceNotes = async (type: "development_feedback" | "future_planning") => {
    const notes = type === "development_feedback" ? developmentFeedback : futurePlanning;
    
    if (!notes.trim()) {
      toast.error("Please enter some notes first");
      return;
    }

    const setEnhancing = type === "development_feedback" ? setEnhancingDevelopment : setEnhancingFuture;
    const setEnhanced = type === "development_feedback" ? setEnhancedDevelopment : setEnhancedFuturePlanning;

    setEnhancing(true);
    
    try {
      const periodDates = period 
        ? `${format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(period.period_end_date), "d MMMM yyyy", { locale: idLocale })}`
        : "";
        
      const { data, error } = await supabase.functions.invoke("enhance-notes", {
        body: {
          notes,
          type,
          studentName: student?.student_name || "",
          periodDates,
        },
      });
      
      if (error) throw error;
      
      setEnhanced(data.enhancedNotes);
      toast.success("Notes enhanced successfully!");
    } catch (error) {
      console.error("Error enhancing notes:", error);
      toast.error("Failed to enhance notes. Please try again.");
    } finally {
      setEnhancing(false);
    }
  };

  const saveReport = async () => {
    if (!studentId || !periodId) return;
    
    setSaving(true);
    
    try {
      const reportData = {
        progress_period_id: periodId,
        student_id: studentId,
        development_feedback_raw: developmentFeedback,
        development_feedback_enhanced: enhancedDevelopment,
        future_planning_raw: futurePlanning,
        future_planning_enhanced: enhancedFuturePlanning,
      };
      
      if (existingReport) {
        const { error } = await supabase
          .from("student_progress_reports")
          .update(reportData)
          .eq("id", existingReport.id);
        
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("student_progress_reports")
          .insert(reportData)
          .select()
          .single();
        
        if (error) throw error;
        setExistingReport(data);
      }
      
      toast.success("Report saved successfully!");
    } catch (error) {
      console.error("Error saving report:", error);
      toast.error("Failed to save report");
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!enhancedDevelopment || !enhancedFuturePlanning) {
      toast.error("Please enhance both Development Feedback and Future Planning notes before generating the report.");
      return;
    }
    
    setGeneratingPDF(true);
    
    try {
      // Save report first
      await saveReport();
      
      // Fetch all required data
      const [measurementRes, attendanceRes, bodyMgmtRes, locomotorRes, objectCtrlRes, socialRes] = await Promise.all([
        supabase
          .from("student_body_measurements")
          .select("*")
          .eq("student_id", studentId)
          .order("measurement_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("attendance_records")
          .select("status")
          .eq("student_id", studentId),
        supabase
          .from("student_progress_body_management")
          .select("*")
          .eq("progress_period_id", periodId)
          .maybeSingle(),
        supabase
          .from("student_progress_locomotor_skills")
          .select("*")
          .eq("progress_period_id", periodId)
          .maybeSingle(),
        supabase
          .from("student_progress_object_control")
          .select("*")
          .eq("progress_period_id", periodId)
          .maybeSingle(),
        supabase
          .from("student_progress_social_emotional")
          .select("*")
          .eq("progress_period_id", periodId)
          .maybeSingle(),
      ]);
      
      const measurement: BodyMeasurement | null = measurementRes.data;
      
      // Calculate attendance rate
      const attendanceRecords = attendanceRes.data || [];
      const totalAttendance = attendanceRecords.length;
      const presentCount = attendanceRecords.filter((r: { status: string }) => r.status === "present").length;
      const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

      await generateProgressReportPDF({
        student: student!,
        period: period!,
        measurement,
        attendanceRate,
        bodyManagement: bodyMgmtRes.data,
        locomotorSkills: locomotorRes.data,
        objectControl: objectCtrlRes.data,
        socialEmotional: socialRes.data,
        developmentFeedback: enhancedDevelopment,
        futurePlanning: enhancedFuturePlanning,
      });
      
      toast.success("PDF report generated and downloaded!");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF report");
    } finally {
      setGeneratingPDF(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!student || !period) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Data not found</div>
      </DashboardLayout>
    );
  }

  const periodDates = `${format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(period.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/students/${studentId}?tab=progress`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Create Progress Report</h1>
            <p className="text-muted-foreground">
              {student.student_name} • {periodDates}
            </p>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Development Area Feedback */}
          <Card>
            <CardHeader>
              <CardTitle>Development Area Feedback</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Your Notes</Label>
                <Textarea
                  placeholder="Enter your observations about the student's development areas..."
                  value={developmentFeedback}
                  onChange={(e) => setDevelopmentFeedback(e.target.value)}
                  rows={4}
                />
              </div>
              <Button
                onClick={() => enhanceNotes("development_feedback")}
                disabled={enhancingDevelopment || !developmentFeedback.trim()}
              >
                {enhancingDevelopment ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Enhance with AI
              </Button>
              {enhancedDevelopment && (
                <div className="space-y-2">
                  <Label>Enhanced Feedback</Label>
                  <div className="p-4 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                    {enhancedDevelopment}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Future Planning */}
          <Card>
            <CardHeader>
              <CardTitle>Future Planning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Your Notes</Label>
                <Textarea
                  placeholder="Enter your plans for developing the student's skills..."
                  value={futurePlanning}
                  onChange={(e) => setFuturePlanning(e.target.value)}
                  rows={4}
                />
              </div>
              <Button
                onClick={() => enhanceNotes("future_planning")}
                disabled={enhancingFuture || !futurePlanning.trim()}
              >
                {enhancingFuture ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Enhance with AI
              </Button>
              {enhancedFuturePlanning && (
                <div className="space-y-2">
                  <Label>Enhanced Planning</Label>
                  <div className="p-4 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                    {enhancedFuturePlanning}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-4">
            <Button variant="outline" onClick={saveReport} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Save Draft
            </Button>
            <Button
              onClick={handleGeneratePDF}
              disabled={generatingPDF || !enhancedDevelopment || !enhancedFuturePlanning}
            >
              {generatingPDF ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4 mr-2" />
              )}
              Generate PDF Report
            </Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
