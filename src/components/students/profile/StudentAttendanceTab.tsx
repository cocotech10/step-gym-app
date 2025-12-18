import { useEffect, useState } from "react";
import { format, startOfWeek, addDays } from "date-fns";
import { Check, X, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { AttendanceRecord } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

interface StudentAttendanceTabProps {
  studentId: string;
}

export function StudentAttendanceTab({ studentId }: StudentAttendanceTabProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchAttendance = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("attendance_records")
      .select("*")
      .eq("student_id", studentId)
      .order("date", { ascending: false });
    
    if (data) setRecords(data as AttendanceRecord[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchAttendance();
  }, [studentId]);

  const markAttendance = async (date: string, status: "present" | "absent") => {
    try {
      const existing = records.find(r => r.date === date);
      
      if (existing) {
        await supabase
          .from("attendance_records")
          .update({ status })
          .eq("id", existing.id);
      } else {
        await supabase.from("attendance_records").insert({
          student_id: studentId,
          date,
          status,
        });
      }

      toast({ title: `Marked as ${status}` });
      fetchAttendance();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const presentCount = records.filter(r => r.status === "present").length;
  const absentCount = records.filter(r => r.status === "absent").length;

  // Get current week dates
  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-status-active">
          <CardContent className="pt-6">
            <div className="text-3xl font-bold">{presentCount}</div>
            <p className="text-muted-foreground">Total Present</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-status-inactive">
          <CardContent className="pt-6">
            <div className="text-3xl font-bold">{absentCount}</div>
            <p className="text-muted-foreground">Total Absent</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-primary">
          <CardContent className="pt-6">
            <div className="text-3xl font-bold">{presentCount + absentCount}</div>
            <p className="text-muted-foreground">Total Records</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly View */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            This Week
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {weekDates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const record = records.find(r => r.date === dateStr);
              const isToday = format(today, "yyyy-MM-dd") === dateStr;
              const isFuture = date > today;

              return (
                <div 
                  key={dateStr} 
                  className={`p-3 rounded-lg text-center ${isToday ? "ring-2 ring-primary" : ""} ${isFuture ? "bg-muted/50" : "bg-muted"}`}
                >
                  <p className="text-xs text-muted-foreground">{format(date, "EEE")}</p>
                  <p className="font-medium">{format(date, "d")}</p>
                  {!isFuture && (
                    <div className="flex gap-1 mt-2 justify-center">
                      <Button
                        size="icon"
                        variant={record?.status === "present" ? "default" : "outline"}
                        className="h-6 w-6"
                        onClick={() => markAttendance(dateStr, "present")}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon"
                        variant={record?.status === "absent" ? "destructive" : "outline"}
                        className="h-6 w-6"
                        onClick={() => markAttendance(dateStr, "absent")}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Attendance History */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center py-4 text-muted-foreground">Loading...</p>
          ) : records.length === 0 ? (
            <p className="text-center py-4 text-muted-foreground">No attendance records</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.slice(0, 20).map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>
                      {format(new Date(record.date), "EEEE, MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={record.status === "present" ? "default" : "destructive"}
                        className={record.status === "present" ? "bg-status-active" : ""}
                      >
                        {record.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {record.start_time && record.end_time
                        ? `${record.start_time} - ${record.end_time}`
                        : "-"}
                    </TableCell>
                    <TableCell>{record.notes || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
