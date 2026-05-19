import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { AIAssistantPanel } from "./AIAssistantPanel";

export function AIAssistantSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          size="sm"
          className="bg-blue-600 text-white hover:bg-blue-700 h-8"
        >
          <Sparkles className="h-4 w-4 mr-1.5" />
          Step AI
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md md:max-w-lg flex flex-col p-4"
      >
        <SheetTitle className="sr-only">Step AI Assistant</SheetTitle>
        <AIAssistantPanel />
      </SheetContent>
    </Sheet>
  );
}
