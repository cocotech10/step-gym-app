import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, Users, Pencil, Trash2, Clock, ClipboardList, Repeat } from "lucide-react";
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
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types/database";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, getDay } from "date-fns";

interface Staff {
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

export default function RoomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [roomLessons, setRoomLessons] = useState<RoomLesson[]>([]);
  const [availableLessons, setAvailableLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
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
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringMonths, setRecurringMonths] = useState(3);

  const fetchData = async () => {
    if (!id) return;
    
    const [roomRes, staffRes, roomLessonsRes, lessonsRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("staff_rooms")
        .select("staff:staff_id(id, name, role)")
        .eq("room_id", id),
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
    if (staffRes.data) {
      const staffList = staffRes.data
        .map((sr: any) => sr.staff)
        .filter(Boolean) as Staff[];
      setStaff(staffList);
    }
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
    setIsRecurring(false);
    setRecurringMonths(3);
  };

  const openAddDialog = (date: Date) => {
    setSelectedDate(date);
    setEditingLesson(null);
    setFormData({
      lesson_id: "",
      lesson_date: format(date, "yyyy-MM-dd"),
      start_time: "08:00",
      end_time: "09:00",
      staff_id: ""
    });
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
      // Add new lesson(s)
      if (isRecurring && selectedDate) {
        // Generate all dates for the same day of week over the specified months
        const dayOfWeek = getDay(selectedDate);
        const endDate = addMonths(selectedDate, recurringMonths);
        const allDays = eachDayOfInterval({ start: selectedDate, end: endDate });
        const matchingDays = allDays.filter(day => getDay(day) === dayOfWeek);
        
        // Check for existing lessons on these dates with same time to avoid duplicates
        const existingDates = roomLessons
          .filter(l => l.start_time.slice(0, 5) === formData.start_time && l.end_time.slice(0, 5) === formData.end_time)
          .map(l => l.lesson_date);
        
        const newDates = matchingDays
          .map(d => format(d, "yyyy-MM-dd"))
          .filter(d => !existingDates.includes(d));
        
        if (newDates.length === 0) {
          toast.error("All dates already have lessons scheduled at this time");
          return;
        }
        
        const lessonsToInsert = newDates.map(date => ({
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
          toast.error("Failed to add recurring lessons");
        } else {
          toast.success(`${newDates.length} lessons added to schedule`);
          setDialogOpen(false);
          resetForm();
          fetchData();
        }
      } else {
        // Single lesson
        const { error } = await supabase.from("room_lessons").insert({
          room_id: id,
          lesson_id: formData.lesson_id,
          staff_id: formData.staff_id || null,
          title: selectedLesson?.name || null,
          lesson_date: formData.lesson_date,
          start_time: formData.start_time,
          end_time: formData.end_time
        });

        if (error) {
          toast.error("Failed to add lesson to schedule");
        } else {
          toast.success("Lesson added to schedule");
          setDialogOpen(false);
          resetForm();
          fetchData();
        }
      }
    }
  };

  const handleDeleteLesson = async () => {
    if (!lessonToDelete) return;
    
    const { error } = await supabase.from("room_lessons").delete().eq("id", lessonToDelete.id);
    if (error) {
      toast.error("Failed to delete lesson");
    } else {
      toast.success("Lesson deleted");
      setDeleteDialogOpen(false);
      setLessonToDelete(null);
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
    return roomLessons.filter(l => {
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
                      {dayLessons.slice(0, 3).map((roomLesson) => (
                        <Popover key={roomLesson.id}>
                          <PopoverTrigger asChild>
                            <div
                              className="text-xs bg-primary/10 text-primary rounded px-1 py-0.5 truncate cursor-pointer hover:bg-primary/20 transition-colors"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="font-medium">{roomLesson.start_time.slice(0, 5)}</span>{" "}
                              {roomLesson.lesson?.code || roomLesson.title}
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
                    {staff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {!editingLesson && (
                <div className="space-y-3 border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="recurring"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="h-4 w-4 rounded border-input"
                    />
                    <Label htmlFor="recurring" className="flex items-center gap-2 cursor-pointer">
                      <Repeat className="h-4 w-4" />
                      Repeat weekly
                    </Label>
                  </div>
                  {isRecurring && (
                    <div className="space-y-2 pl-6">
                      <Label htmlFor="recurringMonths">Repeat for how many months?</Label>
                      <Select 
                        value={recurringMonths.toString()} 
                        onValueChange={(v) => setRecurringMonths(parseInt(v))}
                      >
                        <SelectTrigger className="bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-popover z-50">
                          <SelectItem value="1">1 month</SelectItem>
                          <SelectItem value="2">2 months</SelectItem>
                          <SelectItem value="3">3 months</SelectItem>
                          <SelectItem value="6">6 months</SelectItem>
                          <SelectItem value="12">12 months</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        This will create lessons every {selectedDate ? format(selectedDate, "EEEE") : "selected day"} at {formData.start_time}-{formData.end_time}
                      </p>
                    </div>
                  )}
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
              <AlertDialogDescription>
                Are you sure you want to remove "{lessonToDelete?.lesson?.name || lessonToDelete?.title}" from the schedule? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteLesson} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}