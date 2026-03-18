import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Users, Calendar, ChevronRight, Trash2, Pencil, Search } from "lucide-react";
import { ManageFMSDialog } from "@/components/progress/ManageFMSDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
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

interface ProgressEvaluation {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  evaluation_date: string | null;
}

interface EvaluationStudent {
  id: string;
  student_id: string;
  student: {
    id: string;
    student_name: string;
    preferred_name: string | null;
    photo_url: string | null;
  };
}

export default function Progress() {
  const navigate = useNavigate();
  const [evaluations, setEvaluations] = useState<ProgressEvaluation[]>([]);
  const [evaluationStudents, setEvaluationStudents] = useState<Record<string, EvaluationStudent[]>>({});
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchEvaluations = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("progress_evaluations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Failed to load progress evaluations");
      console.error(error);
    } else {
      setEvaluations(data || []);
      
      // Fetch all evaluation students in a single query
      if (data && data.length > 0) {
        const evaluationIds = data.map(e => e.id);
        const { data: allStudents } = await supabase
          .from("progress_evaluation_students")
          .select(`
            id,
            student_id,
            progress_evaluation_id,
            student:students(id, student_name, preferred_name, photo_url)
          `)
          .in("progress_evaluation_id", evaluationIds);

        const studentsMap: Record<string, EvaluationStudent[]> = {};
        for (const s of (allStudents || [])) {
          const evalId = (s as any).progress_evaluation_id;
          if (!studentsMap[evalId]) studentsMap[evalId] = [];
          studentsMap[evalId].push(s as unknown as EvaluationStudent);
        }
        
        setEvaluationStudents(studentsMap);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvaluations();
  }, []);

  const handleDelete = async (evaluationId: string) => {
    const { error } = await supabase
      .from("progress_evaluations")
      .delete()
      .eq("id", evaluationId);

    if (error) {
      toast.error("Failed to delete evaluation");
      console.error(error);
    } else {
      toast.success("Evaluation deleted");
      fetchEvaluations();
    }
    setDeleteId(null);
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  // Filter evaluations based on search query
  const filteredEvaluations = evaluations.filter((evaluation) => {
    const query = searchQuery.toLowerCase();
    const matchesName = evaluation.name.toLowerCase().includes(query);
    const students = evaluationStudents[evaluation.id] || [];
    const matchesStudent = students.some((es) => 
      es.student.student_name.toLowerCase().includes(query) ||
      (es.student.preferred_name && es.student.preferred_name.toLowerCase().includes(query))
    );
    return matchesName || matchesStudent;
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Progress Evaluations</h1>
            <p className="text-muted-foreground">Create and manage progress evaluations for students</p>
          </div>
          <div className="flex items-center gap-2">
            <ManageFMSDialog />
            <Button onClick={() => navigate("/progress/create")}>
              <Plus className="h-4 w-4 mr-2" />
              Add Evaluation
            </Button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by evaluation or student name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {loading ? (
          <div className="text-center py-8">Loading evaluations...</div>
        ) : evaluations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">No progress evaluations yet.</p>
              <Button onClick={() => navigate("/progress/create")}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Evaluation
              </Button>
            </CardContent>
          </Card>
        ) : filteredEvaluations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No evaluations match your search.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredEvaluations.map((evaluation) => {
              const students = evaluationStudents[evaluation.id] || [];
              const isExpanded = expandedId === evaluation.id;
              
              return (
                <Card key={evaluation.id} className="overflow-hidden">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-lg">{evaluation.name}</CardTitle>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>
                            {format(new Date(evaluation.evaluation_date || evaluation.created_at), "d MMM yyyy", { locale: idLocale })}
                          </span>
                        </div>
                        {evaluation.description && (
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                            {evaluation.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {students.length} student{students.length !== 1 ? "s" : ""}
                        </Badge>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => navigate(`/progress/${evaluation.id}/edit`)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon"
                          onClick={() => setDeleteId(evaluation.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  
                  {students.length > 0 && (
                    <CardContent className="pt-0">
                      <button
                        onClick={() => toggleExpand(evaluation.id)}
                        className="flex items-center gap-2 text-sm text-primary hover:underline"
                      >
                        <ChevronRight 
                          className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-90" : ""}`} 
                        />
                        {isExpanded ? "Hide students" : "Show students"}
                      </button>
                      
                      {isExpanded && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {students.map((es) => (
                            <div
                              key={es.id}
                              className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 cursor-pointer hover:bg-muted transition-colors"
                              onClick={() => navigate(`/students/${es.student.id}?tab=progress`)}
                            >
                              {es.student.photo_url ? (
                                <img
                                  src={es.student.photo_url}
                                  alt={es.student.student_name}
                                  className="h-8 w-8 rounded-full object-cover"
                                />
                              ) : (
                                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-medium">
                                  {es.student.student_name.charAt(0)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-sm truncate">
                                  {es.student.preferred_name || es.student.student_name}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Evaluation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this evaluation? This will also remove it from all assigned students' records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && handleDelete(deleteId)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
