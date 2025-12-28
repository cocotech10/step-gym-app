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
    aspect: "Body Management",
    tableName: "student_progress_body_management" as const,
    subAspects: [
      { key: "balance_static_rating", name: "Balance Static", description: null },
      { key: "balance_dynamic_rating", name: "Balance Dynamic", description: null },
      { key: "rolling_rating", name: "Rolling", description: null },
      { key: "hanging_rating", name: "Hanging", description: null },
      { key: "posture_rating", name: "Posture", description: null },
    ],
  },
  {
    aspect: "Locomotor Skills",
    tableName: "student_progress_locomotor_skills" as const,
    subAspects: [
      { key: "running_rating", name: "Running", description: null },
      { key: "jumping_rating", name: "Jumping", description: null },
      { key: "hopping_rating", name: "Hopping", description: null },
      { key: "skipping_rating", name: "Skipping", description: null },
    ],
  },
  {
    aspect: "Object Control",
    tableName: "student_progress_object_control" as const,
    subAspects: [
      { key: "throwing_rating", name: "Throwing", description: null },
      { key: "catching_rating", name: "Catching", description: null },
      { key: "kicking_rating", name: "Kicking", description: null },
      { key: "visual_motor_coordination_rating", name: "Visual Motor Coordination", description: null },
    ],
  },
  {
    aspect: "Social & Emotional",
    tableName: "student_progress_social_emotional" as const,
    subAspects: [
      { key: "self_awareness_rating", name: "Self-Awareness", description: "Recognizing emotions (happy, sad, angry), strengths, and limitations." },
      { key: "self_management_regulation_rating", name: "Self-Management/Regulation", description: "Handling emotions, stress, and impulses in different situations (e.g., managing frustration)." },
      { key: "social_awareness_rating", name: "Social Awareness", description: "Understanding others' perspectives, showing empathy, and appreciating diversity." },
      { key: "relationship_skills_rating", name: "Relationship Skills", description: "Communicating, cooperating, sharing, resolving conflicts, and forming healthy bonds with family and friends." },
    ],
  },
];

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
      const [bodyRes, locomotorRes, objectRes, socialRes] = await Promise.all([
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

      // Process Body Management
      if (bodyRes.data) {
        evalState["student_progress_body_management"] = {
          id: bodyRes.data.id,
          ratings: {
            balance_static_rating: bodyRes.data.balance_static_rating || 0,
            balance_dynamic_rating: bodyRes.data.balance_dynamic_rating || 0,
            rolling_rating: bodyRes.data.rolling_rating || 0,
            hanging_rating: bodyRes.data.hanging_rating || 0,
            posture_rating: bodyRes.data.posture_rating || 0,
          },
          notes: bodyRes.data.notes || "",
        };
      }

      // Process Locomotor Skills
      if (locomotorRes.data) {
        evalState["student_progress_locomotor_skills"] = {
          id: locomotorRes.data.id,
          ratings: {
            running_rating: locomotorRes.data.running_rating || 0,
            jumping_rating: locomotorRes.data.jumping_rating || 0,
            hopping_rating: locomotorRes.data.hopping_rating || 0,
            skipping_rating: locomotorRes.data.skipping_rating || 0,
          },
          notes: locomotorRes.data.notes || "",
        };
      }

      // Process Object Control
      if (objectRes.data) {
        evalState["student_progress_object_control"] = {
          id: objectRes.data.id,
          ratings: {
            throwing_rating: objectRes.data.throwing_rating || 0,
            catching_rating: objectRes.data.catching_rating || 0,
            kicking_rating: objectRes.data.kicking_rating || 0,
            visual_motor_coordination_rating: objectRes.data.visual_motor_coordination_rating || 0,
          },
          notes: objectRes.data.notes || "",
        };
      }

      // Process Social & Emotional
      if (socialRes.data) {
        evalState["student_progress_social_emotional"] = {
          id: socialRes.data.id,
          ratings: {
            self_awareness_rating: socialRes.data.self_awareness_rating || 0,
            self_management_regulation_rating: socialRes.data.self_management_regulation_rating || 0,
            social_awareness_rating: socialRes.data.social_awareness_rating || 0,
            relationship_skills_rating: socialRes.data.relationship_skills_rating || 0,
          },
          notes: socialRes.data.notes || "",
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
      // Body Management
      const bodyEval = evaluations["student_progress_body_management"];
      const bodyHasRatings = Object.values(bodyEval?.ratings || {}).some((r) => r > 0);
      if (bodyEval?.id) {
        const { error } = await supabase
          .from("student_progress_body_management")
          .update({
            balance_static_rating: bodyEval.ratings?.balance_static_rating || 1,
            balance_dynamic_rating: bodyEval.ratings?.balance_dynamic_rating || 1,
            rolling_rating: bodyEval.ratings?.rolling_rating || 1,
            hanging_rating: bodyEval.ratings?.hanging_rating || 1,
            posture_rating: bodyEval.ratings?.posture_rating || 1,
            notes: bodyEval.notes || null,
          })
          .eq("id", bodyEval.id);
        if (error) throw error;
      } else if (bodyHasRatings) {
        const { error } = await supabase
          .from("student_progress_body_management")
          .insert({
            progress_period_id: period.id,
            balance_static_rating: bodyEval.ratings?.balance_static_rating || 1,
            balance_dynamic_rating: bodyEval.ratings?.balance_dynamic_rating || 1,
            rolling_rating: bodyEval.ratings?.rolling_rating || 1,
            hanging_rating: bodyEval.ratings?.hanging_rating || 1,
            posture_rating: bodyEval.ratings?.posture_rating || 1,
            notes: bodyEval.notes || null,
          });
        if (error) throw error;
      }

      // Locomotor Skills
      const locomotorEval = evaluations["student_progress_locomotor_skills"];
      const locomotorHasRatings = Object.values(locomotorEval?.ratings || {}).some((r) => r > 0);
      if (locomotorEval?.id) {
        const { error } = await supabase
          .from("student_progress_locomotor_skills")
          .update({
            running_rating: locomotorEval.ratings?.running_rating || 1,
            jumping_rating: locomotorEval.ratings?.jumping_rating || 1,
            hopping_rating: locomotorEval.ratings?.hopping_rating || 1,
            skipping_rating: locomotorEval.ratings?.skipping_rating || 1,
            notes: locomotorEval.notes || null,
          })
          .eq("id", locomotorEval.id);
        if (error) throw error;
      } else if (locomotorHasRatings) {
        const { error } = await supabase
          .from("student_progress_locomotor_skills")
          .insert({
            progress_period_id: period.id,
            running_rating: locomotorEval.ratings?.running_rating || 1,
            jumping_rating: locomotorEval.ratings?.jumping_rating || 1,
            hopping_rating: locomotorEval.ratings?.hopping_rating || 1,
            skipping_rating: locomotorEval.ratings?.skipping_rating || 1,
            notes: locomotorEval.notes || null,
          });
        if (error) throw error;
      }

      // Object Control
      const objectEval = evaluations["student_progress_object_control"];
      const objectHasRatings = Object.values(objectEval?.ratings || {}).some((r) => r > 0);
      if (objectEval?.id) {
        const { error } = await supabase
          .from("student_progress_object_control")
          .update({
            throwing_rating: objectEval.ratings?.throwing_rating || 1,
            catching_rating: objectEval.ratings?.catching_rating || 1,
            kicking_rating: objectEval.ratings?.kicking_rating || 1,
            visual_motor_coordination_rating: objectEval.ratings?.visual_motor_coordination_rating || 1,
            notes: objectEval.notes || null,
          })
          .eq("id", objectEval.id);
        if (error) throw error;
      } else if (objectHasRatings) {
        const { error } = await supabase
          .from("student_progress_object_control")
          .insert({
            progress_period_id: period.id,
            throwing_rating: objectEval.ratings?.throwing_rating || 1,
            catching_rating: objectEval.ratings?.catching_rating || 1,
            kicking_rating: objectEval.ratings?.kicking_rating || 1,
            visual_motor_coordination_rating: objectEval.ratings?.visual_motor_coordination_rating || 1,
            notes: objectEval.notes || null,
          });
        if (error) throw error;
      }

      // Social & Emotional
      const socialEval = evaluations["student_progress_social_emotional"];
      const socialHasRatings = Object.values(socialEval?.ratings || {}).some((r) => r > 0);
      if (socialEval?.id) {
        const { error } = await supabase
          .from("student_progress_social_emotional")
          .update({
            self_awareness_rating: socialEval.ratings?.self_awareness_rating || 1,
            self_management_regulation_rating: socialEval.ratings?.self_management_regulation_rating || 1,
            social_awareness_rating: socialEval.ratings?.social_awareness_rating || 1,
            relationship_skills_rating: socialEval.ratings?.relationship_skills_rating || 1,
            notes: socialEval.notes || null,
          })
          .eq("id", socialEval.id);
        if (error) throw error;
      } else if (socialHasRatings) {
        const { error } = await supabase
          .from("student_progress_social_emotional")
          .insert({
            progress_period_id: period.id,
            self_awareness_rating: socialEval.ratings?.self_awareness_rating || 1,
            self_management_regulation_rating: socialEval.ratings?.self_management_regulation_rating || 1,
            social_awareness_rating: socialEval.ratings?.social_awareness_rating || 1,
            relationship_skills_rating: socialEval.ratings?.relationship_skills_rating || 1,
            notes: socialEval.notes || null,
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