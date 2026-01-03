import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Sparkles, FileDown, Loader2, Eye } from "lucide-react";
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
import { ReportPreview } from "@/components/progress/ReportPreview";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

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

interface BodyManagement {
  balance_static_rating: number;
  balance_dynamic_rating: number;
  rolling_rating: number;
  hanging_rating: number;
  posture_rating: number;
  notes: string | null;
}

interface LocomotorSkills {
  running_rating: number;
  jumping_rating: number;
  hopping_rating: number;
  skipping_rating: number;
  notes: string | null;
}

interface ObjectControl {
  throwing_rating: number;
  catching_rating: number;
  kicking_rating: number;
  visual_motor_coordination_rating: number;
  notes: string | null;
}

interface SocialEmotional {
  self_awareness_rating: number;
  self_management_regulation_rating: number;
  social_awareness_rating: number;
  relationship_skills_rating: number;
  notes: string | null;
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
  
  // Preview data
  const [measurement, setMeasurement] = useState<BodyMeasurement | null>(null);
  const [allMeasurements, setAllMeasurements] = useState<BodyMeasurement[]>([]);
  const [attendanceRate, setAttendanceRate] = useState(0);
  const [bodyManagement, setBodyManagement] = useState<BodyManagement | null>(null);
  const [locomotorSkills, setLocomotorSkills] = useState<LocomotorSkills | null>(null);
  const [objectControl, setObjectControl] = useState<ObjectControl | null>(null);
  const [socialEmotional, setSocialEmotional] = useState<SocialEmotional | null>(null);
  
  const [developmentFeedback, setDevelopmentFeedback] = useState("");
  const [futurePlanning, setFuturePlanning] = useState("");
  
  const [enhancingDevelopment, setEnhancingDevelopment] = useState(false);
  const [enhancingFuture, setEnhancingFuture] = useState(false);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!studentId || !periodId) return;
    
    const fetchData = async () => {
      setLoading(true);
      
      // Fetch all data in parallel
      const [
        studentRes,
        periodRes,
        reportRes,
        measurementRes,
        allMeasurementsRes,
        attendanceRes,
        bodyMgmtRes,
        locomotorRes,
        objectCtrlRes,
        socialRes,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("id, student_name, preferred_name, photo_url, date_of_birth")
          .eq("id", studentId)
          .single(),
        supabase
          .from("student_progress_periods")
          .select("*")
          .eq("id", periodId)
          .single(),
        supabase
          .from("student_progress_reports")
          .select("*")
          .eq("progress_period_id", periodId)
          .maybeSingle(),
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
      
      if (studentRes.data) setStudent(studentRes.data);
      if (periodRes.data) setPeriod(periodRes.data);
      
      // Set preview data
      if (measurementRes.data) setMeasurement(measurementRes.data);
      setAllMeasurements(allMeasurementsRes.data || []);
      if (bodyMgmtRes.data) setBodyManagement(bodyMgmtRes.data);
      if (locomotorRes.data) setLocomotorSkills(locomotorRes.data);
      if (objectCtrlRes.data) setObjectControl(objectCtrlRes.data);
      if (socialRes.data) setSocialEmotional(socialRes.data);
      
      // Calculate attendance rate
      const attendanceRecords = attendanceRes.data || [];
      const totalAttendance = attendanceRecords.length;
      const presentCount = attendanceRecords.filter((r) => r.status === "present").length;
      setAttendanceRate(totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0);
      
      if (reportRes.data) {
        setExistingReport(reportRes.data);
        setDevelopmentFeedback(reportRes.data.development_feedback_enhanced || reportRes.data.development_feedback_raw || "");
        setFuturePlanning(reportRes.data.future_planning_enhanced || reportRes.data.future_planning_raw || "");
      }
      
      setLoading(false);
    };
    
    fetchData();
  }, [studentId, periodId]);

  const enhanceNotes = async (type: "development_feedback" | "future_planning") => {
    const notes = type === "development_feedback" ? developmentFeedback : futurePlanning;
    const setNotes = type === "development_feedback" ? setDevelopmentFeedback : setFuturePlanning;
    
    if (!notes.trim()) {
      toast.error("Please enter some notes first");
      return;
    }

    const setEnhancing = type === "development_feedback" ? setEnhancingDevelopment : setEnhancingFuture;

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
      
      setNotes(data.enhancedNotes);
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
        development_feedback_enhanced: developmentFeedback,
        future_planning_raw: futurePlanning,
        future_planning_enhanced: futurePlanning,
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
    if (!developmentFeedback.trim() || !futurePlanning.trim()) {
      toast.error("Please fill in both Development Feedback and Future Planning notes before generating the report.");
      return;
    }
    
    setGeneratingPDF(true);
    
    try {
      await saveReport();

      await generateProgressReportPDF({
        student: student!,
        period: period!,
        measurement,
        allMeasurements,
        attendanceRate,
        bodyManagement,
        locomotorSkills,
        objectControl,
        socialEmotional,
        developmentFeedback,
        futurePlanning,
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
                <Label>Notes</Label>
                <Textarea
                  placeholder="Enter your observations about the student's development areas..."
                  value={developmentFeedback}
                  onChange={(e) => setDevelopmentFeedback(e.target.value)}
                  rows={6}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => enhanceNotes("development_feedback")}
                disabled={enhancingDevelopment || !developmentFeedback.trim()}
              >
                {enhancingDevelopment ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Enhance with AI (Optional)
              </Button>
            </CardContent>
          </Card>

          {/* Future Planning */}
          <Card>
            <CardHeader>
              <CardTitle>Future Planning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Enter your plans for developing the student's skills..."
                  value={futurePlanning}
                  onChange={(e) => setFuturePlanning(e.target.value)}
                  rows={6}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => enhanceNotes("future_planning")}
                disabled={enhancingFuture || !futurePlanning.trim()}
              >
                {enhancingFuture ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Enhance with AI (Optional)
              </Button>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-4 flex-wrap">
            <Button variant="outline" onClick={saveReport} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Save Draft
            </Button>
            
            <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Eye className="h-4 w-4 mr-2" />
                  Preview Report
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Report Preview</DialogTitle>
                </DialogHeader>
                <ReportPreview
                  student={student}
                  period={period}
                  measurement={measurement}
                  allMeasurements={allMeasurements}
                  attendanceRate={attendanceRate}
                  bodyManagement={bodyManagement}
                  locomotorSkills={locomotorSkills}
                  objectControl={objectControl}
                  socialEmotional={socialEmotional}
                  developmentFeedback={developmentFeedback}
                  futurePlanning={futurePlanning}
                />
              </DialogContent>
            </Dialog>
            
            <Button
              onClick={handleGeneratePDF}
              disabled={generatingPDF || !developmentFeedback.trim() || !futurePlanning.trim()}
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
