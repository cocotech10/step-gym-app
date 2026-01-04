import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Sparkles, X, Plus, Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Domain {
  id: string;
  name: string;
}

const EditObjective = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [exercise, setExercise] = useState("");
  const [selectedDomains, setSelectedDomains] = useState<Domain[]>([]);
  const [newDomain, setNewDomain] = useState("");
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const { data: objective, isLoading: loadingObjective } = useQuery({
    queryKey: ["objective", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("objectives")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: objectiveDomains } = useQuery({
    queryKey: ["objective-domains", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("objective_domains")
        .select("domain_id, domains(id, name)")
        .eq("objective_id", id);
      if (error) throw error;
      return (data || []).map((d: any) => d.domains).filter(Boolean) as Domain[];
    },
    enabled: !!id,
  });

  const { data: domains = [] } = useQuery({
    queryKey: ["domains"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("domains")
        .select("*")
        .order("name");
      if (error) throw error;
      return data as Domain[];
    },
  });

  useEffect(() => {
    if (objective) {
      setTitle(objective.title || "");
      setExercise(objective.exercise_enhanced || objective.exercise_raw);
    }
  }, [objective]);

  useEffect(() => {
    if (objectiveDomains) {
      setSelectedDomains(objectiveDomains);
    }
  }, [objectiveDomains]);

  const createDomainMutation = useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase
        .from("domains")
        .insert({ name })
        .select()
        .single();
      if (error) throw error;
      return data as Domain;
    },
    onSuccess: (newDomain) => {
      queryClient.invalidateQueries({ queryKey: ["domains"] });
      setSelectedDomains((prev) => [...prev, newDomain]);
      setNewDomain("");
      toast.success("Domain created");
    },
    onError: () => {
      toast.error("Failed to create domain");
    },
  });

  const handleSelectDomain = (domainId: string) => {
    if (domainId === "new") return;
    const domain = domains.find((d) => d.id === domainId);
    if (domain && !selectedDomains.find((d) => d.id === domain.id)) {
      setSelectedDomains((prev) => [...prev, domain]);
    }
  };

  const handleRemoveDomain = (domainId: string) => {
    setSelectedDomains((prev) => prev.filter((d) => d.id !== domainId));
  };

  const handleCreateDomain = () => {
    if (newDomain.trim()) {
      createDomainMutation.mutate(newDomain.trim());
    }
  };

  const handleEnhance = async () => {
    if (!exercise.trim()) {
      toast.error("Please enter an exercise first");
      return;
    }

    setIsEnhancing(true);
    try {
      const { data, error } = await supabase.functions.invoke("enhance-objective", {
        body: { exercise },
      });

      if (error) throw error;

      if (data.enhanced) {
        setExercise(data.enhanced);
        toast.success("Exercise enhanced with AI");
      }
    } catch (error) {
      console.error("Error enhancing:", error);
      toast.error("Failed to enhance exercise");
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    if (!exercise.trim() || !id) {
      toast.error("Please enter an exercise");
      return;
    }

    setIsSaving(true);
    try {
      // Update the objective
      const { error: objectiveError } = await supabase
        .from("objectives")
        .update({
          title: title.trim(),
          exercise_enhanced: exercise,
        })
        .eq("id", id);

      if (objectiveError) throw objectiveError;

      // Delete existing domain links
      await supabase.from("objective_domains").delete().eq("objective_id", id);

      // Create new domain links
      if (selectedDomains.length > 0) {
        const domainLinks = selectedDomains.map((domain) => ({
          objective_id: id,
          domain_id: domain.id,
        }));

        const { error: linkError } = await supabase
          .from("objective_domains")
          .insert(domainLinks);

        if (linkError) throw linkError;
      }

      toast.success("Objective updated successfully");
      navigate("/objectives");
    } catch (error) {
      console.error("Error saving:", error);
      toast.error("Failed to update objective");
    } finally {
      setIsSaving(false);
    }
  };

  const availableDomains = domains.filter(
    (d) => !selectedDomains.find((sd) => sd.id === d.id)
  );

  if (loadingObjective) {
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
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/objectives")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Edit Objective</h1>
            <p className="text-muted-foreground">
              Update the exercise objective
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Objective Title</CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                placeholder="Enter objective title... (e.g., Side Jump: Noodle Obstacle Avoidance)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-lg"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Domain Tags</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Select existing domain</Label>
                  <Select onValueChange={handleSelectDomain}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a domain..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableDomains.map((domain) => (
                        <SelectItem key={domain.id} value={domain.id}>
                          {domain.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Or create new domain</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter new domain name..."
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleCreateDomain()}
                    />
                    <Button
                      variant="outline"
                      onClick={handleCreateDomain}
                      disabled={!newDomain.trim() || createDomainMutation.isPending}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {selectedDomains.length > 0 && (
                <div className="space-y-2">
                  <Label>Selected domains</Label>
                  <div className="flex flex-wrap gap-2">
                    {selectedDomains.map((domain) => (
                      <Badge
                        key={domain.id}
                        variant="secondary"
                        className="flex items-center gap-1"
                      >
                        {domain.name}
                        <button
                          onClick={() => handleRemoveDomain(domain.id)}
                          className="ml-1 hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Exercise Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Enter the exercise description..."
                value={exercise}
                onChange={(e) => setExercise(e.target.value)}
                className="min-h-[400px] font-mono text-sm"
              />

              <Button
                variant="outline"
                onClick={handleEnhance}
                disabled={isEnhancing || !exercise.trim()}
              >
                {isEnhancing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enhancing...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Enhance with AI
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => navigate("/objectives")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !title.trim() || !exercise.trim()}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Update Objective"
            )}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default EditObjective;
