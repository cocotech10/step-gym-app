import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentInfoSection } from "@/components/students/profile/StudentInfoSection";
import { StudentProfilePicture } from "@/components/students/profile/StudentProfilePicture";
import { HealthInfoSection } from "@/components/students/profile/HealthInfoSection";
import { ParentDetailsSection } from "@/components/students/profile/ParentDetailsSection";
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
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/students")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{student.student_name}</h1>
            {student.preferred_name && (
              <p className="text-muted-foreground">"{student.preferred_name}"</p>
            )}
          </div>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList>
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
            <TabsTrigger value="progress">Progress</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            <div className="flex flex-col md:flex-row gap-6">
              <StudentProfilePicture
                studentId={student.id}
                studentName={student.student_name}
                photoUrl={student.photo_url}
                onUpdate={fetchStudent}
              />
              <div className="flex-1">
                <StudentInfoSection student={student} rooms={rooms} onUpdate={fetchStudent} />
              </div>
            </div>
            <HealthInfoSection studentId={student.id} />
            <ParentDetailsSection studentId={student.id} />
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
