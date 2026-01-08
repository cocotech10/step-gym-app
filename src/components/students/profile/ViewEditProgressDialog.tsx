import { useState, useEffect } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { useRoomSubAspects } from "@/hooks/useRoomSubAspects";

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
  student_id?: string;
}

interface EvaluationState {
  [tableName: string]: {
    id?: string;
    ratings: { [key: string]: number };
    notes: string;
  };
}

interface ViewProgressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: ProgressPeriod | null;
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
}: ViewProgressDialogProps) {
  const [loading, setLoading] = useState(true);
  const [evaluations, setEvaluations] = useState<EvaluationState>({});
  const [studentRoomId, setStudentRoomId] = useState<string | null>(null);

  // Fetch enabled sub-aspects based on room's lesson schedule
  const { isSubAspectEnabled, hasAnySubAspects } = useRoomSubAspects({
    roomId: studentRoomId,
    periodStartDate: period?.period_start_date,
    periodEndDate: period?.period_end_date,
  });

  useEffect(() => {
    if (open && period) {
      fetchEvaluations();
    }
  }, [open, period]);

  const fetchEvaluations = async () => {
    if (!period) return;
    
    setLoading(true);
    
    try {
      // Fetch student's room ID from the progress period
      const { data: periodData } = await supabase
        .from("student_progress_periods")
        .select("student_id")
        .eq("id", period.id)
        .single();

      if (periodData?.student_id) {
        const { data: studentData } = await supabase
          .from("students")
          .select("room_id")
          .eq("id", periodData.student_id)
          .single();

        if (studentData?.room_id) {
          setStudentRoomId(studentData.room_id);
        }
      }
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
              
              // Check if any sub-aspect in this group is enabled
              const hasEnabledSubAspects = aspectGroup.subAspects.some((subAspect) =>
                isSubAspectEnabled(aspectGroup.tableName, subAspect.key)
              );
              
              return (
                <div key={aspectGroup.tableName} className="space-y-3">
                  <h3 className="font-semibold text-base border-b pb-2">{aspectGroup.aspect}</h3>
                  
                  {aspectGroup.subAspects.map((subAspect) => {
                    const rating = evalData?.ratings?.[subAspect.key] || 0;
                    const isEnabled = isSubAspectEnabled(aspectGroup.tableName, subAspect.key);

                    // Show empty/disabled state for non-enabled sub-aspects
                    if (!isEnabled && studentRoomId && hasAnySubAspects) {
                      return (
                        <div
                          key={subAspect.key}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/20 opacity-50"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-muted-foreground">{subAspect.name}</p>
                            {subAspect.description && (
                              <p className="text-xs text-muted-foreground/70 line-clamp-2">{subAspect.description}</p>
                            )}
                          </div>
                          <div className="flex-shrink-0">
                            <span className="text-xs text-muted-foreground italic">Not in lesson schedule</span>
                          </div>
                        </div>
                      );
                    }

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
                          <StarRating rating={rating} readonly />
                        </div>
                      </div>
                    );
                  })}

                  {evalData?.notes && (
                    <div className="pt-2">
                      <p className="text-xs text-muted-foreground mb-1">Notes for {aspectGroup.aspect}</p>
                      <p className="text-sm bg-muted/30 p-2 rounded">{evalData.notes}</p>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex justify-end pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}