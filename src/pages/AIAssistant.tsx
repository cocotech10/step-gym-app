import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Download, Loader2, RefreshCw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Navigate } from "react-router-dom";

interface PdfAttachment {
  filename: string;
  base64: string;
  title: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  pdfs?: PdfAttachment[];
}

const SUGGESTIONS = [
  "Berapa total siswa aktif per room?",
  "Ringkasan kehadiran minggu ini",
  "Daftar invoice yang belum lunas",
  "Laporan PDF kehadiran minggu ini",
];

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

export default function AIAssistant() {
  const { staffInfo } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (!sending) textareaRef.current?.focus();
  }, [sending]);

  if (!staffInfo) return null;
  if (!["super_admin", "administrator"].includes(staffInfo.role)) {
    return <Navigate to="/students" replace />;
  }

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending) return;
    const userMsg: ChatMessage = { role: "user", content };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { messages: nextMessages.map((m) => ({ role: m.role, content: m.content })) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const pdfs = (data?.pdfs ?? []) as PdfAttachment[];
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data?.reply ?? "",
          pdfs: pdfs.length ? pdfs : undefined,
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

  const reset = () => {
    if (sending) return;
    setMessages([]);
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto h-[calc(100vh-7rem)] flex flex-col bg-background border rounded-xl overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-blue-600" />
            <h1 className="text-base font-semibold">AI Assistant</h1>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            disabled={sending || messages.length === 0}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            New
          </Button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center pt-8">
              <Sparkles className="h-10 w-10 text-blue-600 mx-auto mb-3" />
              <h3 className="text-base font-semibold mb-1">Halo, ada yang bisa saya bantu?</h3>
              <p className="text-sm text-muted-foreground mb-6">
                Tanyakan analisis data atau minta laporan PDF.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl mx-auto">
                {SUGGESTIONS.map((s) => (
                  <Card
                    key={s}
                    onClick={() => send(s)}
                    className="p-3 text-left text-sm cursor-pointer hover:bg-accent transition-colors"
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
                <div className="max-w-[85%] rounded-2xl bg-primary text-primary-foreground px-4 py-2 text-sm whitespace-pre-wrap break-words">
                  {m.content}
                </div>
              ) : (
                <div className="max-w-full bg-muted/60 rounded-2xl px-4 py-3">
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
                      className="mt-2 mr-2 h-8 text-xs"
                      onClick={() => downloadPdf(pdf)}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      {pdf.filename}
                    </Button>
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

        <div className="border-t p-3">
          <div className="relative max-w-3xl mx-auto">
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
              className="resize-none pr-12 text-sm min-h-0"
              disabled={sending}
            />
            <Button
              size="icon"
              className="absolute right-2 bottom-2 h-8 w-8"
              onClick={() => send(input)}
              disabled={sending || !input.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
