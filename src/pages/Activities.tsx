import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, Loader2, Activity, ChevronDown, Search } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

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
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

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
      setDeleteId(null);
    },
    onError: () => {
      toast.error("Failed to delete activity");
      setDeleteId(null);
    },
  });

  const getActivityTitle = (activity: Activity) => {
    const text = activity.exercise_enhanced || activity.exercise_raw;
    const lines = text.split("\n").filter((line) => line.trim());
    const deskripsiLine = lines.find((line) =>
      line.toLowerCase().startsWith("deskripsi:")
    );
    if (deskripsiLine) {
      const desc = deskripsiLine.substring(10).trim();
      return desc.length > 80 ? desc.substring(0, 80) + "..." : desc;
    }
    const firstLine = lines[0] || "";
    return firstLine.length > 80 ? firstLine.substring(0, 80) + "..." : firstLine;
  };

  const getFullExercise = (activity: Activity) => {
    return activity.exercise_enhanced || activity.exercise_raw;
  };

  // Render text with clickable links
  const renderTextWithLinks = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);
    
    return parts.map((part, index) => {
      if (urlRegex.test(part)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline hover:text-primary/80"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  const filteredActivities = useMemo(() => {
    if (!searchQuery.trim()) return activities;
    
    const query = searchQuery.toLowerCase();
    return activities.filter((activity) => {
      const text = activity.exercise_enhanced || activity.exercise_raw;
      const descMatch = text.toLowerCase().includes(query);
      const domainMatch = activity.domains.some((domain) =>
        domain.name.toLowerCase().includes(query)
      );
      return descMatch || domainMatch;
    });
  }, [activities, searchQuery]);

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

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by description or domain..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {filteredActivities.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-12">
            <Activity className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No activities yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first activity to get started
            </p>
            <Button onClick={() => navigate("/activities/create")}>
              <Plus className="mr-2 h-4 w-4" />
              Create Activity
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredActivities.map((activity) => (
              <Card key={activity.id} className="relative">
                <Collapsible>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="h-5 w-5 text-primary shrink-0" />
                          <CardTitle className="text-lg font-semibold truncate">
                            {getActivityTitle(activity) || "Untitled Activity"}
                          </CardTitle>
                        </div>
                        {activity.domains.length > 0 && (
                          <div className="flex flex-wrap gap-1 ml-7">
                            {activity.domains.map((domain) => (
                              <Badge key={domain.id} variant="secondary" className="text-xs">
                                {domain.name}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => navigate(`/activities/${activity.id}/edit`)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => setDeleteId(activity.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <CollapsibleTrigger asChild>
                      <Button
                        variant="ghost"
                        className="w-full justify-between text-left h-auto py-2 px-3 font-normal text-sm text-muted-foreground hover:text-foreground"
                      >
                        <span>View Exercise Description</span>
                        <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200" />
                      </Button>
                    </CollapsibleTrigger>
                    
                    <CollapsibleContent>
                      <div className="bg-muted/50 rounded-md p-3 mt-2">
                        <div className="text-sm whitespace-pre-wrap font-sans text-muted-foreground">
                          {renderTextWithLinks(getFullExercise(activity))}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </CardContent>
                </Collapsible>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Activity</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this activity? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default Activities;
