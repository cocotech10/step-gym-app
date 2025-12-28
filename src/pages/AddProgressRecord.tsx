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

// Define aspects matching the 4 database tables
const ASPECTS_DATA = [
  {
    aspect: "Physical Development",
    tableName: "student_progress_physical_development" as const,
    subAspects: [
      { key: "gross_motor_rating", name: "Gross Motor", description: "Large muscle movements like running, jumping, and climbing" },
      { key: "fine_motor_rating", name: "Fine Motor", description: "Small muscle movements like writing, cutting, and buttoning" },
    ],
  },
  {
    aspect: "Cognitive Development",
    tableName: "student_progress_cognitive_development" as const,
    subAspects: [
      { key: "problem_solving_rating", name: "Problem Solving", description: "Ability to think through challenges and find solutions" },
      { key: "memory_rating", name: "Memory", description: "Ability to recall information and past experiences" },
      { key: "attention_span_rating", name: "Attention Span", description: "Ability to focus on tasks for appropriate periods" },
    ],
  },
  {
    aspect: "Social Emotional Development",
    tableName: "student_progress_social_emotional" as const,
    subAspects: [
      { key: "self_regulation_rating", name: "Self Regulation", description: "Managing emotions, stress, and impulses appropriately" },
      { key: "social_interaction_rating", name: "Social Interaction", description: "Playing and cooperating with peers effectively" },
      { key: "emotional_expression_rating", name: "Emotional Expression", description: "Expressing feelings in healthy ways" },
    ],
  },
  {
    aspect: "Language Development",
    tableName: "student_progress_language_development" as const,
    subAspects: [
      { key: "receptive_language_rating", name: "Receptive Language", description: "Understanding spoken language and instructions" },
      { key: "expressive_language_rating", name: "Expressive Language", description: "Using words and sentences to communicate" },
      { key: "communication_skills_rating", name: "Communication Skills", description: "Overall ability to convey and receive messages" },
    ],
  },
];

interface EvaluationState {
  [aspectTable: string]: {
    [subAspectKey: string]: number;
  };
}

interface AspectNotesState {
  [aspectTable: string]: string;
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
      initial[aspect.tableName] = {};
      aspect.subAspects.forEach((sub) => {
        initial[aspect.tableName][sub.key] = 0;
      });
    });
    return initial;
  });
  
  const [aspectNotes, setAspectNotes] = useState<AspectNotesState>(() => {
    const initial: AspectNotesState = {};
    ASPECTS_DATA.forEach((aspect) => {
      initial[aspect.tableName] = "";
    });
    return initial;
  });

  const handleRatingChange = (tableName: string, subAspectKey: string, rating: number) => {
    setEvaluations((prev) => ({
      ...prev,
      [tableName]: {
        ...prev[tableName],
        [subAspectKey]: rating,
      },
    }));
  };

  const handleAspectNoteChange = (tableName: string, note: string) => {
    setAspectNotes((prev) => ({
      ...prev,
      [tableName]: note,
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
    const hasEvaluations = Object.values(evaluations).some((aspectRatings) =>
      Object.values(aspectRatings).some((rating) => rating > 0)
    );
    if (!hasEvaluations) {
      toast.error("Please rate at least one sub-aspect");
      return;
    }

    setSaving(true);
    try {
      // Combine aspect notes into description
      const aspectNotesText = ASPECTS_DATA
        .filter((aspect) => aspectNotes[aspect.tableName]?.trim())
        .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.tableName]}`)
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

      // Insert into each aspect table
      const ratings = evaluations;

      // Physical Development
      const physicalRatings = ratings["student_progress_physical_development"];
      if (physicalRatings && Object.values(physicalRatings).some((r) => r > 0)) {
        const { error } = await supabase
          .from("student_progress_physical_development")
          .insert({
            progress_period_id: periodData.id,
            gross_motor_rating: physicalRatings.gross_motor_rating || 1,
            fine_motor_rating: physicalRatings.fine_motor_rating || 1,
            notes: aspectNotes["student_progress_physical_development"] || null,
          });
        if (error) throw error;
      }

      // Cognitive Development
      const cognitiveRatings = ratings["student_progress_cognitive_development"];
      if (cognitiveRatings && Object.values(cognitiveRatings).some((r) => r > 0)) {
        const { error } = await supabase
          .from("student_progress_cognitive_development")
          .insert({
            progress_period_id: periodData.id,
            problem_solving_rating: cognitiveRatings.problem_solving_rating || 1,
            memory_rating: cognitiveRatings.memory_rating || 1,
            attention_span_rating: cognitiveRatings.attention_span_rating || 1,
            notes: aspectNotes["student_progress_cognitive_development"] || null,
          });
        if (error) throw error;
      }

      // Social Emotional
      const socialRatings = ratings["student_progress_social_emotional"];
      if (socialRatings && Object.values(socialRatings).some((r) => r > 0)) {
        const { error } = await supabase
          .from("student_progress_social_emotional")
          .insert({
            progress_period_id: periodData.id,
            self_regulation_rating: socialRatings.self_regulation_rating || 1,
            social_interaction_rating: socialRatings.social_interaction_rating || 1,
            emotional_expression_rating: socialRatings.emotional_expression_rating || 1,
            notes: aspectNotes["student_progress_social_emotional"] || null,
          });
        if (error) throw error;
      }

      // Language Development
      const languageRatings = ratings["student_progress_language_development"];
      if (languageRatings && Object.values(languageRatings).some((r) => r > 0)) {
        const { error } = await supabase
          .from("student_progress_language_development")
          .insert({
            progress_period_id: periodData.id,
            receptive_language_rating: languageRatings.receptive_language_rating || 1,
            expressive_language_rating: languageRatings.expressive_language_rating || 1,
            communication_skills_rating: languageRatings.communication_skills_rating || 1,
            notes: aspectNotes["student_progress_language_development"] || null,
          });
        if (error) throw error;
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
          <Card key={aspectGroup.tableName}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base md:text-lg">{aspectGroup.aspect}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Sub-aspects */}
              <div className="space-y-3">
                {aspectGroup.subAspects.map((subAspect) => {
                  const rating = evaluations[aspectGroup.tableName]?.[subAspect.key] || 0;

                  return (
                    <div
                      key={subAspect.key}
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
                          rating={rating}
                          onRatingChange={(newRating) => handleRatingChange(aspectGroup.tableName, subAspect.key, newRating)}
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
                  value={aspectNotes[aspectGroup.tableName]}
                  onChange={(e) => handleAspectNoteChange(aspectGroup.tableName, e.target.value)}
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