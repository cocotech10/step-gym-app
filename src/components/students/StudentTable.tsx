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
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Student Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Room</TableHead>
            <TableHead>Admission No.</TableHead>
            <TableHead>Registration Date</TableHead>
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
                <div>
                  <p className="font-medium">{student.student_name}</p>
                  {student.preferred_name && (
                    <p className="text-sm text-muted-foreground">
                      "{student.preferred_name}"
                    </p>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge className={cn("capitalize", statusVariants[student.status])}>
                  {student.status.replace("_", " ")}
                </Badge>
              </TableCell>
              <TableCell>{student.room?.name || "-"}</TableCell>
              <TableCell>{student.admission_number || "-"}</TableCell>
              <TableCell>
                {student.registration_date 
                  ? new Date(student.registration_date).toLocaleDateString()
                  : "-"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
