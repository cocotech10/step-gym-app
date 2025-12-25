import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatusCard } from "@/components/students/StatusCard";
import { StudentTable } from "@/components/students/StudentTable";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { supabase } from "@/integrations/supabase/client";
import { Student, Room } from "@/types/database";

export default function Students() {
  const [students, setStudents] = useState<Student[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const fetchStudents = async () => {
    setLoading(true);
    let query = supabase
      .from("students")
      .select(`*, room:rooms(*)`)
      .order("created_at", { ascending: false });

    if (searchQuery) {
      query = query.or(`student_name.ilike.%${searchQuery}%,preferred_name.ilike.%${searchQuery}%,admission_number.ilike.%${searchQuery}%`);
    }

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }

    const { data, error } = await query;
    if (!error && data) {
      setStudents(data as Student[]);
    }
    setLoading(false);
  };

  const fetchRooms = async () => {
    const { data } = await supabase.from("rooms").select("*").order("name");
    if (data) setRooms(data as Room[]);
  };

  useEffect(() => {
    fetchStudents();
    fetchRooms();
  }, [searchQuery, statusFilter]);

  const statusCounts = {
    active: students.filter(s => statusFilter === null ? s.status === "active" : false).length || 
            (statusFilter === null ? students.filter(s => s.status === "active").length : 
             (statusFilter === "active" ? students.length : 0)),
    inactive: students.filter(s => statusFilter === null ? s.status === "inactive" : false).length ||
              (statusFilter === null ? students.filter(s => s.status === "inactive").length :
               (statusFilter === "inactive" ? students.length : 0)),
    on_hold: students.filter(s => statusFilter === null ? s.status === "on_hold" : false).length ||
             (statusFilter === null ? students.filter(s => s.status === "on_hold").length :
              (statusFilter === "on_hold" ? students.length : 0)),
  };

  // Recalculate counts properly
  const allStudentsCount = {
    active: 0,
    inactive: 0,
    on_hold: 0,
  };

  useEffect(() => {
    const fetchAllCounts = async () => {
      const { data } = await supabase.from("students").select("status");
      if (data) {
        data.forEach(s => {
          if (s.status === "active") allStudentsCount.active++;
          if (s.status === "inactive") allStudentsCount.inactive++;
          if (s.status === "on_hold") allStudentsCount.on_hold++;
        });
      }
    };
    fetchAllCounts();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-bold">Students</h1>
          <Button onClick={() => setDialogOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Add Student
          </Button>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-3 gap-2 md:gap-4">
          <StatusCard 
            count={statusFilter === "active" ? students.length : students.filter(s => s.status === "active").length}
            label="Active" 
            status="active"
            isSelected={statusFilter === "active"}
            onClick={() => setStatusFilter(statusFilter === "active" ? null : "active")}
          />
          <StatusCard 
            count={statusFilter === "inactive" ? students.length : students.filter(s => s.status === "inactive").length}
            label="Inactive" 
            status="inactive"
            isSelected={statusFilter === "inactive"}
            onClick={() => setStatusFilter(statusFilter === "inactive" ? null : "inactive")}
          />
          <StatusCard 
            count={statusFilter === "on_hold" ? students.length : students.filter(s => s.status === "on_hold").length}
            label="On Hold" 
            status="on_hold"
            isSelected={statusFilter === "on_hold"}
            onClick={() => setStatusFilter(statusFilter === "on_hold" ? null : "on_hold")}
          />
        </div>

        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or admission number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Students Table */}
        <StudentTable students={students} loading={loading} />

        {/* Add Student Dialog */}
        <AddStudentDialog 
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          rooms={rooms}
          onSuccess={fetchStudents}
        />
      </div>
    </DashboardLayout>
  );
}
