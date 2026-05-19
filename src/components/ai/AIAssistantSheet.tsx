import { Sparkles, X } from "lucide-react";
import { createContext, useContext, useState, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AIAssistantPanel } from "./AIAssistantPanel";

interface AIAssistantContextValue {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
}

const AIAssistantContext = createContext<AIAssistantContextValue | null>(null);

export function AIAssistantProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <AIAssistantContext.Provider value={{ open, setOpen, toggle: () => setOpen(!open) }}>
      {children}
    </AIAssistantContext.Provider>
  );
}

export function useAIAssistant() {
  const ctx = useContext(AIAssistantContext);
  if (!ctx) throw new Error("useAIAssistant must be inside AIAssistantProvider");
  return ctx;
}

export function AIAssistantTriggerButton() {
  const { toggle } = useAIAssistant();
  return (
    <Button
      size="sm"
      onClick={toggle}
      className="bg-blue-600 text-white hover:bg-blue-700 h-8"
    >
      <Sparkles className="h-4 w-4 mr-1.5" />
      Step AI
    </Button>
  );
}

export function AIAssistantSidebar() {
  const { open, setOpen } = useAIAssistant();
  if (!open) return null;
  return (
    <aside className="hidden md:flex w-80 lg:w-96 shrink-0 border-l bg-background flex-col h-screen sticky top-0">
      <div className="flex items-center justify-between px-3 h-14 border-b shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-semibold">Step AI</span>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setOpen(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex-1 min-h-0 px-3 pb-3 pt-2 flex flex-col">
        <AIAssistantPanel hideHeader />
      </div>
    </aside>
  );
}
