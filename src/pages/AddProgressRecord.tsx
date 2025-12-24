import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, X, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

// Define aspects and sub-aspects structure
const ASPECTS_DATA = [
  {
    aspect: "Body Management",
    subAspects: [
      { name: "Balance Static", description: null },
      { name: "Balance Dynamic", description: null },
      { name: "Rolling", description: null },
      { name: "Hanging", description: null },
      { name: "Posture", description: null },
    ],
  },
  {
    aspect: "Locomotor Skills",
    subAspects: [
      { name: "Running", description: null },
      { name: "Jumping", description: null },
      { name: "Hopping", description: null },
      { name: "Skipping", description: null },
    ],
  },
  {
    aspect: "Object Control",
    subAspects: [
      { name: "Throwing", description: null },
      { name: "Catching", description: null },
      { name: "Kicking", description: null },
      { name: "Visual Motor Coordination", description: null },
    ],
  },
  {
    aspect: "Social & Emotional",
    subAspects: [
      {
        name: "Self-Awareness",
        description: "Recognizing emotions (happy, sad, angry), strengths, and limitations.",
      },
      {
        name: "Self-Management/Regulation",
        description: "Handling emotions, stress, and impulses in different situations (e.g., managing frustration).",
      },
      {
        name: "Social Awareness",
        description: "Understanding others' perspectives, showing empathy, and appreciating diversity.",
      },
      {
        name: "Relationship Skills",
        description: "Communicating, cooperating, sharing, resolving conflicts, and forming healthy bonds with family and friends.",
      },
    ],
  },
];

interface EvaluationState {
  [key: string]: boolean | null;
}

export default function AddProgressRecord() {
  const { id: studentId } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [periodStartDate, setPeriodStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [periodEndDate, setPeriodEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [description, setDescription] = useState("");
  const [evaluations, setEvaluations] = useState<EvaluationState>(() => {
    const initial: EvaluationState = {};
    ASPECTS_DATA.forEach((aspect) => {
      aspect.subAspects.forEach((sub) => {
        initial[`${aspect.aspect}|${sub.name}`] = null;
      });
    });
    return initial;
  });

  const handleEvaluationChange = (aspectName: string, subAspectName: string, value: boolean) => {
    const key = `${aspectName}|${subAspectName}`;
    setEvaluations((prev) => ({
      ...prev,
      [key]: prev[key] === value ? null : value,
    }));
  };

  const handleSave = async () => {
    if (!studentId) return;

    // Validate dates
    if (!periodStartDate || !periodEndDate) {
      toast.error("Please fill in the progress period dates");
      return;
    }

    if (new Date(periodEndDate) < new Date(periodStartDate)) {
      toast.error("End date must be after start date");
      return;
    }

    // Check if at least one evaluation is set
    const hasEvaluations = Object.values(evaluations).some((v) => v !== null);
    if (!hasEvaluations) {
      toast.error("Please evaluate at least one sub-aspect");
      return;
    }

    setSaving(true);
    try {
      // Create progress period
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

      // Create evaluations
      const evaluationRecords = Object.entries(evaluations)
        .filter(([, value]) => value !== null)
        .map(([key, isAchieved]) => {
          const [aspect, subAspect] = key.split("|");
          const aspectData = ASPECTS_DATA.find((a) => a.aspect === aspect);
          const subAspectData = aspectData?.subAspects.find((s) => s.name === subAspect);

          return {
            progress_period_id: periodData.id,
            aspect,
            sub_aspect: subAspect,
            sub_aspect_description: subAspectData?.description || null,
            is_achieved: isAchieved,
          };
        });

      if (evaluationRecords.length > 0) {
        const { error: evalError } = await supabase
          .from("student_progress_evaluations")
          .insert(evaluationRecords);

        if (evalError) throw evalError;
      }

      toast.success("Progress record saved successfully");
      navigate(`/students/${studentId}?tab=progress`);
    } catch (error: any) {
      console.error("Error saving progress record:", error);
      toast.error(error.message || "Failed to save progress record");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/students/${studentId}?tab=progress`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Add Progress Record</h1>
            <p className="text-muted-foreground">Evaluate student development aspects</p>
          </div>
        </div>

        {/* Period Date Section */}
        <Card>
          <CardHeader>
            <CardTitle>Progress Period</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="periodStartDate">Start Date</Label>
                <Input
                  id="periodStartDate"
                  type="date"
                  value={periodStartDate}
                  onChange={(e) => setPeriodStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodEndDate">End Date</Label>
                <Input
                  id="periodEndDate"
                  type="date"
                  value={periodEndDate}
                  onChange={(e) => setPeriodEndDate(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Aspects Evaluation Table */}
        <Card>
          <CardHeader>
            <CardTitle>Aspects & Sub-Aspects Evaluation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {ASPECTS_DATA.map((aspectGroup) => (
                <div key={aspectGroup.aspect} className="space-y-3">
                  <h3 className="font-semibold text-lg border-b pb-2">{aspectGroup.aspect}</h3>
                  <div className="space-y-2">
                    {aspectGroup.subAspects.map((subAspect) => {
                      const key = `${aspectGroup.aspect}|${subAspect.name}`;
                      const value = evaluations[key];

                      return (
                        <div
                          key={subAspect.name}
                          className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <div className="flex-1">
                            <p className="font-medium">{subAspect.name}</p>
                            {subAspect.description && (
                              <p className="text-sm text-muted-foreground">{subAspect.description}</p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant={value === true ? "default" : "outline"}
                              size="sm"
                              className={value === true ? "bg-green-600 hover:bg-green-700" : ""}
                              onClick={() => handleEvaluationChange(aspectGroup.aspect, subAspect.name, true)}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant={value === false ? "default" : "outline"}
                              size="sm"
                              className={value === false ? "bg-red-600 hover:bg-red-700" : ""}
                              onClick={() => handleEvaluationChange(aspectGroup.aspect, subAspect.name, false)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Description Section */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Notes (Optional)</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Add any additional observations or notes about the student's progress..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} size="lg">
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Progress Record"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
