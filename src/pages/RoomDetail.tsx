import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types/database";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek } from "date-fns";

interface Staff {
  id: string;
  name: string;
  role: string;
}

interface RoomLesson {
  id: string;
  room_id: string;
  staff_id: string | null;
  title: string;
  description: string | null;
  lesson_date: string;
  start_time: string;
  end_time: string;
  staff?: Staff;
}

export default function RoomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [lessons, setLessons] = useState<RoomLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>("all");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    lesson_date: "",
    start_time: "08:00",
    end_time: "09:00",
    staff_id: ""
  });

  const fetchData = async () => {
    if (!id) return;
    
    const [roomRes, staffRes, lessonsRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("staff_rooms")
        .select("staff:staff_id(id, name, role)")
        .eq("room_id", id),
      supabase
        .from("room_lessons")
        .select("*, staff:staff_id(id, name, role)")
        .eq("room_id", id)
        .order("lesson_date", { ascending: true })
    ]);

    if (roomRes.data) setRoom(roomRes.data as Room);
    if (staffRes.data) {
      const staffList = staffRes.data
        .map((sr: any) => sr.staff)
        .filter(Boolean) as Staff[];
      setStaff(staffList);
    }
    if (lessonsRes.data) setLessons(lessonsRes.data as RoomLesson[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      lesson_date: selectedDate ? format(selectedDate, "yyyy-MM-dd") : "",
      start_time: "08:00",
      end_time: "09:00",
      staff_id: ""
    });
  };

  const openAddDialog = (date: Date) => {
    setSelectedDate(date);
    setFormData({
      title: "",
      description: "",
      lesson_date: format(date, "yyyy-MM-dd"),
      start_time: "08:00",
      end_time: "09:00",
      staff_id: ""
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const { error } = await supabase.from("room_lessons").insert({
      room_id: id,
      staff_id: formData.staff_id || null,
      title: formData.title,
      description: formData.description || null,
      lesson_date: formData.lesson_date,
      start_time: formData.start_time,
      end_time: formData.end_time
    });

    if (error) {
      toast.error("Failed to add lesson");
    } else {
      toast.success("Lesson added");
      setDialogOpen(false);
      resetForm();
      fetchData();
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    const { error } = await supabase.from("room_lessons").delete().eq("id", lessonId);
    if (error) {
      toast.error("Failed to delete lesson");
    } else {
      toast.success("Lesson deleted");
      fetchData();
    }
  };

  // Calendar helpers
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getLessonsForDay = (date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return lessons.filter(l => {
      const matchesDate = l.lesson_date === dateStr;
      const matchesStaff = selectedStaffFilter === "all" || l.staff_id === selectedStaffFilter;
      return matchesDate && matchesStaff;
    });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!room) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Room not found</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/rooms")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{room.name}</h1>
            <p className="text-muted-foreground">{room.description || "Room Schedule"}</p>
          </div>
        </div>

        {/* Staff Filter Dropdown */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-4 w-4" />
                Staff in this Room
              </CardTitle>
              <Select value={selectedStaffFilter} onValueChange={setSelectedStaffFilter}>
                <SelectTrigger className="w-[220px] bg-background">
                  <SelectValue placeholder="Filter by staff" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="all">All Staff</SelectItem>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {staff.length === 0 ? (
              <p className="text-sm text-muted-foreground">No staff assigned to this room</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {staff.map((s) => (
                  <Badge key={s.id} variant="secondary">
                    {s.name} - {s.role}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Calendar */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Lesson Schedule</CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="font-semibold min-w-[140px] text-center">
                  {format(currentMonth, "MMMM yyyy")}
                </span>
                <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day) => {
                const dayLessons = getLessonsForDay(day);
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const isToday = isSameDay(day, new Date());

                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-[100px] border rounded-lg p-1 transition-colors ${
                      isCurrentMonth ? "bg-background" : "bg-muted/30"
                    } ${isToday ? "border-primary border-2" : "border-border"} hover:bg-accent/50 cursor-pointer`}
                    onClick={() => openAddDialog(day)}
                  >
                    <div className={`text-sm font-medium mb-1 ${
                      isCurrentMonth ? "text-foreground" : "text-muted-foreground"
                    }`}>
                      {format(day, "d")}
                    </div>
                    <div className="space-y-1">
                      {dayLessons.slice(0, 3).map((lesson) => (
                        <div
                          key={lesson.id}
                          className="text-xs bg-primary/10 text-primary rounded px-1 py-0.5 truncate"
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          <span className="font-medium">{lesson.start_time.slice(0, 5)}</span> {lesson.title}
                        </div>
                      ))}
                      {dayLessons.length > 3 && (
                        <div className="text-xs text-muted-foreground">
                          +{dayLessons.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Add Lesson Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                Add Lesson - {selectedDate && format(selectedDate, "dd MMMM yyyy")}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Lesson Title *</Label>
                <Input
                  id="title"
                  placeholder="e.g., Math Class, Art Activity"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Lesson description..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_time">Start Time *</Label>
                  <Input
                    id="start_time"
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end_time">End Time *</Label>
                  <Input
                    id="end_time"
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="staff_id">Assign Teacher</Label>
                <Select 
                  value={formData.staff_id || "none"} 
                  onValueChange={(v) => setFormData({ ...formData, staff_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Select a teacher" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="none">No teacher assigned</SelectItem>
                    {staff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Lesson
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}