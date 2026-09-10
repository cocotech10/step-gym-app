import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Sparkles, FileDown, Loader2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { generateProgressReportPDF, preloadResourcesForStudent } from "@/lib/generateProgressReportPDF";
import { ReportPreview } from "@/components/progress/ReportPreview";
import { useFMSData, getSubAspectLabelFromCategories } from "@/hooks/useFMSData";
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
  additional_notes: string | null;
  created_at: string;
  evaluation_name?: string | null;
  evaluator_name?: string | null;
}

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  room?: {
    id: string;
    name: string;
  } | null;
}

interface BodyMeasurement {
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  measurement_date: string;
}

interface ProgressSkillData {
  balance_static_rating?: number;
  balance_dynamic_rating?: number;
  rolling_rating?: number;
  hanging_rating?: number;
  posture_rating?: number;
  running_rating?: number;
  jumping_rating?: number;
  hopping_rating?: number;
  skipping_rating?: number;
  throwing_rating?: number;
  catching_rating?: number;
  kicking_rating?: number;
  visual_motor_coordination_rating?: number;
  self_awareness_rating?: number;
  self_management_regulation_rating?: number;
  social_awareness_rating?: number;
  relationship_skills_rating?: number;
  notes?: string | null;
}

interface PeriodSkillData {
  periodId: string;
  periodStartDate: string;
  periodEndDate: string;
  periodCreatedAt: string;
  evaluationName: string | null;
  evaluatorName?: string | null;
  bodyManagement: ProgressSkillData | null;
  locomotorSkills: ProgressSkillData | null;
  objectControl: ProgressSkillData | null;
  socialEmotional: ProgressSkillData | null;
  /** Generic category data keyed by FMS category_key. Includes any custom categories/sub-aspects. */
  categoryData: Record<string, ProgressSkillData | null>;
  /** Per sub-aspect rating notes (esp. auto-convert) for AI report context */
  subAspectDetails?: {
    categoryKey: string;
    subAspectKey: string;
    rating: number;
    notes: string | null;
    rawScore: number | null;
  }[];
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
  const periodIdsParam = searchParams.get("periodIds");
  const periodIds = periodIdsParam ? periodIdsParam.split(",") : [];
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<Student | null>(null);
  const [periods, setPeriods] = useState<ProgressPeriod[]>([]);
  const [allPeriodSkillData, setAllPeriodSkillData] = useState<PeriodSkillData[]>([]);
  const [existingReport, setExistingReport] = useState<ExistingReport | null>(null);
  
  // Preview data
  const [measurement, setMeasurement] = useState<BodyMeasurement | null>(null);
  const [allMeasurements, setAllMeasurements] = useState<BodyMeasurement[]>([]);
  const [attendanceRate, setAttendanceRate] = useState(0);
  
  const [developmentFeedback, setDevelopmentFeedback] = useState("");
  const [futurePlanning, setFuturePlanning] = useState("");
  
  const [enhancingDevelopment, setEnhancingDevelopment] = useState(false);
  const [enhancingFuture, setEnhancingFuture] = useState(false);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const { categories: fmsCategories, loading: loadingFMS } = useFMSData();

  // Build dynamic category definitions for report (label + sub-aspect items with display label and field key)
  const reportCategories = fmsCategories.map((cat) => ({
    key: cat.key,
    label: cat.label,
    items: cat.subAspects.map((sa) => ({
      label: sa.label,
      field: `${sa.key}_rating`,
    })),
  }));

