import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Download, Loader2, RefreshCw, X, MessageCircle, Check, XCircle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ScheduleFormCard, ScheduleForm, FormAnswer } from "./ScheduleFormCard";

interface PdfAttachment {
  filename: string;
  base64: string;
  title: string;
}

interface ProposalChange {
  type: "assign_staff_schedule" | "unassign_staff_schedule" | "assign_room_lesson" | "unassign_room_lesson";
  staff_id?: string;
  staff_name?: string;
  day_of_week?: number;
  start_time?: string;
  end_time?: string;
  class_category?: string;
  month?: number;
  year?: number;
  room_lesson_id?: string;
  previous_staff_name?: string;
  label?: string;
}

interface Proposal {
  id: string;
  summary: string;
  changes: ProposalChange[];
  status?: "pending" | "applied" | "discarded";
}

interface FormState extends ScheduleForm {
  status?: "pending" | "submitted";
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  pdfs?: PdfAttachment[];
  proposals?: Proposal[];
  forms?: FormState[];
}

const SUGGESTIONS = [
  "Berapa total siswa aktif per room?",
  "Cek konflik jadwal staff bulan ini",
  "Bantu jadwalkan teacher untuk bulan ini",
  "Laporan PDF kehadiran minggu ini",
];

const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describeChange(c: ProposalChange): string {
  const time = c.start_time && c.end_time ? `${c.start_time.slice(0, 5)}–${c.end_time.slice(0, 5)}` : "";
  switch (c.type) {
    case "assign_staff_schedule":
      return `Assign ${c.staff_name ?? "staff"} → ${DAY_NAMES[c.day_of_week ?? 0]} ${time} ${c.class_category ?? ""} (${c.month}/${c.year})`;
    case "unassign_staff_schedule":
      return `Unassign ${c.staff_name ?? "staff"} from ${DAY_NAMES[c.day_of_week ?? 0]} ${time} ${c.class_category ?? ""} (${c.month}/${c.year})`;
    case "assign_room_lesson":
      return `Set teacher → ${c.staff_name ?? "staff"} for ${c.label ?? "lesson"}${c.previous_staff_name ? ` (was ${c.previous_staff_name})` : ""}`;
    case "unassign_room_lesson":
      return `Remove teacher from ${c.label ?? "lesson"}`;
  }
}

