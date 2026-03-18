import { useNavigate } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Student } from "@/types/database";
import { cn } from "@/lib/utils";

interface StudentTableProps {
  students: Student[];
  loading: boolean;
}

const statusVariants = {
  active: "bg-status-active text-white",
  inactive: "bg-status-inactive text-white",
  on_hold: "bg-status-on-hold text-white",
};

export function StudentTable({ students, loading }: StudentTableProps) {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="bg-card rounded-lg shadow-sm p-8 text-center">
        <p className="text-muted-foreground">Loading students...</p>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="bg-card rounded-lg shadow-sm p-8 text-center">
        <p className="text-muted-foreground">No students found</p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[150px]">Student Name</TableHead>
              <TableHead className="min-w-[80px]">Status</TableHead>
              <TableHead className="min-w-[100px] hidden sm:table-cell">Room</TableHead>
              <TableHead className="min-w-[120px] hidden md:table-cell">Admission No.</TableHead>
              <TableHead className="min-w-[130px] hidden lg:table-cell">Registration Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((student) => (
              <TableRow 
                key={student.id} 
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => navigate(`/students/${student.id}`)}
              >
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      {student.photo_url ? (
                        <AvatarImage src={student.photo_url} alt={student.student_name} />
                      ) : null}
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                        {student.student_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{student.student_name}</p>
                      {student.preferred_name && (
                        <p className="text-sm text-muted-foreground">
                          "{student.preferred_name}"
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground sm:hidden">
                        {student.room?.name || "No room"}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className={cn("capitalize text-xs", statusVariants[student.status])}>
                    {student.status.replace("_", " ")}
                  </Badge>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{student.room?.name || "-"}</TableCell>
                <TableCell className="hidden md:table-cell">{student.admission_number || "-"}</TableCell>
                <TableCell className="hidden lg:table-cell">
                  {student.registration_date 
                    ? new Date(student.registration_date).toLocaleDateString()
                    : "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