  useEffect(() => {
    if (!studentId || periodIds.length < 2) return;
    
    const fetchData = async () => {
      setLoading(true);
      
      // Fetch student data with room info
      const { data: studentData } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, date_of_birth, gender, room:rooms(id, name)")
        .eq("id", studentId)
        .single();
      
      if (studentData) {
        const studentWithRoom = {
          ...studentData,
          room: studentData.room as { id: string; name: string } | null,
        };
        setStudent(studentWithRoom);
        
        // Start preloading PDF resources eagerly based on room category
        preloadResourcesForStudent(studentWithRoom.room?.name);
      }

      // Fetch all selected periods
      const { data: periodsData } = await supabase
        .from("student_progress_periods")
        .select("*")
        .in("id", periodIds)
        .order("created_at", { ascending: true });

      // Fetch evaluation names + evaluator for each period in parallel
      const periodsWithNamesPromises = (periodsData || []).map(async (period) => {
        const { data: evalData } = await supabase
          .from("progress_evaluation_students")
          .select("progress_evaluations(name, staff:staff_id(name))")
          .eq("progress_period_id", period.id)
          .maybeSingle();

        const evalRow = evalData?.progress_evaluations as { name: string; staff?: { name: string } | null } | null;
        return {
          ...period,
          evaluation_name: evalRow?.name || null,
          evaluator_name: evalRow?.staff?.name || null,
        };
      });
      
      const periodsWithNames = await Promise.all(periodsWithNamesPromises);
      setPeriods(periodsWithNames);

      // Fetch skill data for all periods
      const allSkillData: PeriodSkillData[] = [];
      for (const period of periodsWithNames) {
        // Try new generic ratings table first
        const [ratingsRes, notesRes] = await Promise.all([
          supabase
            .from("student_progress_ratings")
            .select("category_key, sub_aspect_key, rating, notes, raw_score")
            .eq("progress_period_id", period.id),
          supabase.from("student_progress_category_notes").select("category_key, notes").eq("progress_period_id", period.id),
        ]);

        const ratings = ratingsRes.data || [];
        const notes = notesRes.data || [];

        if (ratings.length > 0) {
          // Map generic ratings into ProgressSkillData format
          const buildCategory = (categoryKey: string): ProgressSkillData | null => {
            const categoryRatings = ratings.filter(r => r.category_key === categoryKey);
            if (categoryRatings.length === 0) return null;
            const result: ProgressSkillData = {};
            for (const r of categoryRatings) {
              (result as any)[`${r.sub_aspect_key}_rating`] = r.rating;
            }
            const categoryNote = notes.find(n => n.category_key === categoryKey);
            if (categoryNote) result.notes = categoryNote.notes;
            return result;
          };

          // Build generic categoryData for ALL category keys present (supports custom categories/sub-aspects)
          const allCatKeys = Array.from(new Set(ratings.map(r => r.category_key)));
          const categoryData: Record<string, ProgressSkillData | null> = {};
          for (const catKey of allCatKeys) {
            categoryData[catKey] = buildCategory(catKey);
          }

          const subAspectDetails = ratings.map((r) => ({
            categoryKey: r.category_key,
            subAspectKey: r.sub_aspect_key,
            rating: r.rating,
            notes: r.notes ?? null,
            rawScore: r.raw_score ?? null,
          }));

          allSkillData.push({
            periodId: period.id,
            periodStartDate: period.period_start_date,
            periodEndDate: period.period_end_date,
            periodCreatedAt: period.created_at,
            evaluationName: period.evaluation_name || null,
            evaluatorName: period.evaluator_name || null,
            bodyManagement: buildCategory("body_management"),
            locomotorSkills: buildCategory("locomotor_skills"),
            objectControl: buildCategory("object_control"),
            socialEmotional: buildCategory("social_emotional"),
            categoryData,
            subAspectDetails,
          });
        } else {
          // Fallback to legacy tables
          const [bodyMgmtRes, locomotorRes, objectCtrlRes, socialRes] = await Promise.all([
            supabase.from("student_progress_body_management").select("*").eq("progress_period_id", period.id).maybeSingle(),
            supabase.from("student_progress_locomotor_skills").select("*").eq("progress_period_id", period.id).maybeSingle(),
            supabase.from("student_progress_object_control").select("*").eq("progress_period_id", period.id).maybeSingle(),
            supabase.from("student_progress_social_emotional").select("*").eq("progress_period_id", period.id).maybeSingle(),
          ]);

          allSkillData.push({
            periodId: period.id,
            periodStartDate: period.period_start_date,
            periodEndDate: period.period_end_date,
            periodCreatedAt: period.created_at,
            evaluationName: period.evaluation_name || null,
            evaluatorName: period.evaluator_name || null,
            bodyManagement: bodyMgmtRes.data,
            locomotorSkills: locomotorRes.data,
            objectControl: objectCtrlRes.data,
            socialEmotional: socialRes.data,
            categoryData: {
              body_management: bodyMgmtRes.data,
              locomotor_skills: locomotorRes.data,
              object_control: objectCtrlRes.data,
              social_emotional: socialRes.data,
            },
          });
        }
      }
      setAllPeriodSkillData(allSkillData);

      // Fetch measurements and attendance
      const [measurementRes, allMeasurementsRes, attendanceRes] = await Promise.all([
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
      ]);

      if (measurementRes.data) setMeasurement(measurementRes.data);
      setAllMeasurements(allMeasurementsRes.data || []);

      // Calculate attendance rate
      const attendanceRecords = attendanceRes.data || [];
      const totalAttendance = attendanceRecords.length;
      const presentCount = attendanceRecords.filter((r) => r.status === "present").length;
      setAttendanceRate(totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0);

      // Check for existing report using the latest period
      const latestPeriodId = periodIds[periodIds.length - 1];
      const { data: reportData } = await supabase
        .from("student_progress_reports")
        .select("*")
        .eq("progress_period_id", latestPeriodId)
        .maybeSingle();

      if (reportData) {
        setExistingReport(reportData);
        setDevelopmentFeedback(reportData.development_feedback_enhanced || reportData.development_feedback_raw || "");
        setFuturePlanning(reportData.future_planning_enhanced || reportData.future_planning_raw || "");
      }

      setLoading(false);
    };
    
    fetchData();
  }, [studentId, periodIdsParam]);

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
      // Build comprehensive context from all periods
      const periodsContext = allPeriodSkillData.map(pd => {
        const periodLabel = pd.evaluationName || `${format(new Date(pd.periodStartDate), "MMM yyyy")} - ${format(new Date(pd.periodEndDate), "MMM yyyy")}`;
        const skills: string[] = [];
        
        if (pd.bodyManagement) {
          const bm = pd.bodyManagement;
          skills.push(`Body Management: Balance Static ${bm.balance_static_rating}/5, Balance Dynamic ${bm.balance_dynamic_rating}/5, Rolling ${bm.rolling_rating}/5, Hanging ${bm.hanging_rating}/5, Posture ${bm.posture_rating}/5`);
          if (bm.notes?.trim()) skills.push(`Body Management notes: ${bm.notes.trim()}`);
        }
        if (pd.locomotorSkills) {
          const ls = pd.locomotorSkills;
          skills.push(`Locomotor: Running ${ls.running_rating}/5, Jumping ${ls.jumping_rating}/5, Hopping ${ls.hopping_rating}/5, Skipping ${ls.skipping_rating}/5`);
          if (ls.notes?.trim()) skills.push(`Locomotor notes: ${ls.notes.trim()}`);
        }
        if (pd.objectControl) {
          const oc = pd.objectControl;
          skills.push(`Object Control: Throwing ${oc.throwing_rating}/5, Catching ${oc.catching_rating}/5, Kicking ${oc.kicking_rating}/5, Visual Motor Coordination ${oc.visual_motor_coordination_rating}/5`);
          if (oc.notes?.trim()) skills.push(`Object Control notes: ${oc.notes.trim()}`);
        }
        if (pd.socialEmotional) {
          const se = pd.socialEmotional;
          skills.push(`Social-Emotional: Self-Awareness ${se.self_awareness_rating}/5, Self-Management ${se.self_management_regulation_rating}/5, Social Awareness ${se.social_awareness_rating}/5, Relationship Skills ${se.relationship_skills_rating}/5`);
          if (se.notes?.trim()) skills.push(`Social-Emotional notes: ${se.notes.trim()}`);
        }

        if (pd.subAspectDetails?.length) {
          const detailLines = pd.subAspectDetails
            .filter((d) => d.notes?.trim() || d.rating > 0)
            .map((d) => {
              const label = getSubAspectLabelFromCategories(fmsCategories, d.subAspectKey) || d.subAspectKey;
              const parts = [`${label}: ${d.rating}/5`];
              if (d.rawScore !== null && d.rawScore !== undefined) parts.push(`score ${d.rawScore}`);
              if (d.notes?.trim()) parts.push(`notes: ${d.notes.trim()}`);
              return `- ${parts.join(" | ")}`;
            });
          if (detailLines.length > 0) {
            skills.push(`Sub-aspect observations:\n${detailLines.join("\n")}`);
          }
        }

        const periodMatch = periods.find(p => p.id === pd.periodId);
        const additionalNotes = periodMatch?.additional_notes?.trim();
        if (additionalNotes) {
          skills.push(`Additional Notes: ${additionalNotes}`);
        }
        
        return `${periodLabel}:\n${skills.join("\n")}`;
      }).join("\n\n");

