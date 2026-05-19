import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import {
  AIAssistantProvider,
  AIAssistantSidebar,
  AIAssistantTriggerButton,
} from "@/components/ai/AIAssistantSheet";
import { useAuth } from "@/contexts/AuthContext";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { staffInfo } = useAuth();
  const canUseAI =
    staffInfo && ["super_admin", "administrator"].includes(staffInfo.role);
  return (
    <SidebarProvider>
      <AIAssistantProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <main className="flex-1 flex flex-col min-w-0">
            <header className="h-14 border-b flex items-center justify-between px-3 md:px-4 bg-background shrink-0">
              <SidebarTrigger />
              {canUseAI && <AIAssistantTriggerButton />}
            </header>
            <div className="flex-1 p-3 md:p-6 overflow-auto bg-muted/30">
              {children}
            </div>
          </main>
          {canUseAI && <AIAssistantSidebar />}
        </div>
      </AIAssistantProvider>
    </SidebarProvider>
  );
}
