import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Students from "./pages/Students";
import StudentProfile from "./pages/StudentProfile";
import CreateProgressReport from "./pages/CreateProgressReport";
import Progress from "./pages/Progress";
import CreateProgressEvaluation from "./pages/CreateProgressEvaluation";
import EditProgressEvaluation from "./pages/EditProgressEvaluation";
import Rooms from "./pages/Rooms";
import RoomDetail from "./pages/RoomDetail";
import Attendance from "./pages/Attendance";
import Invoices from "./pages/Invoices";
import InvoiceDetail from "./pages/InvoiceDetail";
import CreateInvoice from "./pages/CreateInvoice";
import InvoiceItems from "./pages/InvoiceItems";
import Staff from "./pages/Staff";
import StaffProfile from "./pages/StaffProfile";
import Lessons from "./pages/Lessons";
import CreateLesson from "./pages/CreateLesson";
import LessonDetail from "./pages/LessonDetail";
import Objectives from "./pages/Objectives";
import CreateObjective from "./pages/CreateObjective";
import EditObjective from "./pages/EditObjective";
import Activities from "./pages/Activities";
import CreateActivity from "./pages/CreateActivity";
import EditActivity from "./pages/EditActivity";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/students" replace />} />
          <Route path="/students" element={<Students />} />
          <Route path="/students/:id" element={<StudentProfile />} />
          <Route path="/students/:studentId/create-report" element={<CreateProgressReport />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/progress/create" element={<CreateProgressEvaluation />} />
          <Route path="/progress/:id/edit" element={<EditProgressEvaluation />} />
          <Route path="/rooms" element={<Rooms />} />
          <Route path="/rooms/:id" element={<RoomDetail />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/create" element={<CreateInvoice />} />
          <Route path="/invoices/:id" element={<InvoiceDetail />} />
          <Route path="/invoice-items" element={<InvoiceItems />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/staff/:id" element={<StaffProfile />} />
          <Route path="/lessons" element={<Lessons />} />
          <Route path="/lessons/create" element={<CreateLesson />} />
          <Route path="/lessons/:id" element={<LessonDetail />} />
          <Route path="/objectives" element={<Objectives />} />
          <Route path="/objectives/create" element={<CreateObjective />} />
          <Route path="/objectives/:id/edit" element={<EditObjective />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/activities/create" element={<CreateActivity />} />
          <Route path="/activities/:id/edit" element={<EditActivity />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