      const firstPeriod = periods[0];
      const lastPeriod = periods[periods.length - 1];
      const periodDates = `${format(new Date(firstPeriod.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(lastPeriod.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;
        
      const { data, error } = await supabase.functions.invoke("enhance-notes", {
        body: {
          notes,
          type,
          studentName: student?.student_name || "",
          periodDates,
          progressContext: periodsContext,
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
    if (!studentId || periodIds.length === 0) return;
    
    setSaving(true);
    
    try {
      const latestPeriodId = periodIds[periodIds.length - 1];
      const reportData = {
        progress_period_id: latestPeriodId,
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
      // Save report first
      const latestPeriodId = periodIds[periodIds.length - 1];
      const reportData = {
        progress_period_id: latestPeriodId,
        student_id: studentId!,
        development_feedback_raw: developmentFeedback,
        development_feedback_enhanced: developmentFeedback,
        future_planning_raw: futurePlanning,
        future_planning_enhanced: futurePlanning,
      };
      
      let reportId: string;
      
      if (existingReport) {
        const { error } = await supabase
          .from("student_progress_reports")
          .update(reportData)
          .eq("id", existingReport.id);
        
        if (error) throw error;
        reportId = existingReport.id;
      } else {
        const { data, error } = await supabase
          .from("student_progress_reports")
          .insert(reportData)
          .select()
          .single();
        
        if (error) throw error;
        setExistingReport(data);
        reportId = data.id;
      }

      // Generate PDF and download locally
      await generateProgressReportPDF({
        student: student!,
        periods,
        allPeriodSkillData,
        measurement,
        allMeasurements,
        attendanceRate,
        developmentFeedback,
        futurePlanning,
        categories: reportCategories,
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

  if (!student || periods.length < 2) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">
          <p>Please select at least 2 progress evaluations to create a report.</p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => navigate(`/students/${studentId}?tab=progress`)}
          >
            Go Back
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const firstPeriod = periods[0];
  const lastPeriod = periods[periods.length - 1];
  const periodDates = `${format(new Date(firstPeriod.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(lastPeriod.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;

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

        {/* Selected Evaluations Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Selected Evaluations ({periods.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {periods.map((period, idx) => (
                <Badge key={period.id} variant={idx === 0 ? "secondary" : idx === periods.length - 1 ? "default" : "outline"}>
                  {idx === 0 && "Start: "}
                  {idx === periods.length - 1 && "End: "}
                  {period.evaluation_name || format(new Date(period.period_start_date), "MMM yyyy")}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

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
                  periods={periods}
                  allPeriodSkillData={allPeriodSkillData}
                  measurement={measurement}
                  allMeasurements={allMeasurements}
                  attendanceRate={attendanceRate}
                  developmentFeedback={developmentFeedback}
                  futurePlanning={futurePlanning}
                  categories={reportCategories}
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
