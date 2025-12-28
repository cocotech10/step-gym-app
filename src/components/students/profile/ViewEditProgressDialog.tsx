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

// Same structure as AddProgressRecord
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

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
}

interface Evaluation {
  id: string;
  aspect: string;
  sub_aspect: string;
  sub_aspect_description: string | null;
  rating: number;
  notes: string | null;
}

interface EvaluationState {
  [key: string]: {
    id?: string;
    rating: number;
  };
}

interface AspectNotesState {
  [key: string]: string;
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
  const [aspectNotes, setAspectNotes] = useState<AspectNotesState>({});

  useEffect(() => {
    if (open && period) {
      fetchEvaluations();
    }
  }, [open, period]);

  const fetchEvaluations = async () => {
    if (!period) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("student_progress_evaluations")
      .select("*")
      .eq("progress_period_id", period.id);

    if (error) {
      toast.error("Failed to load evaluations");
      setLoading(false);
      return;
    }

    // Initialize state from fetched data
    const evalState: EvaluationState = {};
    const notesState: AspectNotesState = {};
    
    // First, initialize all possible keys with 0 rating
    ASPECTS_DATA.forEach((aspect) => {
      notesState[aspect.aspect] = "";
      aspect.subAspects.forEach((sub) => {
        evalState[`${aspect.aspect}|${sub.name}`] = { rating: 0 };
      });
    });

    // Then populate with actual data
    (data || []).forEach((eval_: Evaluation) => {
      const key = `${eval_.aspect}|${eval_.sub_aspect}`;
      evalState[key] = { id: eval_.id, rating: eval_.rating };
      if (eval_.notes && !notesState[eval_.aspect]) {
        notesState[eval_.aspect] = eval_.notes;
      }
    });

    setEvaluations(evalState);
    setAspectNotes(notesState);
    setLoading(false);
  };

  const handleRatingChange = (aspectName: string, subAspectName: string, rating: number) => {
    const key = `${aspectName}|${subAspectName}`;
    setEvaluations((prev) => ({
      ...prev,
      [key]: { ...prev[key], rating },
    }));
  };

  const handleAspectNoteChange = (aspectName: string, note: string) => {
    setAspectNotes((prev) => ({
      ...prev,
      [aspectName]: note,
    }));
  };

  const handleSave = async () => {
    if (!period) return;

    setSaving(true);
    try {
      // Delete all existing evaluations for this period
      const { error: deleteError } = await supabase
        .from("student_progress_evaluations")
        .delete()
        .eq("progress_period_id", period.id);

      if (deleteError) throw deleteError;

      // Insert new evaluations
      const evaluationRecords = Object.entries(evaluations)
        .filter(([, value]) => value.rating > 0)
        .map(([key, evalData]) => {
          const [aspect, subAspect] = key.split("|");
          const aspectData = ASPECTS_DATA.find((a) => a.aspect === aspect);
          const subAspectData = aspectData?.subAspects.find((s) => s.name === subAspect);

          return {
            progress_period_id: period.id,
            aspect,
            sub_aspect: subAspect,
            sub_aspect_description: subAspectData?.description || null,
            rating: evalData.rating,
            notes: aspectNotes[aspect] || null,
          };
        });

      if (evaluationRecords.length > 0) {
        const { error: insertError } = await supabase
          .from("student_progress_evaluations")
          .insert(evaluationRecords);

        if (insertError) throw insertError;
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

            {ASPECTS_DATA.map((aspectGroup) => (
              <div key={aspectGroup.aspect} className="space-y-3">
                <h3 className="font-semibold text-base border-b pb-2">{aspectGroup.aspect}</h3>
                
                {aspectGroup.subAspects.map((subAspect) => {
                  const key = `${aspectGroup.aspect}|${subAspect.name}`;
                  const evalData = evaluations[key] || { rating: 0 };

                  return (
                    <div
                      key={subAspect.name}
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
                          rating={evalData.rating}
                          onRatingChange={(rating) => handleRatingChange(aspectGroup.aspect, subAspect.name, rating)}
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="pt-2">
                  <Label className="text-xs text-muted-foreground">Notes for {aspectGroup.aspect}</Label>
                  <Textarea
                    placeholder={`Add notes about ${aspectGroup.aspect.toLowerCase()}...`}
                    value={aspectNotes[aspectGroup.aspect] || ""}
                    onChange={(e) => handleAspectNoteChange(aspectGroup.aspect, e.target.value)}
                    rows={2}
                    className="mt-1 text-sm"
                  />
                </div>
              </div>
            ))}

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
