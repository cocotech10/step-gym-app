import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus, Target, Trash2, Edit } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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

interface Domain {
  id: string;
  name: string;
}

interface Objective {
  id: string;
  exercise_raw: string;
  exercise_enhanced: string | null;
  created_at: string;
  domains: Domain[];
}

const Objectives = () => {
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: objectives, isLoading, refetch } = useQuery({
    queryKey: ["objectives"],
    queryFn: async () => {
      const { data: objectivesData, error: objectivesError } = await supabase
        .from("objectives")
        .select("*")
        .order("created_at", { ascending: false });

      if (objectivesError) throw objectivesError;

      // Fetch domains for each objective
      const objectivesWithDomains: Objective[] = await Promise.all(
        (objectivesData || []).map(async (obj) => {
          const { data: domainsData } = await supabase
            .from("objective_domains")
            .select("domain_id, domains(id, name)")
            .eq("objective_id", obj.id);

          const domains = (domainsData || []).map((d: any) => d.domains).filter(Boolean);
          return { ...obj, domains };
        })
      );

      return objectivesWithDomains;
    },
  });

  const handleDelete = async () => {
    if (!deleteId) return;

    const { error } = await supabase
      .from("objectives")
      .delete()
      .eq("id", deleteId);

    if (error) {
      toast.error("Failed to delete objective");
    } else {
      toast.success("Objective deleted successfully");
      refetch();
    }
    setDeleteId(null);
  };

  const getExercisePreview = (objective: Objective) => {
    const text = objective.exercise_enhanced || objective.exercise_raw;
    const lines = text.split("\n").filter((line) => line.trim());
    const firstLine = lines[0] || "";
    return firstLine.length > 150 ? firstLine.substring(0, 150) + "..." : firstLine;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Objectives</h1>
            <p className="text-muted-foreground">
              Manage your exercise objectives library
            </p>
          </div>
          <Button onClick={() => navigate("/objectives/create")}>
            <Plus className="mr-2 h-4 w-4" />
            Create Objective
          </Button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-4 bg-muted rounded w-3/4" />
                </CardHeader>
                <CardContent>
                  <div className="h-20 bg-muted rounded" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : objectives && objectives.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {objectives.map((objective) => (
              <Card key={objective.id} className="relative group">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Target className="h-5 w-5 text-primary" />
                      <CardTitle className="text-sm font-medium">
                        Objective
                      </CardTitle>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => navigate(`/objectives/${objective.id}/edit`)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeleteId(objective.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground line-clamp-4">
                    {getExercisePreview(objective)}
                  </p>
                  {objective.domains.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {objective.domains.map((domain) => (
                        <Badge key={domain.id} variant="secondary" className="text-xs">
                          {domain.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="flex flex-col items-center justify-center py-12">
            <Target className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No objectives yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first objective to get started
            </p>
            <Button onClick={() => navigate("/objectives/create")}>
              <Plus className="mr-2 h-4 w-4" />
              Create Objective
            </Button>
          </Card>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Objective</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this objective? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default Objectives;
