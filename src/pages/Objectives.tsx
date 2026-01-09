import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus, Target, Trash2, Edit, ChevronDown, Search, Image, Video } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

interface Objective {
  id: string;
  title: string | null;
  exercise_raw: string;
  exercise_enhanced: string | null;
  media_urls: string[] | null;
  created_at: string;
}

const Objectives = () => {
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: objectives, isLoading, refetch } = useQuery({
    queryKey: ["objectives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("objectives")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Objective[];
    },
  });

  const filteredObjectives = useMemo(() => {
    if (!objectives || !searchQuery.trim()) return objectives;
    
    const query = searchQuery.toLowerCase();
    return objectives.filter((objective) => {
      return objective.title?.toLowerCase().includes(query);
    });
  }, [objectives, searchQuery]);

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

  const getExerciseTitle = (objective: Objective) => {
    // Use stored title if available
    if (objective.title) {
      return objective.title;
    }
    // Fallback to extracting from exercise text
    const text = objective.exercise_enhanced || objective.exercise_raw;
    const lines = text.split("\n").filter((line) => line.trim());
    const deskripsiLine = lines.find((line) => line.toLowerCase().startsWith("deskripsi:"));
    if (deskripsiLine) {
      const desc = deskripsiLine.substring(10).trim();
      return desc.length > 80 ? desc.substring(0, 80) + "..." : desc;
    }
    const firstLine = lines[0] || "";
    return firstLine.length > 80 ? firstLine.substring(0, 80) + "..." : firstLine;
  };

  const getFullExercise = (objective: Objective) => {
    return objective.exercise_enhanced || objective.exercise_raw;
  };

  const isVideo = (url: string) => {
    const videoExtensions = [".mp4", ".webm", ".mov", ".avi", ".mkv"];
    return videoExtensions.some((ext) => url.toLowerCase().includes(ext));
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

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="space-y-4">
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
        ) : filteredObjectives && filteredObjectives.length > 0 ? (
          <div className="space-y-4">
            {filteredObjectives.map((objective) => (
              <Card key={objective.id} className="relative">
                <Collapsible>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Target className="h-5 w-5 text-primary shrink-0" />
                          <CardTitle className="text-lg font-semibold truncate">
                            {objective.title || "Untitled Objective"}
                          </CardTitle>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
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
                      <div className="space-y-4 mt-2">
                        <div className="bg-muted/50 rounded-md p-3">
                          <pre className="text-sm whitespace-pre-wrap font-sans text-muted-foreground">
                            {getFullExercise(objective)}
                          </pre>
                        </div>
                        
                        {objective.media_urls && objective.media_urls.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-muted-foreground">Media</p>
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                              {objective.media_urls.map((url, index) => (
                                <div
                                  key={index}
                                  className="relative aspect-square rounded-lg overflow-hidden border bg-muted"
                                >
                                  {isVideo(url) ? (
                                    <div className="w-full h-full flex items-center justify-center bg-muted">
                                      <video
                                        src={url}
                                        className="w-full h-full object-cover"
                                        controls={false}
                                        muted
                                      />
                                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                        <Video className="h-6 w-6 text-white" />
                                      </div>
                                    </div>
                                  ) : (
                                    <img
                                      src={url}
                                      alt={`Media ${index + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                  <div className="absolute bottom-1 left-1 p-0.5 rounded-full bg-background/80">
                                    {isVideo(url) ? (
                                      <Video className="h-3 w-3" />
                                    ) : (
                                      <Image className="h-3 w-3" />
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </CardContent>
                </Collapsible>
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
