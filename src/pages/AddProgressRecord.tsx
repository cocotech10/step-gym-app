import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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
  [key: string]: {
    rating: number;
  };
}

interface AspectNotesState {
  [key: string]: string;
}

// Star Rating Component
function StarRating({ 
  rating, 
  onRatingChange 
}: { 
  rating: number; 
  onRatingChange: (rating: number) => void;
}) {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className="p-0.5 transition-transform hover:scale-110"
          onMouseEnter={() => setHoveredRating(star)}
          onMouseLeave={() => setHoveredRating(0)}
          onClick={() => onRatingChange(rating === star ? 0 : star)}
        >
          <Star
            className={cn(
              "h-5 w-5 md:h-6 md:w-6 transition-colors",
              (hoveredRating || rating) >= star
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground/40"
            )}
          />
        </button>
      ))}
    </div>
  );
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
        initial[`${aspect.aspect}|${sub.name}`] = { rating: 0 };
      });
    });
    return initial;
  });
  const [aspectNotes, setAspectNotes] = useState<AspectNotesState>(() => {
    const initial: AspectNotesState = {};
    ASPECTS_DATA.forEach((aspect) => {
      initial[aspect.aspect] = "";
    });
    return initial;
  });

  const handleRatingChange = (aspectName: string, subAspectName: string, rating: number) => {
    const key = `${aspectName}|${subAspectName}`;
    setEvaluations((prev) => ({
      ...prev,
      [key]: { rating },
    }));
  };

  const handleAspectNoteChange = (aspectName: string, note: string) => {
    setAspectNotes((prev) => ({
      ...prev,
      [aspectName]: note,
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

    // Check if at least one evaluation has a rating
    const hasEvaluations = Object.values(evaluations).some((v) => v.rating > 0);
    if (!hasEvaluations) {
      toast.error("Please rate at least one sub-aspect");
      return;
    }

    setSaving(true);
    try {
      // Combine aspect notes into description
      const aspectNotesText = Object.entries(aspectNotes)
        .filter(([, note]) => note.trim())
        .map(([aspect, note]) => `[${aspect}]\n${note}`)
        .join("\n\n");
      
      const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

      // Create progress period
      const { data: periodData, error: periodError } = await supabase
        .from("student_progress_periods")
        .insert({
          student_id: studentId,
          period_start_date: periodStartDate,
          period_end_date: periodEndDate,
          description: fullDescription || null,
        })
        .select()
        .single();

      if (periodError) throw periodError;

      // Create evaluations - convert rating to is_achieved (rating >= 4 means achieved)
      const evaluationRecords = Object.entries(evaluations)
        .filter(([, value]) => value.rating > 0)
        .map(([key, evalData]) => {
          const [aspect, subAspect] = key.split("|");
          const aspectData = ASPECTS_DATA.find((a) => a.aspect === aspect);
          const subAspectData = aspectData?.subAspects.find((s) => s.name === subAspect);

          return {
            progress_period_id: periodData.id,
            aspect,
            sub_aspect: subAspect,
            sub_aspect_description: subAspectData?.description 
              ? `${subAspectData.description} | Rating: ${evalData.rating}/5`
              : `Rating: ${evalData.rating}/5`,
            is_achieved: evalData.rating >= 4,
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
            <h1 className="text-xl md:text-2xl font-bold">Add Progress Record</h1>
            <p className="text-sm text-muted-foreground">Evaluate student development aspects</p>
          </div>
        </div>

        {/* Period Date Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Progress Period</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="periodStartDate" className="text-sm">Start Date</Label>
                <Input
                  id="periodStartDate"
                  type="date"
                  value={periodStartDate}
                  onChange={(e) => setPeriodStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodEndDate" className="text-sm">End Date</Label>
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

        {/* Rating Legend */}
        <Card className="bg-muted/30">
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs md:text-sm text-muted-foreground">
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 1 = Still learning</span>
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 3 = Developing</span>
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 5 = Mastered</span>
            </div>
          </CardContent>
        </Card>

        {/* Aspects Evaluation */}
        {ASPECTS_DATA.map((aspectGroup) => (
          <Card key={aspectGroup.aspect}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base md:text-lg">{aspectGroup.aspect}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Sub-aspects */}
              <div className="space-y-3">
                {aspectGroup.subAspects.map((subAspect) => {
                  const key = `${aspectGroup.aspect}|${subAspect.name}`;
                  const evalData = evaluations[key];

                  return (
                    <div
                      key={subAspect.name}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm md:text-base">{subAspect.name}</p>
                        {subAspect.description && (
                          <p className="text-xs md:text-sm text-muted-foreground line-clamp-2">{subAspect.description}</p>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        <StarRating
                          rating={evalData.rating}
                          onRatingChange={(rating) => handleRatingChange(aspectGroup.aspect, subAspect.name, rating)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Aspect Note */}
              <div className="pt-2 border-t">
                <Label className="text-sm text-muted-foreground">Notes for {aspectGroup.aspect}</Label>
                <Textarea
                  placeholder={`Add notes about ${aspectGroup.aspect.toLowerCase()}...`}
                  value={aspectNotes[aspectGroup.aspect]}
                  onChange={(e) => handleAspectNoteChange(aspectGroup.aspect, e.target.value)}
                  rows={2}
                  className="mt-2 text-sm"
                />
              </div>
            </CardContent>
          </Card>
        ))}

        {/* General Description Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">General Notes (Optional)</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Add any additional observations or notes about the student's overall progress..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end pb-4">
          <Button onClick={handleSave} disabled={saving} size="lg">
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Progress Record"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
