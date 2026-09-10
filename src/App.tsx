import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Auth from "./pages/Auth";
import Students from "./pages/Students";
import StudentProfile from "./pages/StudentProfile";
import CreateProgressReport from "./pages/CreateProgressReport";
import Progress from "./pages/Progress";
import CreateProgressEvaluation from "./pages/CreateProgressEvaluation";
import EditProgressEvaluation from "./pages/EditProgressEvaluation";
import ManageFMS from "./pages/ManageFMS";
import Rooms from "./pages/Rooms";
import RoomDetail from "./pages/RoomDetail";
import Attendance from "./pages/Attendance";
import Invoices from "./pages/Invoices";
import InvoiceDetail from "./pages/InvoiceDetail";
import CreateInvoice from "./pages/CreateInvoice";
import InvoiceItems from "./pages/InvoiceItems";
import Staff from "./pages/Staff";
import StaffProfile from "./pages/StaffProfile";
import StaffSchedule from "./pages/StaffSchedule";
import Lessons from "./pages/Lessons";
import CreateLesson from "./pages/CreateLesson";
import LessonDetail from "./pages/LessonDetail";
import Objectives from "./pages/Objectives";
import CreateObjective from "./pages/CreateObjective";
import EditObjective from "./pages/EditObjective";
import AIAssistant from "./pages/AIAssistant";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/" element={<Navigate to="/students" replace />} />
            <Route path="/students" element={<ProtectedRoute><Students /></ProtectedRoute>} />
            <Route path="/students/:id" element={<ProtectedRoute><StudentProfile /></ProtectedRoute>} />
            <Route path="/students/:studentId/create-report" element={<ProtectedRoute><CreateProgressReport /></ProtectedRoute>} />
            <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
            <Route path="/progress/create" element={<ProtectedRoute><CreateProgressEvaluation /></ProtectedRoute>} />
            <Route path="/progress/fms" element={<ProtectedRoute><ManageFMS /></ProtectedRoute>} />
            <Route path="/progress/fms/:categoryId" element={<ProtectedRoute><ManageFMS /></ProtectedRoute>} />
            <Route path="/progress/:id/edit" element={<ProtectedRoute><EditProgressEvaluation /></ProtectedRoute>} />
            <Route path="/rooms" element={<ProtectedRoute><Rooms /></ProtectedRoute>} />
            <Route path="/rooms/:id" element={<ProtectedRoute><RoomDetail /></ProtectedRoute>} />
            <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
            <Route path="/invoices" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
            <Route path="/invoices/create" element={<ProtectedRoute><CreateInvoice /></ProtectedRoute>} />
            <Route path="/invoices/:id" element={<ProtectedRoute><InvoiceDetail /></ProtectedRoute>} />
            <Route path="/invoice-items" element={<ProtectedRoute><InvoiceItems /></ProtectedRoute>} />
            <Route path="/staff" element={<ProtectedRoute><Staff /></ProtectedRoute>} />
            <Route path="/staff/:id" element={<ProtectedRoute><StaffProfile /></ProtectedRoute>} />
            <Route path="/staff-schedule" element={<ProtectedRoute><StaffSchedule /></ProtectedRoute>} />
            <Route path="/lessons" element={<ProtectedRoute><Lessons /></ProtectedRoute>} />
            <Route path="/lessons/create" element={<ProtectedRoute><CreateLesson /></ProtectedRoute>} />
            <Route path="/lessons/:id" element={<ProtectedRoute><LessonDetail /></ProtectedRoute>} />
            <Route path="/objectives" element={<ProtectedRoute><Objectives /></ProtectedRoute>} />
            <Route path="/objectives/create" element={<ProtectedRoute><CreateObjective /></ProtectedRoute>} />
            <Route path="/objectives/:id/edit" element={<ProtectedRoute><EditObjective /></ProtectedRoute>} />
            <Route path="/ai-assistant" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
