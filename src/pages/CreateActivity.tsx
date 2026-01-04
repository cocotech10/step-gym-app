import { useState } from "react";
import { useNavigate } from "react-router-dom";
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

// Helper function to make URLs clickable
const linkifyText = (text: string) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  
  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary/80"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const CreateActivity = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [exercise, setExercise] = useState("");
  const [selectedDomains, setSelectedDomains] = useState<Domain[]>([]);
  const [newDomain, setNewDomain] = useState("");
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
      const { data, error } = await supabase.functions.invoke("enhance-activity", {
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
    if (!exercise.trim()) {
      toast.error("Please enter an exercise");
      return;
    }

    setIsSaving(true);
    try {
      const { data: activity, error: activityError } = await supabase
        .from("activities")
        .insert({
          exercise_raw: exercise,
          exercise_enhanced: exercise,
        })
        .select()
        .single();

      if (activityError) throw activityError;

      if (selectedDomains.length > 0) {
        const domainLinks = selectedDomains.map((domain) => ({
          activity_id: activity.id,
          domain_id: domain.id,
        }));

        const { error: linkError } = await supabase
          .from("activity_domains")
          .insert(domainLinks);

        if (linkError) throw linkError;
      }

      toast.success("Activity created successfully");
      navigate("/activities");
    } catch (error) {
      console.error("Error saving:", error);
      toast.error("Failed to create activity");
    } finally {
      setIsSaving(false);
    }
  };

  const availableDomains = domains.filter(
    (d) => !selectedDomains.find((sd) => sd.id === d.id)
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/activities")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Create Activity</h1>
            <p className="text-muted-foreground">
              Add a new activity to your library
            </p>
          </div>
        </div>

        <div className="space-y-6">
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
                placeholder="Enter the activity exercise description... (e.g., Melompat ke samping untuk menghindari rintangan)

You can also include links like https://example.com/video which will be clickable."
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
          <Button variant="outline" onClick={() => navigate("/activities")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !exercise.trim()}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Activity"
            )}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CreateActivity;
