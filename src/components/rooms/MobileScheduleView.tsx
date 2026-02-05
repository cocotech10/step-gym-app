import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, startOfWeek, endOfWeek, addWeeks, isSameDay, isWithinInterval, addDays } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, DoorOpen, Clock, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Room } from "@/types/database";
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

interface MobileScheduleViewProps {
  rooms: Room[];
  roomLessons: RoomLesson[];
  onAddRoom: () => void;
}

export function MobileScheduleView({ rooms, roomLessons, onAddRoom }: MobileScheduleViewProps) {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Generate weeks for the current month view (show 6 weeks centered around current date)
  const generateWeeks = () => {
    const weeks = [];
    const startDate = startOfWeek(currentMonth, { weekStartsOn: 1 });
    
    for (let i = -1; i < 5; i++) {
      const weekStart = addWeeks(startDate, i);
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      weeks.push({ start: weekStart, end: weekEnd });
    }
    return weeks;
  };

  const weeks = generateWeeks();

  // Get lessons within a week
  const getLessonsInWeek = (weekStart: Date, weekEnd: Date) => {
    return roomLessons.filter((lesson) => {
      const lessonDate = new Date(lesson.lesson_date);
      return isWithinInterval(lessonDate, { start: weekStart, end: weekEnd });
    });
  };

  // Group lessons by date
  const groupLessonsByDate = (lessons: RoomLesson[]) => {
    const grouped: Record<string, RoomLesson[]> = {};
    lessons.forEach((lesson) => {
      if (!grouped[lesson.lesson_date]) {
        grouped[lesson.lesson_date] = [];
      }
      grouped[lesson.lesson_date].push(lesson);
    });
    
    // Sort by date
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));
  };

  const formatWeekRange = (start: Date, end: Date) => {
    const startDay = format(start, "d");
    const endDay = format(end, "d");
    const month = format(end, "MMM");
    return `${startDay}-${endDay} ${month}`;
  };

  return (
    <div className="space-y-4">
      {/* Header with Month/Year and Calendar Picker */}
      <div className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth(addWeeks(currentMonth, -4))}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" className="text-lg font-semibold">
                <CalendarDays className="h-5 w-5 mr-2" />
                {format(currentMonth, "MMMM yyyy", { locale: idLocale })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={currentMonth}
                onSelect={(date) => {
                  if (date) {
                    setCurrentMonth(date);
                    setCalendarOpen(false);
                  }
                }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth(addWeeks(currentMonth, 4))}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground text-center">
          {rooms.length} room{rooms.length !== 1 ? "s" : ""} • Tap lesson for details
        </p>
      </div>

      {/* Schedule List by Week */}
      <div className="space-y-1">
        {weeks.map((week, weekIndex) => {
          const weekLessons = getLessonsInWeek(week.start, week.end);
          const groupedByDate = groupLessonsByDate(weekLessons);

          return (
            <div key={weekIndex}>
              {/* Week Header */}
              <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-10 py-2 px-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {formatWeekRange(week.start, week.end)}
                </span>
              </div>

              {/* Days with Lessons */}
              {groupedByDate.length === 0 ? (
                <div className="flex items-start gap-4 py-3 px-1 border-b border-border/30">
                  <div className="w-12 text-center flex-shrink-0">
                    <div className="text-xs font-medium text-muted-foreground">
                      {format(week.start, "EEE", { locale: idLocale })}
                    </div>
                    <div className="h-10 w-10 mx-auto rounded-full bg-muted/30 flex items-center justify-center text-muted-foreground text-lg">
                      {format(week.start, "d")}
                    </div>
                  </div>
                  <div className="flex-1 py-2 text-sm text-muted-foreground">
                    No lessons scheduled
                  </div>
                </div>
              ) : (
                groupedByDate.map(([dateStr, lessons]) => {
                  const date = new Date(dateStr);
                  const isToday = isSameDay(date, new Date());

                  return (
                    <div key={dateStr} className="flex items-start gap-4 py-3 px-1 border-b border-border/30">
                      {/* Date Column */}
                      <div className="w-12 text-center flex-shrink-0">
                        <div className="text-xs font-medium text-muted-foreground">
                          {format(date, "EEE", { locale: idLocale })}
                        </div>
                        <div className={`h-10 w-10 mx-auto rounded-full flex items-center justify-center text-lg font-medium ${
                          isToday 
                            ? "bg-primary text-primary-foreground" 
                            : ""
                        }`}>
                          {format(date, "d")}
                        </div>
                      </div>

                      {/* Lessons Column */}
                      <div className="flex-1 space-y-2">
                        {lessons
                          .sort((a, b) => a.start_time.localeCompare(b.start_time))
                          .map((lesson) => {
                            const room = rooms.find(r => r.id === lesson.room_id);
                            const lessonLabel = lesson.lesson?.name || lesson.title || "Lesson";
                            
                            return (
                              <Popover key={lesson.id}>
                                <PopoverTrigger asChild>
                                  <div
                                    className={`rounded-lg px-3 py-2 cursor-pointer ${
                                      lesson.lesson_id 
                                        ? getLessonColorClasses(lesson.lesson_id)
                                        : "bg-primary/10 text-primary"
                                    }`}
                                  >
                                    <div className="font-medium text-sm truncate">
                                      {lessonLabel}
                                    </div>
                                    <div className="text-xs opacity-80 flex items-center gap-2 flex-wrap">
                                      <span>{lesson.start_time.slice(0, 5)} - {lesson.end_time.slice(0, 5)}</span>
                                      {room && (
                                        <span className="truncate">• {room.name}</span>
                                      )}
                                    </div>
                                  </div>
                                </PopoverTrigger>
                                <PopoverContent className="w-64 p-3 z-50">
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
                                      <span>{room?.name}</span>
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
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Action Button */}
      <Button
        onClick={onAddRoom}
        size="icon"
        className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-50"
      >
        <Plus className="h-6 w-6" />
      </Button>
    </div>
  );
}
