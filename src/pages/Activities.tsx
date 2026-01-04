import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Activity {
  id: string;
  exercise_raw: string;
  exercise_enhanced: string | null;
  created_at: string;
  domains: { id: string; name: string }[];
}

const Activities = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: activities = [], isLoading } = useQuery({
    queryKey: ["activities"],
    queryFn: async () => {
      const { data: activitiesData, error: activitiesError } = await supabase
        .from("activities")
        .select("*")
        .order("created_at", { ascending: false });

      if (activitiesError) throw activitiesError;

      const activitiesWithDomains = await Promise.all(
        (activitiesData || []).map(async (activity) => {
          const { data: domainLinks } = await supabase
            .from("activity_domains")
            .select("domain_id, domains(id, name)")
            .eq("activity_id", activity.id);

          const domains = (domainLinks || [])
            .map((link: any) => link.domains)
            .filter(Boolean);

          return { ...activity, domains };
        })
      );

      return activitiesWithDomains as Activity[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("activities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast.success("Activity deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete activity");
    },
  });

  const getExercisePreview = (activity: Activity) => {
    const text = activity.exercise_enhanced || activity.exercise_raw;
    const lines = text.split("\n");
    const deskripsiLine = lines.find((line) =>
      line.toLowerCase().startsWith("deskripsi:")
    );
    if (deskripsiLine) {
      return deskripsiLine.substring(10).trim().slice(0, 150) + "...";
    }
    return text.slice(0, 150) + "...";
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Activities</h1>
            <p className="text-muted-foreground">
              Manage your activity library
            </p>
          </div>
          <Button onClick={() => navigate("/activities/create")}>
            <Plus className="mr-2 h-4 w-4" />
            Create Activity
          </Button>
        </div>

        {activities.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <p className="text-muted-foreground mb-4">No activities yet</p>
              <Button onClick={() => navigate("/activities/create")}>
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Activity
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activities.map((activity) => (
              <Card key={activity.id} className="flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex flex-wrap gap-1">
                      {activity.domains.map((domain) => (
                        <Badge key={domain.id} variant="secondary">
                          {domain.name}
                        </Badge>
                      ))}
                      {activity.domains.length === 0 && (
                        <Badge variant="outline">No domains</Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          navigate(`/activities/${activity.id}/edit`)
                        }
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Activity</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this activity?
                              This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteMutation.mutate(activity.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm text-muted-foreground">
                    {getExercisePreview(activity)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Activities;
