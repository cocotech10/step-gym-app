import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, Users, Pencil, Trash2, Clock, ClipboardList, Repeat, DoorOpen } from "lucide-react";
import { RecurrenceSelector, RecurrenceConfig } from "@/components/schedule/RecurrenceSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types/database";
import { toast } from "sonner";
import { format, isSameDay, addMonths, subMonths, parse } from "date-fns";
import { getLessonColorClasses } from "@/lib/lessonColors";
import { generateRecurringDates } from "@/lib/recurrenceUtils";

interface Staff {
  id: string;
  name: string;
  role: string;
}

interface RoomStaff {
  id: string;
  name: string;
  role: string;
}

interface Lesson {
  id: string;
  name: string;
  code: string;
}

interface RoomLesson {
  id: string;
  room_id: string;
  lesson_id: string | null;
  staff_id: string | null;
  title: string | null;
  lesson_date: string;
  start_time: string;
  end_time: string;
  staff?: Staff;
  lesson?: Lesson;
}

// Generate hours from 6 AM to 10 PM
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

export default function RoomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const [roomStaff, setRoomStaff] = useState<RoomStaff[]>([]);
  const [allStaff, setAllStaff] = useState<Staff[]>([]);
  const [roomLessons, setRoomLessons] = useState<RoomLesson[]>([]);
  const [availableLessons, setAvailableLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>("all");
  const [editingLesson, setEditingLesson] = useState<RoomLesson | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<RoomLesson | null>(null);
  const [formData, setFormData] = useState({
    lesson_id: "",
    lesson_date: "",
    start_time: "08:00",
    end_time: "09:00",
    staff_id: ""
  });
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>({ type: "none" });

  const fetchData = async () => {
    if (!id) return;
    
    const [roomRes, allRoomsRes, roomStaffRes, allStaffRes, roomLessonsRes, lessonsRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
      supabase.from("rooms").select("*").order("name"),
      supabase
        .from("staff_rooms")
        .select("staff:staff_id(id, name, role)")
        .eq("room_id", id),
      supabase
        .from("staff")
        .select("id, name, role")
        .eq("status", "active")
        .eq("role", "teacher")
        .order("name"),
      supabase
        .from("room_lessons")
        .select("*, staff:staff_id(id, name, role), lesson:lesson_id(id, name, code)")
        .eq("room_id", id)
        .order("lesson_date", { ascending: true }),
      supabase
        .from("lessons")
        .select("id, name, code")
        .order("name")
    ]);

    if (roomRes.data) setRoom(roomRes.data as Room);
    if (allRoomsRes.data) setAllRooms(allRoomsRes.data as Room[]);
    if (roomStaffRes.data) {
      const staffList = roomStaffRes.data
        .map((sr: any) => sr.staff)
        .filter(Boolean) as RoomStaff[];
      setRoomStaff(staffList);
    }
    if (allStaffRes.data) setAllStaff(allStaffRes.data as Staff[]);
    if (roomLessonsRes.data) setRoomLessons(roomLessonsRes.data as RoomLesson[]);
    if (lessonsRes.data) setAvailableLessons(lessonsRes.data as Lesson[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const resetForm = () => {
    setFormData({
      lesson_id: "",
      lesson_date: selectedDate ? format(selectedDate, "yyyy-MM-dd") : "",
      start_time: "08:00",
      end_time: "09:00",
      staff_id: ""
    });
    setRecurrence({ type: "none" });
  };

  const openAddDialog = (date: Date, hour?: number) => {
    setSelectedDate(date);
    setEditingLesson(null);
    const startHour = hour !== undefined ? `${hour.toString().padStart(2, '0')}:00` : "08:00";
    const endHour = hour !== undefined ? `${(hour + 1).toString().padStart(2, '0')}:00` : "09:00";
    setFormData({
      lesson_id: "",
      lesson_date: format(date, "yyyy-MM-dd"),
      start_time: startHour,
      end_time: endHour,
      staff_id: ""
    });
    setRecurrence({ type: "none" });
    setDialogOpen(true);
  };

  const openEditDialog = (roomLesson: RoomLesson) => {
    setEditingLesson(roomLesson);
    setSelectedDate(new Date(roomLesson.lesson_date));
    setFormData({
      lesson_id: roomLesson.lesson_id || "",
      lesson_date: roomLesson.lesson_date,
      start_time: roomLesson.start_time.slice(0, 5),
      end_time: roomLesson.end_time.slice(0, 5),
      staff_id: roomLesson.staff_id || ""
    });
    setRecurrence({ type: "none" }); // Reset recurrence for edit mode
    setDialogOpen(true);
  };

  const openDeleteDialog = (roomLesson: RoomLesson) => {
    setLessonToDelete(roomLesson);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.lesson_id) {
      toast.error("Please select a lesson");
      return;
    }

    const selectedLesson = availableLessons.find(l => l.id === formData.lesson_id);
    
    if (editingLesson) {
      // Update existing lesson
      const { error } = await supabase.from("room_lessons").update({
        lesson_id: formData.lesson_id,
        staff_id: formData.staff_id || null,
        title: selectedLesson?.name || null,
        lesson_date: formData.lesson_date,
        start_time: formData.start_time,
        end_time: formData.end_time
      }).eq("id", editingLesson.id);

      if (error) {
        toast.error("Failed to update lesson");
      } else {
        toast.success("Lesson updated");
        setDialogOpen(false);
        setEditingLesson(null);
        resetForm();
        fetchData();
      }
    } else {
      // Generate recurring dates based on recurrence settings
      const startDate = parse(formData.lesson_date, "yyyy-MM-dd", new Date());
      const recurringDates = generateRecurringDates(startDate, recurrence);
      
      // Create lesson entries for all recurring dates
      const lessonsToInsert = recurringDates.map(date => ({
        room_id: id,
        lesson_id: formData.lesson_id,
        staff_id: formData.staff_id || null,
        title: selectedLesson?.name || null,
        lesson_date: date,
        start_time: formData.start_time,
        end_time: formData.end_time
      }));

      const { error } = await supabase.from("room_lessons").insert(lessonsToInsert);

      if (error) {
        toast.error("Failed to add lesson to schedule");
      } else {
        const message = lessonsToInsert.length > 1 
          ? `${lessonsToInsert.length} lessons added to schedule`
          : "Lesson added to schedule";
        toast.success(message);
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    }
  };

  const handleDeleteLesson = async (deleteAll: boolean = false) => {
    if (!lessonToDelete) return;
    
    if (deleteAll && lessonToDelete.lesson_id) {
      // Delete all lessons with the same lesson_id in this room
      const { error } = await supabase
        .from("room_lessons")
        .delete()
        .eq("room_id", id)
        .eq("lesson_id", lessonToDelete.lesson_id);
      
      if (error) {
        toast.error("Failed to delete lessons");
      } else {
        toast.success("All scheduled lessons deleted");
        setDeleteDialogOpen(false);
        setLessonToDelete(null);
        fetchData();
      }
    } else {
      // Delete only this specific lesson
      const { error } = await supabase.from("room_lessons").delete().eq("id", lessonToDelete.id);
      if (error) {
        toast.error("Failed to delete lesson");
      } else {
        toast.success("Lesson deleted");
        setDeleteDialogOpen(false);
        setLessonToDelete(null);
        fetchData();
      }
    }
  };

  // Count how many lessons with the same lesson_id exist
  const getRelatedLessonsCount = () => {
    if (!lessonToDelete?.lesson_id) return 0;
    return roomLessons.filter(l => l.lesson_id === lessonToDelete.lesson_id).length;
  };

  const getLessonsForDay = (date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return roomLessons.filter(l => {
      const matchesDate = l.lesson_date === dateStr;
      const matchesStaff = selectedStaffFilter === "all" || l.staff_id === selectedStaffFilter;
      return matchesDate && matchesStaff;
    });
  };

  // Get lessons for the selected date
  const selectedDayLessons = getLessonsForDay(selectedDate);

  // Calculate position and height for a lesson block based on time
  const getLessonStyle = (lesson: RoomLesson) => {
    const startParts = lesson.start_time.split(':').map(Number);
    const endParts = lesson.end_time.split(':').map(Number);
    const startHour = startParts[0] + startParts[1] / 60;
    const endHour = endParts[0] + endParts[1] / 60;
    
    const top = (startHour - 6) * 60; // 60px per hour, starting from 6 AM
    const height = (endHour - startHour) * 60;
    
    return {
      top: `${top}px`,
      height: `${Math.max(height, 30)}px`, // Minimum 30px height
    };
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
          <Button onClick={() => openAddDialog(selectedDate)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Lesson
          </Button>
        </div>

        {/* Main Layout: Sidebar + Day View */}
        <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
          {/* Left Sidebar */}
          <div className="w-full lg:w-[280px] lg:flex-shrink-0 space-y-4 flex flex-col sm:flex-row sm:flex-wrap lg:flex-col gap-4 lg:gap-4">
            {/* Mini Calendar */}
            <Card className="sm:flex-1 lg:flex-none">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7"
                    onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-medium">
                    {format(currentMonth, "MMMM yyyy")}
                  </span>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7"
                    onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => date && setSelectedDate(date)}
                  month={currentMonth}
                  onMonthChange={setCurrentMonth}
                  className="p-0 pointer-events-auto"
                  classNames={{
                    months: "flex flex-col",
                    month: "space-y-2",
                    caption: "hidden",
                    caption_label: "text-sm font-medium",
                    nav: "hidden",
                    table: "w-full border-collapse",
                    head_row: "flex",
                    head_cell: "text-muted-foreground rounded-md w-8 font-normal text-[0.7rem] flex-1 text-center",
                    row: "flex w-full",
                    cell: "flex-1 text-center text-sm relative p-0",
                    day: "h-8 w-8 p-0 font-normal mx-auto rounded-full hover:bg-accent flex items-center justify-center",
                    day_selected: "bg-primary text-primary-foreground hover:bg-primary",
                    day_today: "border border-primary",
                    day_outside: "text-muted-foreground opacity-50",
                  }}
                />
              </CardContent>
            </Card>

            {/* Staff Filter */}
            <Card className="sm:flex-1 lg:flex-none">
              <CardHeader className="pb-3 pt-4 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Filter by Staff
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <Select value={selectedStaffFilter} onValueChange={setSelectedStaffFilter}>
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="All Staff" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">All Staff</SelectItem>
                    {roomStaff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {roomStaff.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {roomStaff.map((s) => (
                      <div key={s.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span>{s.name}</span>
                        <span className="text-muted-foreground/60">({s.role})</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Room Switcher */}
            <Card className="sm:flex-1 lg:flex-none">
              <CardHeader className="pb-3 pt-4 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <DoorOpen className="h-4 w-4" />
                  Switch Room
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <Select value={id} onValueChange={(roomId) => navigate(`/rooms/${roomId}`)}>
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Select Room" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    {allRooms.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          </div>

          {/* Right: Day View */}
          <Card className="flex-1 min-w-0">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="text-xs font-medium text-primary uppercase">
                    {format(selectedDate, "EEE")}
                  </div>
                  <div className={`text-2xl font-bold w-10 h-10 rounded-full flex items-center justify-center ${
                    isSameDay(selectedDate, new Date()) ? "bg-primary text-primary-foreground" : ""
                  }`}>
                    {format(selectedDate, "d")}
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  {format(selectedDate, "MMMM yyyy")}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="relative h-[calc(17*60px)] overflow-y-auto">
                {/* Hour Grid */}
                {HOURS.map((hour) => (
                  <div 
                    key={hour} 
                    className="flex border-b border-border/50 h-[60px] group cursor-pointer hover:bg-accent/30"
                    onClick={() => openAddDialog(selectedDate, hour)}
                  >
                    <div className="w-16 flex-shrink-0 text-xs text-muted-foreground py-1 px-2 text-right border-r">
                      {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
                    </div>
                    <div className="flex-1 relative">
                      {/* Plus icon on hover */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Lesson Blocks */}
                <div className="absolute top-0 left-16 right-0 bottom-0 pointer-events-none">
                  {selectedDayLessons.map((roomLesson) => {
                    const style = getLessonStyle(roomLesson);
                    return (
                      <Popover key={roomLesson.id}>
                        <PopoverTrigger asChild>
                          <div
                            className={`absolute left-1 right-1 rounded-md px-2 py-1 cursor-pointer pointer-events-auto overflow-hidden ${
                              roomLesson.lesson_id 
                                ? getLessonColorClasses(roomLesson.lesson_id)
                                : "bg-primary/10 text-primary hover:bg-primary/20"
                            }`}
                            style={style}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="text-xs font-medium truncate">
                              {roomLesson.lesson?.name || roomLesson.title}
                            </div>
                            <div className="text-[10px] opacity-80">
                              {roomLesson.start_time.slice(0, 5)} - {roomLesson.end_time.slice(0, 5)}
                            </div>
                            {roomLesson.staff && (
                              <div className="text-[10px] opacity-70 truncate">
                                {roomLesson.staff.name}
                              </div>
                            )}
                          </div>
                        </PopoverTrigger>
                        <PopoverContent 
                          className="w-64 p-3" 
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="space-y-3">
                            <div>
                              <h4 className="font-semibold text-sm">
                                {roomLesson.lesson?.name || roomLesson.title}
                              </h4>
                              {roomLesson.lesson?.code && (
                                <p className="text-xs text-muted-foreground">
                                  Code: {roomLesson.lesson.code}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>
                                {roomLesson.start_time.slice(0, 5)} - {roomLesson.end_time.slice(0, 5)}
                              </span>
                            </div>
                            {roomLesson.staff && (
                              <div className="text-xs">
                                <span className="text-muted-foreground">Teacher: </span>
                                <span>{roomLesson.staff.name}</span>
                              </div>
                            )}
                            <div className="flex flex-col gap-2 pt-2 border-t">
                              <Button
                                variant="default"
                                size="sm"
                                className="w-full"
                                onClick={() => {
                                  const params = new URLSearchParams({
                                    room_lesson_id: roomLesson.id,
                                    lesson_name: roomLesson.lesson?.name || roomLesson.title || "",
                                    lesson_code: roomLesson.lesson?.code || "",
                                    lesson_date: roomLesson.lesson_date,
                                    start_time: roomLesson.start_time.slice(0, 5),
                                    end_time: roomLesson.end_time.slice(0, 5),
                                    teacher_name: roomLesson.staff?.name || "",
                                  });
                                  navigate(`/progress/create?${params.toString()}`);
                                }}
                              >
                                <ClipboardList className="h-3 w-3 mr-1" />
                                Add Evaluation
                              </Button>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1"
                                  onClick={() => {
                                    openEditDialog(roomLesson);
                                  }}
                                >
                                  <Pencil className="h-3 w-3 mr-1" />
                                  Edit
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 text-destructive hover:text-destructive"
                                  onClick={() => {
                                    openDeleteDialog(roomLesson);
                                  }}
                                >
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  Remove
                                </Button>
                              </div>
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Add/Edit Lesson Dialog */}
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingLesson(null);
        }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingLesson ? "Edit Lesson" : "Schedule Lesson"} - {selectedDate && format(selectedDate, "dd MMMM yyyy")}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="lesson_id">Select Lesson *</Label>
                <Select 
                  value={formData.lesson_id || "placeholder"} 
                  onValueChange={(v) => setFormData({ ...formData, lesson_id: v === "placeholder" ? "" : v })}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Choose a lesson" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="placeholder" disabled>Choose a lesson</SelectItem>
                    {availableLessons.length === 0 ? (
                      <SelectItem value="no-lessons" disabled>
                        No lessons available. Create one first.
                      </SelectItem>
                    ) : (
                      availableLessons.map((lesson) => (
                        <SelectItem key={lesson.id} value={lesson.id}>
                          {lesson.name} ({lesson.code})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {availableLessons.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    <Button 
                      type="button" 
                      variant="link" 
                      className="h-auto p-0 text-xs"
                      onClick={() => navigate("/lessons/create")}
                    >
                      Create a lesson first
                    </Button>
                  </p>
                )}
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
                    {allStaff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Recurrence - only show when adding new lesson */}
              {!editingLesson && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Repeat className="h-4 w-4" />
                    Repeat
                  </Label>
                  <RecurrenceSelector
                    selectedDate={selectedDate}
                    value={recurrence}
                    onChange={setRecurrence}
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!formData.lesson_id}>
                  {editingLesson ? (
                    <>
                      <Pencil className="h-4 w-4 mr-2" />
                      Update
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Add to Schedule
                    </>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Scheduled Lesson</AlertDialogTitle>
              <AlertDialogDescription className="space-y-2">
                <span className="block">
                  You are about to remove "{lessonToDelete?.lesson?.name || lessonToDelete?.title}" scheduled on {lessonToDelete?.lesson_date ? format(new Date(lessonToDelete.lesson_date), "dd MMMM yyyy") : ""}.
                </span>
                {getRelatedLessonsCount() > 1 && (
                  <span className="block text-muted-foreground">
                    There are {getRelatedLessonsCount()} scheduled instances of this lesson in this room.
                  </span>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col sm:flex-row gap-2">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={() => handleDeleteLesson(false)} 
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete This Only
              </AlertDialogAction>
              {getRelatedLessonsCount() > 1 && (
                <AlertDialogAction 
                  onClick={() => handleDeleteLesson(true)} 
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete All ({getRelatedLessonsCount()})
                </AlertDialogAction>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
