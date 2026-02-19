import { Staff } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const classCategoryColors: Record<string, string> = {
  BABY: "bg-pink-100 text-pink-700",
  TODDLER: "bg-yellow-100 text-yellow-700",
  KIDS: "bg-blue-100 text-blue-700",
  PRETEEN: "bg-purple-100 text-purple-700",
};

interface StaffTableProps {
  staff: Staff[];
  loading: boolean;
  onStaffClick: (staffId: string) => void;
}

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  administrator: "Administrator",
  teacher: "Teacher",
};

export function StaffTable({ staff, loading, onStaffClick }: StaffTableProps) {
  if (loading) {
    return (
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden sm:table-cell">Class</TableHead>
              <TableHead className="min-w-[120px] hidden md:table-cell">Phone</TableHead>
              <TableHead className="min-w-[150px] hidden lg:table-cell">Rooms</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                </TableCell>
                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                <TableCell><Skeleton className="h-6 w-16" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (staff.length === 0) {
    return (
      <div className="border rounded-lg p-8 text-center text-muted-foreground">
        No staff members found
      </div>
    );
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[180px]">Name</TableHead>
              <TableHead className="min-w-[100px]">Role</TableHead>
              <TableHead className="min-w-[90px] hidden sm:table-cell">Class</TableHead>
              <TableHead className="min-w-[120px] hidden md:table-cell">Phone</TableHead>
              <TableHead className="min-w-[150px] hidden lg:table-cell">Rooms</TableHead>
              <TableHead className="min-w-[80px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((s) => (
              <TableRow 
                key={s.id} 
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => onStaffClick(s.id)}
              >
                <TableCell>
                  <div className="flex items-center gap-2 md:gap-3">
                    <Avatar className="h-8 w-8 md:h-10 md:w-10 shrink-0">
                      <AvatarImage src={s.photo_url || undefined} />
                      <AvatarFallback>
                        {s.name?.charAt(0)?.toUpperCase() || "S"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{s.name}</p>
                      <p className="text-xs md:text-sm text-muted-foreground">{s.employee_code}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">
                    {roleLabels[s.role] || s.role}
                  </Badge>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {s.class_category ? (
                    <Badge className={cn("text-xs", classCategoryColors[s.class_category] || "bg-muted text-muted-foreground")}>
                      {s.class_category}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">{s.phone_number || "-"}</TableCell>
                <TableCell className="hidden lg:table-cell">
                  <div className="flex flex-wrap gap-1">
                    {s.rooms && s.rooms.length > 0 ? (
                      s.rooms.slice(0, 2).map((room) => (
                        <Badge key={room.id} variant="secondary" className="text-xs">
                          {room.name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                    {s.rooms && s.rooms.length > 2 && (
                      <Badge variant="secondary" className="text-xs">
                        +{s.rooms.length - 2}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={s.status === "active" ? "default" : "secondary"}
                    className={cn("text-xs", s.status === "active" ? "bg-green-500" : "")}
                  >
                    {s.status === "active" ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
