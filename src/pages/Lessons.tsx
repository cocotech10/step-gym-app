import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, BookOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface Lesson {
  id: string;
  name: string;
  code: string;
  period_start_date: string;
  period_end_date: string;
  created_at: string;
}

export default function Lessons() {
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchLessons = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (data) setLessons(data as Lesson[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchLessons();
  }, []);

  const filteredLessons = lessons.filter(lesson => 
    lesson.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lesson.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Lessons</h1>
          <Button onClick={() => navigate("/lessons/create")}>
            <Plus className="h-4 w-4 mr-2" />
            Create Lesson
          </Button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search lessons by name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : filteredLessons.length === 0 ? (
          <Card className="p-8 text-center">
            <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">
              {searchQuery ? "No lessons found matching your search" : "No lessons found. Create your first lesson!"}
            </p>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>All Lessons</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLessons.map((lesson) => (
                    <TableRow 
                      key={lesson.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/lessons/${lesson.id}`)}
                    >
                      <TableCell className="font-medium">{lesson.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{lesson.code}</Badge>
                      </TableCell>
                      <TableCell>
                        {format(new Date(lesson.period_start_date), "dd MMM yyyy")} - {format(new Date(lesson.period_end_date), "dd MMM yyyy")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(lesson.created_at), "dd MMM yyyy")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}