function downloadPdf(pdf: PdfAttachment) {
  const bin = atob(pdf.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = pdf.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function FloatingAIAssistant() {
  const { staffInfo } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending, open]);

  useEffect(() => {
    if (open && !sending) textareaRef.current?.focus();
  }, [open, sending]);

  if (!staffInfo || !["super_admin", "administrator"].includes(staffInfo.role)) {
    return null;
  }

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending) return;
    const userMsg: ChatMessage = { role: "user", content };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    await invokeWith(nextMessages);
  };

  const invokeWith = async (history: ChatMessage[]) => {
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { messages: history.map((m) => ({ role: m.role, content: m.content })) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const pdfs = (data?.pdfs ?? []) as PdfAttachment[];
      const proposals = (data?.proposals ?? []) as Proposal[];
      const forms = (data?.forms ?? []) as ScheduleForm[];
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data?.reply ?? "",
          pdfs: pdfs.length ? pdfs : undefined,
          proposals: proposals.length ? proposals.map((p) => ({ ...p, status: "pending" as const })) : undefined,
          forms: forms.length ? forms.map((f) => ({ ...f, status: "pending" as const })) : undefined,
        },
      ]);
      pdfs.forEach(downloadPdf);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal memanggil assistant";
      toast.error(msg);
      setMessages((prev) => [...prev, { role: "assistant", content: `⚠️ ${msg}` }]);
    } finally {
      setSending(false);
    }
  };

  const submitForm = async (msgIdx: number, formId: string, answers: FormAnswer[]) => {
    // Mark form as submitted
    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIdx
          ? { ...m, forms: m.forms?.map((f) => (f.id === formId ? { ...f, status: "submitted" as const } : f)) }
          : m
      )
    );
    const summary =
      "[SCHEDULE FORM SUBMITTED]\n" +
      answers.map((a) => `- ${a.label} → ${a.displayValue}`).join("\n") +
      "\n\nSilakan lanjutkan: cek availability via tools, lalu propose_changes.";
    const userMsg: ChatMessage = { role: "user", content: summary };
    const nextMessages = [...messages, userMsg];
    // Need fresh state including the marked-as-submitted form
    setMessages((prev) => [...prev, userMsg]);
    await invokeWith([...nextMessages]);
  };

  const applyProposal = async (msgIdx: number, proposal: Proposal) => {
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { action: "apply", proposal },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const applied = data?.applied ?? 0;
      const total = data?.total ?? 0;
      if (applied === total) {
        toast.success(`Applied ${applied} change${applied !== 1 ? "s" : ""}`);
      } else {
        toast.warning(`Applied ${applied}/${total} changes`);
      }
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx
            ? {
                ...m,
                proposals: m.proposals?.map((p) =>
                  p.id === proposal.id ? { ...p, status: "applied" as const } : p
                ),
              }
            : m
        )
      );
      window.dispatchEvent(new CustomEvent("schedule:refresh"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal menerapkan perubahan";
      toast.error(msg);
    }
  };

  const discardProposal = (msgIdx: number, proposalId: string) => {
    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIdx
          ? {
              ...m,
              proposals: m.proposals?.map((p) =>
                p.id === proposalId ? { ...p, status: "discarded" as const } : p
              ),
            }
          : m
      )
    );
  };

  const reset = () => {
    if (sending) return;
    setMessages([]);
  };

  return (
    <>
      {/* Floating Toggle Button */}
      <Button
        onClick={() => setOpen((v) => !v)}
        size="icon"
        className={cn(
          "fixed bottom-5 right-5 z-50 h-12 w-12 rounded-full shadow-lg transition-transform",
          "hover:scale-105"
        )}
        aria-label={open ? "Close AI Assistant" : "Open AI Assistant"}
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </Button>

      {/* Chat Panel */}
      {open && (
        <div
          className={cn(
            "fixed z-40 bg-background border shadow-2xl rounded-xl overflow-hidden flex flex-col",
            "bottom-20 right-5",
            "w-[calc(100vw-2.5rem)] sm:w-[400px]",
            "h-[calc(100vh-7rem)] sm:h-[600px] max-h-[80vh]"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-background">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">AI Assistant</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={reset}
              disabled={sending || messages.length === 0}
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              New
            </Button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center pt-4">
                <Sparkles className="h-8 w-8 text-primary mx-auto mb-2" />
                <h3 className="text-sm font-semibold mb-1">Halo, ada yang bisa saya bantu?</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Tanyakan analisis data atau minta laporan PDF.
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <Card
                      key={s}
                      onClick={() => send(s)}
                      className="p-2 text-left text-xs cursor-pointer hover:bg-accent transition-colors"
                    >
                      {s}
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                {m.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl bg-primary text-primary-foreground px-3 py-2 text-sm whitespace-pre-wrap break-words">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-full bg-muted/60 rounded-2xl px-3 py-2">
                    {m.content && (
                      <div className="prose prose-sm dark:prose-invert max-w-none text-sm prose-table:my-2 prose-table:text-xs prose-th:px-2 prose-td:px-2 prose-th:py-1 prose-td:py-1 prose-headings:mt-2 prose-headings:text-sm prose-p:my-1.5 prose-pre:text-xs">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {m.content}
                        </ReactMarkdown>
                      </div>
                    )}
                    {m.pdfs?.map((pdf) => (
                      <Button
                        key={pdf.filename}
                        variant="outline"
                        size="sm"
                        className="mt-2 mr-2 h-7 text-xs"
                        onClick={() => downloadPdf(pdf)}
                      >
                        <Download className="h-3 w-3 mr-1" />
                        {pdf.filename}
                      </Button>
                    ))}
                    {m.forms?.map((f) => (
                      <ScheduleFormCard
                        key={f.id}
                        form={f}
                        submitted={f.status === "submitted"}
                        onSubmit={(answers) => submitForm(i, f.id, answers)}
                      />
                    ))}
                    {m.proposals?.map((p) => (
                      <Card key={p.id} className="mt-2 p-2.5 border-primary/30 bg-primary/5">
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <p className="text-xs font-medium flex-1">{p.summary}</p>
                          {p.status === "applied" && (
                            <span className="text-[10px] text-emerald-600 font-medium">✓ Applied</span>
                          )}
                          {p.status === "discarded" && (
                            <span className="text-[10px] text-muted-foreground">Discarded</span>
                          )}
                        </div>
                        <ul className="space-y-0.5 mb-2">
                          {p.changes.map((c, idx) => (
                            <li key={idx} className="text-[11px] text-muted-foreground">
                              • {describeChange(c)}
                            </li>
                          ))}
                        </ul>
                        {(!p.status || p.status === "pending") && (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              className="h-6 text-[11px] px-2"
                              onClick={() => applyProposal(i, p)}
                            >
                              <Check className="h-3 w-3 mr-1" />
                              Apply
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 text-[11px] px-2"
                              onClick={() => discardProposal(i, p.id)}
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              Discard
                            </Button>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Thinking...
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t p-2 bg-background">
            <div className="relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Tanyakan sesuatu..."
                rows={2}
                className="resize-none pr-10 text-sm min-h-0"
                disabled={sending}
              />
              <Button
                size="icon"
                className="absolute right-1.5 bottom-1.5 h-7 w-7"
                onClick={() => send(input)}
                disabled={sending || !input.trim()}
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
