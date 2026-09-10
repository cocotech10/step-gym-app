import { useState, useEffect } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { useFMSData } from "@/hooks/useFMSData";
import { AutoConvertScoreInput } from "@/components/progress/AutoConvertScoreInput";

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  created_at: string;
}

interface EvaluationState {
  [categoryKey: string]: {
    ratings: { [key: string]: number };
    rawScores: { [key: string]: string };
    subNotes: { [key: string]: string };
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
  readonly = false,
}: {
  rating: number;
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
  const [additionalNotes, setAdditionalNotes] = useState<string>("");
  const { aspectsData: ASPECTS_DATA, loading: loadingFMS } = useFMSData();

  useEffect(() => {
    if (open && period && !loadingFMS) {
      fetchEvaluations();
    }
  }, [open, period, loadingFMS]);

  const fetchEvaluations = async () => {
    if (!period) return;

    setLoading(true);

    try {
      const evalState: EvaluationState = {};
      ASPECTS_DATA.forEach((aspect) => {
        evalState[aspect.categoryKey] = {
          ratings: {},
          rawScores: {},
          subNotes: {},
          notes: "",
        };
        aspect.subAspects.forEach((sub) => {
          evalState[aspect.categoryKey].ratings[sub.key] = 0;
          evalState[aspect.categoryKey].rawScores[sub.key] = "";
          evalState[aspect.categoryKey].subNotes[sub.key] = "";
        });
      });

      const [ratingsRes, notesRes, periodRes] = await Promise.all([
        supabase
          .from("student_progress_ratings")
          .select("category_key, sub_aspect_key, rating, notes, raw_score")
          .eq("progress_period_id", period.id),
        supabase
          .from("student_progress_category_notes")
          .select("category_key, notes")
          .eq("progress_period_id", period.id),
        supabase
          .from("student_progress_periods")
          .select("additional_notes")
          .eq("id", period.id)
          .maybeSingle(),
      ]);

      setAdditionalNotes(periodRes.data?.additional_notes || "");

      if (ratingsRes.data) {
        for (const row of ratingsRes.data) {
          if (!evalState[row.category_key]) {
            evalState[row.category_key] = {
              ratings: {},
              rawScores: {},
              subNotes: {},
              notes: "",
            };
          }
          evalState[row.category_key].ratings[row.sub_aspect_key] = row.rating;
          if (row.raw_score !== null && row.raw_score !== undefined) {
            evalState[row.category_key].rawScores[row.sub_aspect_key] = String(row.raw_score);
          }
          if (row.notes?.trim()) {
            evalState[row.category_key].subNotes[row.sub_aspect_key] = row.notes;
          }
        }
      }

      if (notesRes.data) {
        for (const row of notesRes.data) {
          if (evalState[row.category_key]) {
            evalState[row.category_key].notes = row.notes || "";
          }
        }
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
            Progress Evaluation: {format(new Date(period.period_start_date), "d MMM yyyy", { locale: idLocale })}
          </DialogTitle>
        </DialogHeader>

        {loading || loadingFMS ? (
          <div className="py-8 text-center text-muted-foreground">Loading evaluations...</div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 1 = Still learning</span>
                <span className="flex items-center gap-0.5">
                  {[1, 2, 3].map((i) => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
                  3 = Developing
                </span>
                <span className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
                  5 = Mastered
                </span>
              </div>
            </div>

            {ASPECTS_DATA.map((aspectGroup) => {
              const evalData = evaluations[aspectGroup.categoryKey];
              const hasAnyRating = evalData && Object.values(evalData.ratings).some((r) => r > 0);
              const hasAnySubNotes =
                evalData && Object.values(evalData.subNotes).some((n) => n.trim());
              if (!hasAnyRating && !evalData?.notes && !hasAnySubNotes) return null;

              return (
                <div key={aspectGroup.categoryKey} className="space-y-3">
                  <h3 className="font-semibold text-base border-b pb-2">{aspectGroup.aspect}</h3>

                  {aspectGroup.subAspects.map((subAspect) => {
                    const rating = evalData?.ratings?.[subAspect.key] || 0;
                    const label = (
                      <>
                        <p className="font-medium text-sm">{subAspect.name}</p>
                        {subAspect.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {subAspect.description}
                          </p>
                        )}
                      </>
                    );

                    if (subAspect.autoConvert) {
                      return (
                        <AutoConvertScoreInput
                          key={subAspect.key}
                          readOnly
                          className="p-3 rounded-lg bg-muted/50"
                          label={label}
                          subAspectName={subAspect.name}
                          scoreValue={evalData?.rawScores?.[subAspect.key] || ""}
                          notesValue={evalData?.subNotes?.[subAspect.key] || ""}
                          rating={rating}
                          unit={subAspect.scoreUnit || "unit"}
                          thresholds={subAspect.starThresholds}
                        />
                      );
                    }

                    return (
                      <div
                        key={subAspect.key}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex-1 min-w-0">{label}</div>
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

            {additionalNotes && (
              <div className="space-y-2 pt-4 border-t">
                <h3 className="font-semibold text-base">Additional Notes</h3>
                <p className="text-sm bg-muted/30 p-3 rounded whitespace-pre-wrap">{additionalNotes}</p>
              </div>
            )}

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
