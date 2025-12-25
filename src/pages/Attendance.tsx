import { useEffect, useState } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, getDay } from "date-fns";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { AttendanceRecord, StudentSchedule, Student } from "@/types/database";
import { cn } from "@/lib/utils";

export default function Attendance() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [schedules, setSchedules] = useState<(StudentSchedule & { student: Student })[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<(AttendanceRecord & { student: Student })[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const fetchSchedulesForDate = async (date: Date) => {
    const dayOfWeek = getDay(date);
    const dateStr = format(date, "yyyy-MM-dd");

    const [schedulesRes, attendanceRes] = await Promise.all([
      supabase
        .from("student_schedules")
        .select(`*, student:students(*)`)
        .eq("day_of_week", dayOfWeek)
        .eq("is_active", true),
      supabase
        .from("attendance_records")
        .select(`*, student:students(*)`)
        .eq("date", dateStr),
    ]);

    if (schedulesRes.data) {
      setSchedules(schedulesRes.data as (StudentSchedule & { student: Student })[]);
    }
    if (attendanceRes.data) {
      setAttendanceRecords(attendanceRes.data as (AttendanceRecord & { student: Student })[]);
    }
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    fetchSchedulesForDate(date);
    setDialogOpen(true);
  };

  // Count schedules per day of week for the calendar
  const [scheduleCounts, setScheduleCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    const fetchScheduleCounts = async () => {
      const { data } = await supabase
        .from("student_schedules")
        .select("day_of_week")
        .eq("is_active", true);
      
      if (data) {
        const counts: Record<number, number> = {};
        data.forEach(s => {
          counts[s.day_of_week] = (counts[s.day_of_week] || 0) + 1;
        });
        setScheduleCounts(counts);
      }
    };
    fetchScheduleCounts();
  }, []);

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Calculate starting day offset
  const startDayOfWeek = getDay(monthStart);

  const weekDaysMobile = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl md:text-2xl font-bold">Attendance Calendar</h1>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
            <CardTitle className="text-base md:text-lg">{format(currentMonth, "MMMM yyyy")}</CardTitle>
            <div className="flex gap-1 md:gap-2">
              <Button 
                variant="outline" 
                size="icon"
                className="h-8 w-8 md:h-10 md:w-10"
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button 
                variant="outline" 
                size="icon"
                className="h-8 w-8 md:h-10 md:w-10"
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-2 md:px-6">
            {/* Week days header */}
            <div className="grid grid-cols-7 gap-0.5 md:gap-1 mb-1 md:mb-2">
              {weekDays.map((day, i) => (
                <div key={day} className="text-center text-xs md:text-sm font-medium text-muted-foreground py-1 md:py-2">
                  <span className="hidden sm:inline">{day}</span>
                  <span className="sm:hidden">{weekDaysMobile[i]}</span>
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-0.5 md:gap-1">
              {/* Empty cells for days before month start */}
              {Array.from({ length: startDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}
              
              {/* Day cells */}
              {days.map((day) => {
                const dayOfWeek = getDay(day);
                const count = scheduleCounts[dayOfWeek] || 0;
                const isToday = isSameDay(day, new Date());

                return (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      "aspect-square p-0.5 md:p-1 border rounded-md cursor-pointer hover:bg-muted/50 transition-colors",
                      isToday && "ring-2 ring-primary",
                      !isSameMonth(day, currentMonth) && "text-muted-foreground"
                    )}
                    onClick={() => handleDateClick(day)}
                  >
                    <div className="h-full flex flex-col">
                      <span className="text-xs md:text-sm font-medium">{format(day, "d")}</span>
                      {count > 0 && (
                        <div className="flex-1 flex items-end">
                          <Badge variant="secondary" className="text-[10px] md:text-xs px-1 md:px-2">
                            <Users className="h-2.5 w-2.5 md:h-3 md:w-3 mr-0.5 md:mr-1" />
                            {count}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Day Detail Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-[95vw] md:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-base md:text-lg">
                {selectedDate && format(selectedDate, "EEE, MMM d, yyyy")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <h4 className="font-medium text-sm md:text-base">Scheduled Students ({schedules.length})</h4>
              {schedules.length === 0 ? (
                <p className="text-muted-foreground text-sm">No students scheduled for this day</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[120px]">Student</TableHead>
                        <TableHead className="min-w-[100px]">Time</TableHead>
                        <TableHead className="min-w-[80px]">Attendance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schedules.map((schedule) => {
                        const attendance = attendanceRecords.find(
                          a => a.student_id === schedule.student_id
                        );
                        return (
                          <TableRow key={schedule.id}>
                            <TableCell className="font-medium text-sm">
                              {schedule.student?.student_name}
                            </TableCell>
                            <TableCell className="text-xs md:text-sm">
                              {schedule.start_time} - {schedule.end_time}
                            </TableCell>
                            <TableCell>
                              {attendance ? (
                                <Badge 
                                  variant={attendance.status === "present" ? "default" : "destructive"}
                                  className={cn("text-xs", attendance.status === "present" ? "bg-status-active" : "")}
                                >
                                  {attendance.status}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs">Not marked</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
