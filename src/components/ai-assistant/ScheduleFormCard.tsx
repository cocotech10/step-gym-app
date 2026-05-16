import { useState } from "react";
import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface FormOption {
  value: string;
  label: string;
}

export interface FormQuestion {
  id: string;
  label: string;
  type: "single_choice" | "multi_choice" | "text";
  required?: boolean;
  options?: FormOption[];
  allowOther?: boolean;
  otherPlaceholder?: string;
  placeholder?: string;
}

export interface ScheduleForm {
  id: string;
  title: string;
  questions: FormQuestion[];
}

export interface FormAnswer {
  questionId: string;
  label: string;
  value: string | string[];
  displayValue: string;
}

interface Props {
  form: ScheduleForm;
  submitted?: boolean;
  onSubmit: (answers: FormAnswer[]) => void;
}

export function ScheduleFormCard({ form, submitted, onSubmit }: Props) {
  const [idx, setIdx] = useState(0);
  // store per-question: chosen value(s) and free-text "other"
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [others, setOthers] = useState<Record<string, string>>({});

  const total = form.questions.length;
  const q = form.questions[idx];

  const getAnswer = (qq: FormQuestion): string | string[] | undefined => {
    const v = values[qq.id];
    if (qq.type === "text") return others[qq.id] ?? "";
    if (v === "__OTHER__") return others[qq.id] || undefined;
    if (Array.isArray(v) && v.includes("__OTHER__")) {
      const rest = v.filter((x) => x !== "__OTHER__");
      return others[qq.id] ? [...rest, others[qq.id]] : rest;
    }
    return v;
  };

  const isAnswered = (qq: FormQuestion): boolean => {
    if (!qq.required) return true;
    const a = getAnswer(qq);
    if (a === undefined || a === "") return false;
    if (Array.isArray(a) && a.length === 0) return false;
    return true;
  };

  const allAnswered = form.questions.every(isAnswered);

  const toggleSingle = (val: string) => {
    setValues((p) => ({ ...p, [q.id]: val }));
  };
  const toggleMulti = (val: string) => {
    setValues((p) => {
      const cur = (p[q.id] as string[]) ?? [];
      return {
        ...p,
        [q.id]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val],
      };
    });
  };

  const handleSubmit = () => {
    const answers: FormAnswer[] = form.questions.map((qq) => {
      const a = getAnswer(qq);
      const display = Array.isArray(a) ? a.join(", ") : (a ?? "") + "";
      return {
        questionId: qq.id,
        label: qq.label,
        value: a ?? "",
        displayValue: display || "(kosong)",
      };
    });
    onSubmit(answers);
  };

  return (
    <Card className="mt-2 p-3 border-primary/30 bg-primary/5">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold">{form.title}</p>
        <span className="text-[10px] text-muted-foreground">
          {idx + 1} / {total}
        </span>
      </div>

      {/* Slide */}
      <div className="min-h-[140px]">
        <p className="text-xs font-medium mb-2">
          {q.label}
          {q.required && <span className="text-destructive ml-0.5">*</span>}
        </p>

        {q.type === "text" && (
          <Textarea
            value={others[q.id] ?? ""}
            onChange={(e) => setOthers((p) => ({ ...p, [q.id]: e.target.value }))}
            placeholder={q.placeholder}
            rows={3}
            disabled={submitted}
            className="text-xs"
          />
        )}

        {(q.type === "single_choice" || q.type === "multi_choice") && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {q.options?.map((opt) => {
                const selected =
                  q.type === "single_choice"
                    ? values[q.id] === opt.value
                    : ((values[q.id] as string[]) ?? []).includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={submitted}
                    onClick={() =>
                      q.type === "single_choice"
                        ? toggleSingle(opt.value)
                        : toggleMulti(opt.value)
                    }
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] border transition-colors",
                      selected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-border hover:bg-accent"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {q.allowOther && (
                <button
                  type="button"
                  disabled={submitted}
                  onClick={() =>
                    q.type === "single_choice"
                      ? toggleSingle("__OTHER__")
                      : toggleMulti("__OTHER__")
                  }
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] border transition-colors",
                    (q.type === "single_choice"
                      ? values[q.id] === "__OTHER__"
                      : ((values[q.id] as string[]) ?? []).includes("__OTHER__"))
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border hover:bg-accent"
                  )}
                >
                  Lainnya…
                </button>
              )}
            </div>
            {q.allowOther &&
              (q.type === "single_choice"
                ? values[q.id] === "__OTHER__"
                : ((values[q.id] as string[]) ?? []).includes("__OTHER__")) && (
                <Input
                  className="mt-2 h-7 text-xs"
                  placeholder={q.otherPlaceholder ?? "Tulis sendiri…"}
                  value={others[q.id] ?? ""}
                  disabled={submitted}
                  onChange={(e) =>
                    setOthers((p) => ({ ...p, [q.id]: e.target.value }))
                  }
                />
              )}
          </>
        )}
      </div>

      {/* Pagination dots */}
      <div className="flex justify-center gap-1 my-2">
        {form.questions.map((_, i) => (
          <button
            key={i}
            type="button"
            disabled={submitted}
            onClick={() => setIdx(i)}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === idx ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/30"
            )}
            aria-label={`Slide ${i + 1}`}
          />
        ))}
      </div>

      {/* Nav + submit */}
      <div className="flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 text-[11px]"
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0 || submitted}
        >
          <ChevronLeft className="h-3 w-3" />
        </Button>

        {idx < total - 1 ? (
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[11px]"
            onClick={() => setIdx((i) => Math.min(total - 1, i + 1))}
            disabled={submitted}
          >
            Lanjut <ChevronRight className="h-3 w-3 ml-1" />
          </Button>
        ) : (
          <Button
            size="sm"
            className="h-7 px-3 text-[11px]"
            onClick={handleSubmit}
            disabled={submitted || !allAnswered}
          >
            <Check className="h-3 w-3 mr-1" />
            {submitted ? "Terkirim" : "Konfirmasi & Kirim"}
          </Button>
        )}
      </div>
    </Card>
  );
}
