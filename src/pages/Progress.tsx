import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Users, Calendar, ChevronRight, Trash2, Search, Loader2, Settings2 } from "lucide-react";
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

const PAGE_SIZE = 20;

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
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<ProgressEvaluation[] | null>(null);
  const [searchStudents, setSearchStudents] = useState<Record<string, EvaluationStudent[]>>({});
  const sentinelRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const fetchStudentsForEvaluations = async (evaluationIds: string[]) => {
    if (evaluationIds.length === 0) return {};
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
    return studentsMap;
  };

  const fetchEvaluations = useCallback(async (offset: number) => {
    if (offset === 0) setLoading(true);
    else setLoadingMore(true);

    const { data, error } = await supabase
      .from("progress_evaluations")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      toast.error("Failed to load progress evaluations");
      console.error(error);
    } else {
      const newData = data || [];
      setHasMore(newData.length === PAGE_SIZE);

      const studentsMap = await fetchStudentsForEvaluations(newData.map(e => e.id));

      if (offset === 0) {
        setEvaluations(newData);
        setEvaluationStudents(studentsMap);
      } else {
        setEvaluations(prev => [...prev, ...newData]);
        setEvaluationStudents(prev => ({ ...prev, ...studentsMap }));
      }
    }

    if (offset === 0) setLoading(false);
    else setLoadingMore(false);
  }, []);

  useEffect(() => {
    fetchEvaluations(0);
  }, [fetchEvaluations]);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    if (searchQuery) return; // No infinite scroll during search
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          fetchEvaluations(evaluations.length);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, evaluations.length, fetchEvaluations, searchQuery]);

  // Server-side search with debounce
  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (!searchQuery.trim()) {
      setSearchResults(null);
      setSearchStudents({});
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      const query = searchQuery.trim();
      
      // Search evaluations by name
      const { data: evalData } = await supabase
        .from("progress_evaluations")
        .select("*")
        .ilike("name", `%${query}%`)
        .order("created_at", { ascending: false });

      // Also search by student name
      const { data: studentMatches } = await supabase
        .from("progress_evaluation_students")
        .select(`
          progress_evaluation_id,
          student:students!inner(student_name, preferred_name)
        `)
        .or(`student_name.ilike.%${query}%,preferred_name.ilike.%${query}%`, { referencedTable: "students" });

      const matchedEvalIds = new Set((studentMatches || []).map((s: any) => s.progress_evaluation_id));
      
      // Fetch evaluations matched by student name that aren't already in evalData
      const evalIds = (evalData || []).map(e => e.id);
      const extraIds = [...matchedEvalIds].filter(id => !evalIds.includes(id));
      
      let allEvals = evalData || [];
      if (extraIds.length > 0) {
        const { data: extraEvals } = await supabase
          .from("progress_evaluations")
          .select("*")
          .in("id", extraIds)
          .order("created_at", { ascending: false });
        allEvals = [...allEvals, ...(extraEvals || [])];
      }

      const studentsMap = await fetchStudentsForEvaluations(allEvals.map(e => e.id));
      setSearchResults(allEvals);
      setSearchStudents(studentsMap);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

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
      // Remove from local state
      setEvaluations(prev => prev.filter(e => e.id !== evaluationId));
      setEvaluationStudents(prev => {
        const next = { ...prev };
        delete next[evaluationId];
        return next;
      });
      if (searchResults) {
        setSearchResults(prev => prev ? prev.filter(e => e.id !== evaluationId) : null);
      }
    }
    setDeleteId(null);
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const isSearching = !!searchQuery.trim();
  const displayEvaluations = isSearching ? (searchResults || []) : evaluations;
  const displayStudents = isSearching ? searchStudents : evaluationStudents;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold">Progress Evaluations</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/progress/fms")}>
              <Settings2 className="h-4 w-4 mr-2" />
              Manage FMS Aspects
            </Button>
            <Button onClick={() => navigate("/progress/create")}>
              <Plus className="h-4 w-4 mr-2" />
              Add Evaluation
            </Button>
          </div>
        </div>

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
        ) : !isSearching && evaluations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">No progress evaluations yet.</p>
              <Button onClick={() => navigate("/progress/create")}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Evaluation
              </Button>
            </CardContent>
          </Card>
        ) : displayEvaluations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No evaluations match your search.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {displayEvaluations.map((evaluation) => {
              const students = displayStudents[evaluation.id] || [];
              const isExpanded = expandedId === evaluation.id;
              
              return (
                <Card
                  key={evaluation.id}
                  className="overflow-hidden cursor-pointer transition-colors hover:bg-muted/30"
                  onClick={() => navigate(`/progress/${evaluation.id}/edit`)}
                >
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
                          variant="destructive"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteId(evaluation.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  
                  {students.length > 0 && (
                    <CardContent className="pt-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(evaluation.id);
                        }}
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
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/students/${es.student.id}?tab=progress`);
                              }}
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

            {/* Infinite scroll sentinel */}
            {!isSearching && (
              <div ref={sentinelRef} className="py-4 text-center">
                {loadingMore && (
                  <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Loading more...</span>
                  </div>
                )}
              </div>
            )}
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
