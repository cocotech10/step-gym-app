import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentInfoSection } from "@/components/students/profile/StudentInfoSection";
import { HealthInfoSection } from "@/components/students/profile/HealthInfoSection";
import { ParentDetailsSection } from "@/components/students/profile/ParentDetailsSection";
import { BodyMeasurementSection } from "@/components/students/profile/BodyMeasurementSection";
import { StudentAttendanceTab } from "@/components/students/profile/StudentAttendanceTab";
import { StudentBillingTab } from "@/components/students/profile/StudentBillingTab";
import { StudentProgressTab } from "@/components/students/profile/StudentProgressTab";
import { supabase } from "@/integrations/supabase/client";
import { Student, Room } from "@/types/database";

export default function StudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [student, setStudent] = useState<Student | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStudent = async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from("students")
      .select(`*, room:rooms(*)`)
      .eq("id", id)
      .maybeSingle();
    
    if (!error && data) {
      setStudent(data as Student);
    }
    setLoading(false);
  };

  const fetchRooms = async () => {
    const { data } = await supabase.from("rooms").select("*").order("name");
    if (data) setRooms(data as Room[]);
  };

  useEffect(() => {
    fetchStudent();
    fetchRooms();
  }, [id]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!student) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Student not found</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex items-center gap-3 md:gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/students")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg md:text-2xl font-bold truncate">{student.student_name}</h1>
            {student.preferred_name && (
              <p className="text-sm text-muted-foreground">"{student.preferred_name}"</p>
            )}
          </div>
        </div>

        <Tabs defaultValue="profile" className="space-y-4 md:space-y-6">
          <div className="overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
            <TabsList className="inline-flex w-max md:w-auto">
              <TabsTrigger value="profile" className="text-xs md:text-sm px-2 md:px-3">Profile</TabsTrigger>
              <TabsTrigger value="body-measurement" className="text-xs md:text-sm px-2 md:px-3">Measurement</TabsTrigger>
              <TabsTrigger value="attendance" className="text-xs md:text-sm px-2 md:px-3">Attendance</TabsTrigger>
              <TabsTrigger value="billing" className="text-xs md:text-sm px-2 md:px-3">Billing</TabsTrigger>
              <TabsTrigger value="progress" className="text-xs md:text-sm px-2 md:px-3">Records</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="profile" className="space-y-6">
            <StudentInfoSection student={student} rooms={rooms} onUpdate={fetchStudent} />
            <HealthInfoSection studentId={student.id} />
            <ParentDetailsSection studentId={student.id} />
          </TabsContent>

          <TabsContent value="body-measurement">
            <BodyMeasurementSection 
              studentId={student.id} 
              dateOfBirth={student.date_of_birth}
              gender={student.gender}
            />
          </TabsContent>

          <TabsContent value="attendance">
            <StudentAttendanceTab studentId={student.id} />
          </TabsContent>

          <TabsContent value="billing">
            <StudentBillingTab studentId={student.id} studentName={student.student_name} />
          </TabsContent>

          <TabsContent value="progress">
            <StudentProgressTab studentId={student.id} studentName={student.student_name} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
