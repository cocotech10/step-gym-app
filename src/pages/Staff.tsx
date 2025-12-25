import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffTable } from "@/components/staff/StaffTable";
import { AddStaffDialog } from "@/components/staff/AddStaffDialog";
import { supabase } from "@/integrations/supabase/client";
import { Staff, Room } from "@/types/database";

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();

  const fetchStaff = async () => {
    setLoading(true);
    
    let query = supabase
      .from("staff")
      .select("*")
      .order("created_at", { ascending: false });

    if (searchQuery) {
      query = query.or(`name.ilike.%${searchQuery}%,employee_code.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`);
    }

    const { data: staffData, error } = await query;
    
    if (!error && staffData) {
      // Fetch rooms for each staff member
      const staffWithRooms = await Promise.all(
        staffData.map(async (s) => {
          const { data: staffRooms } = await supabase
            .from("staff_rooms")
            .select("room_id, rooms(*)")
            .eq("staff_id", s.id);
          
          return {
            ...s,
            rooms: staffRooms?.map((sr: any) => sr.rooms).filter(Boolean) || []
          } as Staff;
        })
      );
      setStaff(staffWithRooms);
    }
    setLoading(false);
  };

  const fetchRooms = async () => {
    const { data } = await supabase.from("rooms").select("*").order("name");
    if (data) setRooms(data as Room[]);
  };

  useEffect(() => {
    fetchStaff();
    fetchRooms();
  }, [searchQuery]);

  const handleStaffClick = (staffId: string) => {
    navigate(`/staff/${staffId}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-bold">Staff</h1>
          <Button onClick={() => setDialogOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Add Staff
          </Button>
        </div>

        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email or employee code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Staff Table */}
        <StaffTable 
          staff={staff} 
          loading={loading} 
          onStaffClick={handleStaffClick}
        />

        {/* Add Staff Dialog */}
        <AddStaffDialog 
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          rooms={rooms}
          onSuccess={fetchStaff}
        />
      </div>
    </DashboardLayout>
  );
}
