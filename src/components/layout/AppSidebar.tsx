import { 
  Users, 
  DoorOpen, 
  CalendarDays, 
  Receipt, 
  Package,
  ChevronDown,
  UserCog,
  BookOpen,
  ClipboardList,
  Target,
  LogOut,
  CalendarClock,
  Sparkles

} from "lucide-react";
import logoStep from "@/assets/logo_step.png";
import { useAuth } from "@/contexts/AuthContext";
import { NavLink, useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const studentMenuItems = [
  { title: "Students", url: "/students", icon: Users },
  { title: "Progress", url: "/progress", icon: ClipboardList },
  { title: "Rooms", url: "/rooms", icon: DoorOpen },
  { title: "Attendance", url: "/attendance", icon: CalendarDays },
  { title: "Lessons", url: "/lessons", icon: BookOpen },
];

const billingMenuItems = [
  { title: "Invoices", url: "/invoices", icon: Receipt },
  { title: "Invoice Items", url: "/invoice-items", icon: Package },
];

const staffMenuItems = [
  { title: "Staff", url: "/staff", icon: UserCog },
  { title: "Schedule", url: "/staff-schedule", icon: CalendarClock },
];

const libraryMenuItems = [
  { title: "Objectives", url: "/objectives", icon: Target },
];

export function AppSidebar() {
  const location = useLocation();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { signOut, staffInfo } = useAuth();

  const isActive = (url: string) => location.pathname === url || (location.pathname.startsWith(url + "/"));
  const isStudentMenuActive = studentMenuItems.some(item => isActive(item.url));
  const isBillingMenuActive = billingMenuItems.some(item => isActive(item.url));
  const isStaffMenuActive = staffMenuItems.some(item => isActive(item.url));
  const isLibraryMenuActive = libraryMenuItems.some(item => isActive(item.url));

  return (
    <Sidebar collapsible="icon">
      <SidebarContent className="pt-4">
        <div className={`px-4 py-2 mb-4 flex justify-center ${collapsed ? "hidden" : ""}`}>
          <img src={logoStep} alt="Step Gym" className="h-12 w-auto" />
        </div>

        {/* AI Assistant - admin only, top of menu */}
        {staffInfo && ["super_admin", "administrator"].includes(staffInfo.role) && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive("/ai-assistant")}
                    className="bg-blue-600 text-white hover:bg-blue-700 hover:text-white data-[active=true]:bg-blue-700 data-[active=true]:text-white"
                  >
                    <NavLink to="/ai-assistant">
                      <Sparkles className="h-4 w-4" />
                      <span>AI Assistant</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <Collapsible defaultOpen={isStudentMenuActive || (!isBillingMenuActive && !isStaffMenuActive)}>
            <CollapsibleTrigger asChild>
              <SidebarGroupLabel className="cursor-pointer hover:bg-sidebar-accent rounded-md px-2 py-1.5 flex items-center justify-between">
                <span>Student Menu</span>
                <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {studentMenuItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </Collapsible>
        </SidebarGroup>

        <SidebarGroup>
          <Collapsible defaultOpen={isBillingMenuActive}>
            <CollapsibleTrigger asChild>
              <SidebarGroupLabel className="cursor-pointer hover:bg-sidebar-accent rounded-md px-2 py-1.5 flex items-center justify-between">
                <span>Billing Menu</span>
                <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {billingMenuItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </Collapsible>
        </SidebarGroup>

        <SidebarGroup>
          <Collapsible defaultOpen={isStaffMenuActive}>
            <CollapsibleTrigger asChild>
              <SidebarGroupLabel className="cursor-pointer hover:bg-sidebar-accent rounded-md px-2 py-1.5 flex items-center justify-between">
                <span>Staff Menu</span>
                <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {staffMenuItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </Collapsible>
        </SidebarGroup>

        <SidebarGroup>
          <Collapsible defaultOpen={isLibraryMenuActive}>
            <CollapsibleTrigger asChild>
              <SidebarGroupLabel className="cursor-pointer hover:bg-sidebar-accent rounded-md px-2 py-1.5 flex items-center justify-between">
                <span>Library Menu</span>
                <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {libraryMenuItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </Collapsible>
        </SidebarGroup>

        {/* AI Assistant - admin only */}
        {staffInfo && ["super_admin", "administrator"].includes(staffInfo.role) && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={() => window.dispatchEvent(new Event("toggle-ai-assistant"))}
                    className="bg-blue-600 text-white hover:bg-blue-700 hover:text-white focus-visible:ring-blue-500 data-[active=true]:bg-blue-700"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>AI Assistant</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* User section at bottom */}
        <div className="mt-auto border-t pt-4 px-2">
          {!collapsed && staffInfo && (
            <div className="px-2 py-2 mb-2">
              <p className="text-sm font-medium truncate">{staffInfo.name}</p>
              <p className="text-xs text-muted-foreground capitalize">{staffInfo.role}</p>
            </div>
          )}
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={signOut} className="text-destructive hover:text-destructive hover:bg-destructive/10">
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
