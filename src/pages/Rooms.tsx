import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Plus, DoorOpen, Pencil, Trash2, ChevronLeft, ChevronRight, Clock, CalendarDays, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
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
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types/database";
import { useToast } from "@/hooks/use-toast";
import { format, addMonths, subMonths, isSameDay } from "date-fns";
import { getLessonColorClasses } from "@/lib/lessonColors";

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

// Generate hours from 6 AM to 10 PM
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

// Room categories
const ROOM_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"] as const;
type RoomCategory = typeof ROOM_CATEGORIES[number];

export default function Rooms() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomLessons, setRoomLessons] = useState<RoomLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [roomToEdit, setRoomToEdit] = useState<Room | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);
  const [formData, setFormData] = useState({ category: "", name: "", description: "", capacity: 10 });
  const [editFormData, setEditFormData] = useState({ category: "", name: "", description: "", capacity: 10 });
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    const [roomsRes, lessonsRes] = await Promise.all([
      supabase.from("rooms").select("*").order("name"),
      supabase
        .from("room_lessons")
        .select("*, staff:staff_id(id, name, role), lesson:lesson_id(id, name, code)")
        .order("start_time", { ascending: true })
    ]);
    if (roomsRes.data) setRooms(roomsRes.data as Room[]);
    if (lessonsRes.data) setRoomLessons(lessonsRes.data as RoomLesson[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fullName = formData.category ? `${formData.category} ${formData.name}` : formData.name;
      const { error } = await supabase.from("rooms").insert({
        name: fullName,
        description: formData.description || null,
        capacity: formData.capacity,
      });
      if (error) throw error;
      toast({ title: "Room created successfully" });
      setFormData({ category: "", name: "", description: "", capacity: 10 });
      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleEditClick = (e: React.MouseEvent, room: Room) => {
    e.stopPropagation();
    setRoomToEdit(room);
    
    // Parse category from existing room name
    const existingCategory = ROOM_CATEGORIES.find(cat => room.name.startsWith(cat + " "));
    const nameWithoutCategory = existingCategory 
      ? room.name.substring(existingCategory.length + 1) 
      : room.name;
    
    setEditFormData({
      category: existingCategory || "",
      name: nameWithoutCategory,
      description: room.description || "",
      capacity: room.capacity || 10,
    });
    setEditDialogOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomToEdit) return;
    
    try {
      const fullName = editFormData.category ? `${editFormData.category} ${editFormData.name}` : editFormData.name;
      const { error } = await supabase
        .from("rooms")
        .update({
          name: fullName,
          description: editFormData.description || null,
          capacity: editFormData.capacity,
        })
        .eq("id", roomToEdit.id);
      
      if (error) throw error;
      toast({ title: "Room updated successfully" });
      setEditDialogOpen(false);
      setRoomToEdit(null);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteClick = (e: React.MouseEvent, room: Room) => {
    e.stopPropagation();
    setRoomToDelete(room);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!roomToDelete) return;
    
    try {
      const { error } = await supabase
        .from("rooms")
        .delete()
        .eq("id", roomToDelete.id);
      
      if (error) throw error;
      toast({ title: "Room deleted successfully" });
      setDeleteDialogOpen(false);
      setRoomToDelete(null);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  // Get lessons for a specific room on the selected date
  const getLessonsForRoomOnDay = (roomId: string, date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return roomLessons.filter(l => l.room_id === roomId && l.lesson_date === dateStr);
  };

  // Get initials from staff name
  const getStaffInitials = (name: string) => {
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Calculate position and height for a lesson block based on time
  const getLessonStyle = (lesson: RoomLesson) => {
    const startParts = lesson.start_time.split(':').map(Number);
    const endParts = lesson.end_time.split(':').map(Number);
    const startHour = startParts[0] + startParts[1] / 60;
    const endHour = endParts[0] + endParts[1] / 60;
    
    const top = (startHour - 6) * 48; // 48px per hour, starting from 6 AM
    const height = (endHour - startHour) * 48;
    
    return {
      top: `${top}px`,
      height: `${Math.max(height, 24)}px`, // Minimum 24px height
    };
  };

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6 relative pb-16 lg:pb-0">
        {/* Mobile: Month/Year header like reference image */}
        <div className="lg:hidden">
          <h2 className="text-2xl font-bold text-foreground">
            {format(selectedDate, "MMMM yyyy")}
          </h2>
        </div>

        {/* Desktop: Original header with inline button */}
        <div className="hidden lg:flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-bold">Rooms Schedule</h1>
          <Button onClick={() => setDialogOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Add Room
          </Button>
        </div>

        {/* Mobile: Floating Action Button - rendered via portal to stay fixed */}
        {createPortal(
          <div
            className="lg:hidden fixed bottom-6 z-[100]"
            style={{
              right: "calc(1.5rem + var(--removed-body-scroll-bar-size, 0px))",
            }}
          >
            <Button 
              onClick={() => setDialogOpen(true)} 
              className="h-14 w-14 rounded-full shadow-lg"
              size="icon"
            >
              <Plus className="!h-8 !w-8" />
            </Button>
          </div>,
          document.body
        )}

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : rooms.length === 0 ? (
          <Card className="p-6 md:p-8 text-center">
            <p className="text-muted-foreground text-sm md:text-base">No rooms found. Create your first room!</p>
          </Card>
        ) : (
          <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
            {/* Left Sidebar - Mini Calendar & Room List (Collapsible on mobile) */}
            <div className="lg:w-[280px] lg:flex-shrink-0 space-y-4">
              {/* Mobile: Collapsible Calendar */}
              <Collapsible defaultOpen={false} className="lg:hidden">
                <Card>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="pb-3 pt-4 px-4 cursor-pointer hover:bg-accent/50">
                      <CardTitle className="text-sm flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="h-4 w-4" />
                          <span>{format(selectedDate, "MMM d, yyyy")}</span>
                        </div>
                        <ChevronRight className="h-4 w-4 transition-transform [[data-state=open]_&]:rotate-90" />
                      </CardTitle>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="p-3 pt-0">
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
                  </CollapsibleContent>
                </Card>
              </Collapsible>

              {/* Desktop: Always visible calendar */}
              <Card className="hidden lg:block">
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

              {/* Room List - Collapsible on mobile */}
              <Collapsible defaultOpen={false} className="lg:hidden">
                <Card>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="pb-3 pt-4 px-4 cursor-pointer hover:bg-accent/50">
                      <CardTitle className="text-sm flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <List className="h-4 w-4" />
                          <span>Rooms ({rooms.length})</span>
                        </div>
                        <ChevronRight className="h-4 w-4 transition-transform [[data-state=open]_&]:rotate-90" />
                      </CardTitle>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="px-4 pb-4 space-y-2">
                      {rooms.map((room) => (
                        <div 
                          key={room.id}
                          className="flex items-center justify-between p-2 rounded-md hover:bg-accent/50 cursor-pointer group"
                          onClick={() => navigate(`/rooms/${room.id}`)}
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-primary" />
                            <span className="text-sm">{room.name}</span>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={(e) => handleEditClick(e, room)}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={(e) => handleDeleteClick(e, room)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>

              {/* Desktop: Always visible Room List */}
              <Card className="hidden lg:block">
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <DoorOpen className="h-4 w-4" />
                    Rooms
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {rooms.map((room) => (
                    <div 
                      key={room.id}
                      className="flex items-center justify-between p-2 rounded-md hover:bg-accent/50 cursor-pointer group"
                      onClick={() => navigate(`/rooms/${room.id}`)}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span className="text-sm">{room.name}</span>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={(e) => handleEditClick(e, room)}
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive hover:text-destructive"
                          onClick={(e) => handleDeleteClick(e, room)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Right - Schedule Grid */}
            <Card className="flex-1 overflow-hidden min-w-0">
              <CardHeader className="pb-3 border-b px-3 sm:px-6">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="text-center flex-shrink-0">
                    <div className="text-xs font-medium text-primary uppercase">
                      {format(selectedDate, "EEE")}
                    </div>
                    <div className={`text-xl sm:text-2xl font-bold w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center ${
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
              <CardContent className="p-0 overflow-x-auto">
                <div className="min-w-[600px] sm:min-w-[800px]">
                  {/* Room Headers */}
                  <div className="flex border-b bg-muted/30 sticky top-0 z-10">
                    <div className="w-12 sm:w-16 flex-shrink-0 p-1.5 sm:p-2 text-[10px] sm:text-xs text-muted-foreground border-r">
                      Time
                    </div>
                    {rooms.map((room) => (
                      <div 
                        key={room.id}
                        className="flex-1 min-w-[80px] sm:min-w-[120px] p-1.5 sm:p-2 text-center border-r last:border-r-0 cursor-pointer hover:bg-accent/30"
                        onClick={() => navigate(`/rooms/${room.id}`)}
                      >
                        <div className="text-[10px] sm:text-sm font-medium truncate">{room.name}</div>
                        <div className="text-[9px] sm:text-xs text-muted-foreground">
                          {getLessonsForRoomOnDay(room.id, selectedDate).length} lessons
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Time Grid */}
                  <div className="relative" style={{ height: `${17 * 48}px` }}>
                    {/* Hour Lines */}
                    {HOURS.map((hour) => (
                      <div 
                        key={hour} 
                        className="absolute w-full flex border-b border-border/30"
                        style={{ top: `${(hour - 6) * 48}px`, height: '48px' }}
                      >
                        <div className="w-12 sm:w-16 flex-shrink-0 text-[10px] sm:text-xs text-muted-foreground py-1 px-1 sm:px-2 text-right border-r bg-background">
                          {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
                        </div>
                        {rooms.map((room) => (
                          <div 
                            key={room.id}
                            className="flex-1 min-w-[80px] sm:min-w-[120px] border-r last:border-r-0 hover:bg-accent/20 cursor-pointer"
                            onClick={() => navigate(`/rooms/${room.id}`)}
                          />
                        ))}
                      </div>
                    ))}

                    {/* Lesson Blocks */}
                    <div className="absolute top-0 left-12 sm:left-16 right-0 bottom-0 flex pointer-events-none">
                      {rooms.map((room) => {
                        const roomDayLessons = getLessonsForRoomOnDay(room.id, selectedDate);
                        return (
                          <div key={room.id} className="flex-1 min-w-[80px] sm:min-w-[120px] relative border-r last:border-r-0">
                            {roomDayLessons.map((lesson) => {
                              const style = getLessonStyle(lesson);
                              const lessonLabel = lesson.lesson?.name || lesson.title || "Lesson";
                              const staffInitials = lesson.staff ? getStaffInitials(lesson.staff.name) : "";
                              
                              return (
                                <Popover key={lesson.id}>
                                  <PopoverTrigger asChild>
                                    <div
                                      className={`absolute left-1 right-1 rounded-md px-1.5 py-0.5 cursor-pointer pointer-events-auto overflow-hidden text-[10px] ${
                                        lesson.lesson_id 
                                          ? getLessonColorClasses(lesson.lesson_id)
                                          : "bg-primary/10 text-primary hover:bg-primary/20"
                                      }`}
                                      style={style}
                                    >
                                      <div className="font-medium truncate">
                                        {lessonLabel}{staffInitials ? ` - ${staffInitials}` : ""}
                                      </div>
                                      <div className="opacity-70 truncate">
                                        {lesson.start_time.slice(0, 5)} - {lesson.end_time.slice(0, 5)}
                                      </div>
                                    </div>
                                  </PopoverTrigger>
                                  <PopoverContent 
                                    className="w-64 p-3 z-50" 
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="space-y-3">
                                      <div>
                                        <h4 className="font-semibold text-sm">
                                          {lesson.lesson?.name || lesson.title}
                                        </h4>
                                        {lesson.lesson?.code && (
                                          <p className="text-xs text-muted-foreground">
                                            Code: {lesson.lesson.code}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <DoorOpen className="h-3 w-3" />
                                        <span>
                                          {rooms.find(r => r.id === lesson.room_id)?.name}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Clock className="h-3 w-3" />
                                        <span>
                                          {lesson.start_time.slice(0, 5)} - {lesson.end_time.slice(0, 5)}
                                        </span>
                                      </div>
                                      {lesson.staff && (
                                        <div className="text-xs">
                                          <span className="text-muted-foreground">Teacher: </span>
                                          <span>{lesson.staff.name}</span>
                                        </div>
                                      )}
                                      <div className="pt-2 border-t">
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="w-full"
                                          onClick={() => navigate(`/rooms/${lesson.room_id}`)}
                                        >
                                          <DoorOpen className="h-3 w-3 mr-1" />
                                          Go to Room
                                        </Button>
                                      </div>
                                    </div>
                                  </PopoverContent>
                                </Popover>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Add Room Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Room</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="category">Class *</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROOM_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="name">Room Name *</Label>
                <div className="flex items-center gap-2">
                  {formData.category && (
                    <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                      {formData.category}
                    </span>
                  )}
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={formData.category ? "e.g., MSP, Jakarta, etc." : "Select category first"}
                    disabled={!formData.category}
                    required
                  />
                </div>
                {formData.category && formData.name && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Full name: <span className="font-medium">{formData.category} {formData.name}</span>
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="capacity">Capacity</Label>
                <Input
                  id="capacity"
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 10 })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Create Room</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Room Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Room</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <Label htmlFor="edit-category">Class *</Label>
                <Select
                  value={editFormData.category}
                  onValueChange={(value) => setEditFormData({ ...editFormData, category: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROOM_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-name">Room Name *</Label>
                <div className="flex items-center gap-2">
                  {editFormData.category && (
                    <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                      {editFormData.category}
                    </span>
                  )}
                  <Input
                    id="edit-name"
                    value={editFormData.name}
                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                    placeholder={editFormData.category ? "e.g., MSP, Jakarta, etc." : "Select category first"}
                    disabled={!editFormData.category}
                    required
                  />
                </div>
                {editFormData.category && editFormData.name && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Full name: <span className="font-medium">{editFormData.category} {editFormData.name}</span>
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-capacity">Capacity</Label>
                <Input
                  id="edit-capacity"
                  type="number"
                  value={editFormData.capacity}
                  onChange={(e) => setEditFormData({ ...editFormData, capacity: parseInt(e.target.value) || 10 })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Room</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{roomToDelete?.name}"? This will also remove all associated lessons and schedules. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
