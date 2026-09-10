import { useState, type ReactNode } from "react";
import { Info, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  convertScoreToStars,
  formatThresholdRange,
  type StarThreshold,
} from "@/lib/fmsAutoConvert";

interface AutoConvertScoreInputProps {
  scoreValue: string;
  onScoreChange?: (score: string, rating: number) => void;
  notesValue: string;
  onNotesChange?: (notes: string) => void;
  rating: number;
  unit: string;
  thresholds: StarThreshold[];
  subAspectName?: string;
  /** Left-side label (name + description). Clicking it also opens the score panel. */
  label: ReactNode;
  /** View-only mode (e.g. Records): dialog opens but fields are not editable */
  readOnly?: boolean;
  /** Optional extra class for the outer row (Records uses padded muted row) */
  className?: string;
}

export function AutoConvertScoreInput({
  scoreValue,
  onScoreChange,
  notesValue,
  onNotesChange,
  rating,
  unit,
  thresholds,
  subAspectName,
  label,
  readOnly = false,
  className,
}: AutoConvertScoreInputProps) {
  const [open, setOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const unitLabel = unit || "unit";
  const activeThresholds = thresholds.filter((t) => t.min !== null || t.max !== null);

  const handleChange = (raw: string) => {
    if (readOnly || !onScoreChange) return;
    const trimmed = raw.trim();
    if (!trimmed) {
      onScoreChange(raw, 0);
      return;
    }
    const num = Number(trimmed);
    if (Number.isNaN(num)) {
      onScoreChange(raw, 0);
      return;
    }
    onScoreChange(raw, convertScoreToStars(num, thresholds));
  };

  const scoreNum = scoreValue.trim() === "" ? null : Number(scoreValue);
  const hasUnmatchedScore =
    !readOnly &&
    scoreValue.trim() !== "" &&
    scoreNum !== null &&
    !Number.isNaN(scoreNum) &&
    rating === 0;

  const openDialog = () => setOpen(true);

  return (
    <>
      <div
        className={cn(
          "flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",
          className
        )}
      >
        <button
          type="button"
          className="flex-1 min-w-0 text-left rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={openDialog}
        >
          {label}
        </button>
        <div className="flex gap-1 shrink-0">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              className="p-0.5 transition-colors"
              onClick={openDialog}
              aria-label={
                subAspectName
                  ? `${readOnly ? "Lihat" : "Buka"} skor auto-convert untuk ${subAspectName}`
                  : `${readOnly ? "Lihat" : "Buka"} skor auto-convert`
              }
            >
              <Star
                className={cn(
                  "h-5 w-5 transition-colors",
                  star <= rating
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-muted-foreground/30"
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{subAspectName || "Auto convert skor"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs">Skor</Label>
                <Input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={scoreValue}
                  onChange={(e) => handleChange(e.target.value)}
                  placeholder={readOnly ? "Tidak ada skor" : "Masukkan skor"}
                  className="h-9"
                  autoFocus={!readOnly}
                  readOnly={readOnly}
                  disabled={readOnly}
                />
              </div>
              <span className="text-sm text-muted-foreground pb-2 whitespace-nowrap min-w-[2.75rem]">
                {unitLabel}
              </span>
              <Popover open={infoOpen} onOpenChange={setInfoOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    aria-label="Lihat panduan skoring"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 p-3 space-y-2 z-[60]">
                  <p className="text-sm font-medium">Panduan skoring</p>
                  <p className="text-xs text-muted-foreground">
                    Range skor ({unitLabel}) → bintang:
                  </p>
                  <div className="space-y-1.5">
                    {activeThresholds.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Belum ada range yang diset.</p>
                    ) : (
                      activeThresholds.map((t) => (
                        <div
                          key={t.star}
                          className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2 py-1.5"
                        >
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }, (_, i) => (
                              <Star
                                key={i}
                                className={cn(
                                  "h-3 w-3",
                                  i < t.star
                                    ? "fill-yellow-400 text-yellow-400"
                                    : "text-muted-foreground/30"
                                )}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-medium tabular-nums">
                            {formatThresholdRange(t, unitLabel)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={cn(
                      "h-5 w-5",
                      star <= rating
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground/30"
                    )}
                  />
                ))}
              </div>
              {hasUnmatchedScore && (
                <span className="text-xs text-amber-600">Skor tidak cocok range</span>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Notes sub-aspect</Label>
              {readOnly ? (
                <p className="text-sm bg-muted/30 p-3 rounded min-h-[5rem] whitespace-pre-wrap">
                  {notesValue.trim() || "Tidak ada notes"}
                </p>
              ) : (
                <Textarea
                  value={notesValue}
                  onChange={(e) => onNotesChange?.(e.target.value)}
                  placeholder="Observasi / catatan khusus untuk sub-aspect ini..."
                  rows={4}
                  className="text-sm resize-none"
                />
              )}
            </div>

            <div className="flex justify-end">
              <Button type="button" variant={readOnly ? "outline" : "default"} onClick={() => setOpen(false)}>
                {readOnly ? "Close" : "Selesai"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
