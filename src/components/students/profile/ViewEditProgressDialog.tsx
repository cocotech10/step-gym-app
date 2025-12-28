import { useState, useEffect } from "react";
import { Star, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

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

type TableName = typeof ASPECTS_DATA[number]["tableName"];

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
}

interface EvaluationState {
  [tableName: string]: {
    id?: string;
    ratings: { [key: string]: number };
    notes: string;
  };
}

interface ViewEditProgressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: ProgressPeriod | null;
  onUpdate: () => void;
}

function StarRating({ 
  rating, 
  onRatingChange,
  readonly = false,
}: { 
  rating: number; 
  onRatingChange?: (rating: number) => void;
  readonly?: boolean;
}) {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          className={cn(
            "p-0.5 transition-transform",
            !readonly && "hover:scale-110"
          )}
          onMouseEnter={() => !readonly && setHoveredRating(star)}
          onMouseLeave={() => !readonly && setHoveredRating(0)}
          onClick={() => !readonly && onRatingChange?.(rating === star ? 0 : star)}
        >
          <Star
            className={cn(
              "h-5 w-5 transition-colors",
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

export function ViewEditProgressDialog({ 
  open, 
  onOpenChange, 
  period,
  onUpdate,
}: ViewEditProgressDialogProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [evaluations, setEvaluations] = useState<EvaluationState>({});

  useEffect(() => {
    if (open && period) {
      fetchEvaluations();
    }
  }, [open, period]);

  const fetchEvaluations = async () => {
    if (!period) return;
    
    setLoading(true);
    
    try {
      // Initialize state
      const evalState: EvaluationState = {};
      ASPECTS_DATA.forEach((aspect) => {
        evalState[aspect.tableName] = {
          ratings: {},
          notes: "",
        };
        aspect.subAspects.forEach((sub) => {
          evalState[aspect.tableName].ratings[sub.key] = 0;
        });
      });

      // Fetch from all 4 tables in parallel
      const [physicalRes, cognitiveRes, socialRes, languageRes] = await Promise.all([
        supabase
          .from("student_progress_physical_development")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_cognitive_development")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_social_emotional")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
        supabase
          .from("student_progress_language_development")
          .select("*")
          .eq("progress_period_id", period.id)
          .maybeSingle(),
      ]);

      // Process physical development
      if (physicalRes.data) {
        evalState["student_progress_physical_development"] = {
          id: physicalRes.data.id,
          ratings: {
            gross_motor_rating: physicalRes.data.gross_motor_rating || 0,
            fine_motor_rating: physicalRes.data.fine_motor_rating || 0,
          },
          notes: physicalRes.data.notes || "",
        };
      }

      // Process cognitive development
      if (cognitiveRes.data) {
        evalState["student_progress_cognitive_development"] = {
          id: cognitiveRes.data.id,
          ratings: {
            problem_solving_rating: cognitiveRes.data.problem_solving_rating || 0,
            memory_rating: cognitiveRes.data.memory_rating || 0,
            attention_span_rating: cognitiveRes.data.attention_span_rating || 0,
          },
          notes: cognitiveRes.data.notes || "",
        };
      }

      // Process social emotional
      if (socialRes.data) {
        evalState["student_progress_social_emotional"] = {
          id: socialRes.data.id,
          ratings: {
            self_regulation_rating: socialRes.data.self_regulation_rating || 0,
            social_interaction_rating: socialRes.data.social_interaction_rating || 0,
            emotional_expression_rating: socialRes.data.emotional_expression_rating || 0,
          },
          notes: socialRes.data.notes || "",
        };
      }

      // Process language development
      if (languageRes.data) {
        evalState["student_progress_language_development"] = {
          id: languageRes.data.id,
          ratings: {
            receptive_language_rating: languageRes.data.receptive_language_rating || 0,
            expressive_language_rating: languageRes.data.expressive_language_rating || 0,
            communication_skills_rating: languageRes.data.communication_skills_rating || 0,
          },
          notes: languageRes.data.notes || "",
        };
      }

      setEvaluations(evalState);
    } catch (error) {
      console.error("Error fetching evaluations:", error);
      toast.error("Failed to load evaluations");
    } finally {
      setLoading(false);
    }
  };

  const handleRatingChange = (tableName: string, subAspectKey: string, rating: number) => {
    setEvaluations((prev) => ({
      ...prev,
      [tableName]: {
        ...prev[tableName],
        ratings: {
          ...prev[tableName]?.ratings,
          [subAspectKey]: rating,
        },
      },
    }));
  };

  const handleNotesChange = (tableName: string, notes: string) => {
    setEvaluations((prev) => ({
      ...prev,
      [tableName]: {
        ...prev[tableName],
        notes,
      },
    }));
  };

  const handleSave = async () => {
    if (!period) return;

    setSaving(true);
    try {
      // Physical Development
      const physicalEval = evaluations["student_progress_physical_development"];
      const physicalHasRatings = Object.values(physicalEval?.ratings || {}).some((r) => r > 0);
      if (physicalEval?.id) {
        const { error } = await supabase
          .from("student_progress_physical_development")
          .update({
            gross_motor_rating: physicalEval.ratings?.gross_motor_rating || 1,
            fine_motor_rating: physicalEval.ratings?.fine_motor_rating || 1,
            notes: physicalEval.notes || null,
          })
          .eq("id", physicalEval.id);
        if (error) throw error;
      } else if (physicalHasRatings) {
        const { error } = await supabase
          .from("student_progress_physical_development")
          .insert({
            progress_period_id: period.id,
            gross_motor_rating: physicalEval.ratings?.gross_motor_rating || 1,
            fine_motor_rating: physicalEval.ratings?.fine_motor_rating || 1,
            notes: physicalEval.notes || null,
          });
        if (error) throw error;
      }

      // Cognitive Development
      const cognitiveEval = evaluations["student_progress_cognitive_development"];
      const cognitiveHasRatings = Object.values(cognitiveEval?.ratings || {}).some((r) => r > 0);
      if (cognitiveEval?.id) {
        const { error } = await supabase
          .from("student_progress_cognitive_development")
          .update({
            problem_solving_rating: cognitiveEval.ratings?.problem_solving_rating || 1,
            memory_rating: cognitiveEval.ratings?.memory_rating || 1,
            attention_span_rating: cognitiveEval.ratings?.attention_span_rating || 1,
            notes: cognitiveEval.notes || null,
          })
          .eq("id", cognitiveEval.id);
        if (error) throw error;
      } else if (cognitiveHasRatings) {
        const { error } = await supabase
          .from("student_progress_cognitive_development")
          .insert({
            progress_period_id: period.id,
            problem_solving_rating: cognitiveEval.ratings?.problem_solving_rating || 1,
            memory_rating: cognitiveEval.ratings?.memory_rating || 1,
            attention_span_rating: cognitiveEval.ratings?.attention_span_rating || 1,
            notes: cognitiveEval.notes || null,
          });
        if (error) throw error;
      }

      // Social Emotional
      const socialEval = evaluations["student_progress_social_emotional"];
      const socialHasRatings = Object.values(socialEval?.ratings || {}).some((r) => r > 0);
      if (socialEval?.id) {
        const { error } = await supabase
          .from("student_progress_social_emotional")
          .update({
            self_regulation_rating: socialEval.ratings?.self_regulation_rating || 1,
            social_interaction_rating: socialEval.ratings?.social_interaction_rating || 1,
            emotional_expression_rating: socialEval.ratings?.emotional_expression_rating || 1,
            notes: socialEval.notes || null,
          })
          .eq("id", socialEval.id);
        if (error) throw error;
      } else if (socialHasRatings) {
        const { error } = await supabase
          .from("student_progress_social_emotional")
          .insert({
            progress_period_id: period.id,
            self_regulation_rating: socialEval.ratings?.self_regulation_rating || 1,
            social_interaction_rating: socialEval.ratings?.social_interaction_rating || 1,
            emotional_expression_rating: socialEval.ratings?.emotional_expression_rating || 1,
            notes: socialEval.notes || null,
          });
        if (error) throw error;
      }

      // Language Development
      const languageEval = evaluations["student_progress_language_development"];
      const languageHasRatings = Object.values(languageEval?.ratings || {}).some((r) => r > 0);
      if (languageEval?.id) {
        const { error } = await supabase
          .from("student_progress_language_development")
          .update({
            receptive_language_rating: languageEval.ratings?.receptive_language_rating || 1,
            expressive_language_rating: languageEval.ratings?.expressive_language_rating || 1,
            communication_skills_rating: languageEval.ratings?.communication_skills_rating || 1,
            notes: languageEval.notes || null,
          })
          .eq("id", languageEval.id);
        if (error) throw error;
      } else if (languageHasRatings) {
        const { error } = await supabase
          .from("student_progress_language_development")
          .insert({
            progress_period_id: period.id,
            receptive_language_rating: languageEval.ratings?.receptive_language_rating || 1,
            expressive_language_rating: languageEval.ratings?.expressive_language_rating || 1,
            communication_skills_rating: languageEval.ratings?.communication_skills_rating || 1,
            notes: languageEval.notes || null,
          });
        if (error) throw error;
      }

      toast.success("Progress record updated successfully");
      onUpdate();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error updating progress:", error);
      toast.error(error.message || "Failed to update progress record");
    } finally {
      setSaving(false);
    }
  };

  if (!period) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg">
            Progress Evaluation: {format(new Date(period.period_start_date), "d MMM yyyy", { locale: idLocale })} - {format(new Date(period.period_end_date), "d MMM yyyy", { locale: idLocale })}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-muted-foreground">Loading evaluations...</div>
        ) : (
          <div className="space-y-6 py-4">
            {/* Rating Legend */}
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 1 = Still learning</span>
                <span className="flex items-center gap-0.5">
                  {[1,2,3].map(i => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
                  3 = Developing
                </span>
                <span className="flex items-center gap-0.5">
                  {[1,2,3,4,5].map(i => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
                  5 = Mastered
                </span>
              </div>
            </div>

            {ASPECTS_DATA.map((aspectGroup) => {
              const evalData = evaluations[aspectGroup.tableName];
              
              return (
                <div key={aspectGroup.tableName} className="space-y-3">
                  <h3 className="font-semibold text-base border-b pb-2">{aspectGroup.aspect}</h3>
                  
                  {aspectGroup.subAspects.map((subAspect) => {
                    const rating = evalData?.ratings?.[subAspect.key] || 0;

                    return (
                      <div
                        key={subAspect.key}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{subAspect.name}</p>
                          {subAspect.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">{subAspect.description}</p>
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

                  <div className="pt-2">
                    <Label className="text-xs text-muted-foreground">Notes for {aspectGroup.aspect}</Label>
                    <Textarea
                      placeholder={`Add notes about ${aspectGroup.aspect.toLowerCase()}...`}
                      value={evalData?.notes || ""}
                      onChange={(e) => handleNotesChange(aspectGroup.tableName, e.target.value)}
                      rows={2}
                      className="mt-1 text-sm"
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}