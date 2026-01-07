import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Sparkles, Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SubAspectsSelector } from "@/components/objectives/SubAspectsSelector";
import { getCategoryForSubAspect } from "@/data/subAspects";

interface ObjectiveSections {
  deskripsi: string;
  fmsFocus: string;
  theWhy: string;
  selIntegration: string;
  realLifeApplication: string;
}

const parseExerciseToSections = (exercise: string): ObjectiveSections => {
  const sections: ObjectiveSections = {
    deskripsi: "",
    fmsFocus: "",
    theWhy: "",
    selIntegration: "",
    realLifeApplication: "",
  };

  if (!exercise) return sections;

  // Parse existing exercise text into sections
  const deskripsiMatch = exercise.match(/Deskripsi:\s*([\s\S]*?)(?=\n\s*FMS Focus:|$)/i);
  const fmsMatch = exercise.match(/FMS Focus:\s*([\s\S]*?)(?=\n\s*The "Why":|$)/i);
  const whyMatch = exercise.match(/The "Why":\s*([\s\S]*?)(?=\n\s*Aspek Psikologis|$)/i);
  const selMatch = exercise.match(/Aspek Psikologis & Karakter \(SEL Integration\):\s*([\s\S]*?)(?=\n\s*Aplikasi Kehidupan|$)/i);
  const realLifeMatch = exercise.match(/Aplikasi Kehidupan Nyata & Masa Depan:\s*([\s\S]*?)$/i);

  if (deskripsiMatch) sections.deskripsi = deskripsiMatch[1].trim();
  if (fmsMatch) sections.fmsFocus = fmsMatch[1].trim();
  if (whyMatch) sections.theWhy = whyMatch[1].trim();
  if (selMatch) sections.selIntegration = selMatch[1].trim();
  if (realLifeMatch) sections.realLifeApplication = realLifeMatch[1].trim();

  // If no sections were parsed, put entire text in deskripsi
  if (!sections.deskripsi && !sections.fmsFocus && !sections.theWhy && !sections.selIntegration && !sections.realLifeApplication) {
    sections.deskripsi = exercise;
  }

  return sections;
};

const EditObjective = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<ObjectiveSections>({
    deskripsi: "",
    fmsFocus: "",
    theWhy: "",
    selIntegration: "",
    realLifeApplication: "",
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedSubAspects, setSelectedSubAspects] = useState<string[]>([]);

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

  const { data: existingSubAspects } = useQuery({
    queryKey: ["objective-sub-aspects", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("objective_sub_aspects")
        .select("sub_aspect_key")
        .eq("objective_id", id);
      if (error) throw error;
      return data.map((item) => item.sub_aspect_key);
    },
    enabled: !!id,
  });

  useEffect(() => {
    if (objective) {
      setTitle(objective.title || "");
      const exerciseText = objective.exercise_enhanced || objective.exercise_raw;
      setSections(parseExerciseToSections(exerciseText));
    }
  }, [objective]);

  useEffect(() => {
    if (existingSubAspects) {
      setSelectedSubAspects(existingSubAspects);
    }
  }, [existingSubAspects]);

  const handleGenerate = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title first");
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("enhance-objective", {
        body: { title: title.trim() },
      });

      if (error) throw error;

      if (data.sections) {
        setSections({
          deskripsi: data.sections.deskripsi || "",
          fmsFocus: data.sections.fmsFocus || "",
          theWhy: data.sections.theWhy || "",
          selIntegration: data.sections.selIntegration || "",
          realLifeApplication: data.sections.realLifeApplication || "",
        });
        toast.success("Sections generated with AI");
      }
    } catch (error) {
      console.error("Error generating:", error);
      toast.error("Failed to generate sections");
    } finally {
      setIsGenerating(false);
    }
  };

  const combineExercise = (): string => {
    const parts: string[] = [];
    
    if (sections.deskripsi.trim()) {
      parts.push(`Deskripsi: ${sections.deskripsi.trim()}`);
    }
    if (sections.fmsFocus.trim()) {
      parts.push(`\nFMS Focus: ${sections.fmsFocus.trim()}`);
    }
    if (sections.theWhy.trim()) {
      parts.push(`\nThe "Why": ${sections.theWhy.trim()}`);
    }
    if (sections.selIntegration.trim()) {
      parts.push(`\nAspek Psikologis & Karakter (SEL Integration):\n${sections.selIntegration.trim()}`);
    }
    if (sections.realLifeApplication.trim()) {
      parts.push(`\nAplikasi Kehidupan Nyata & Masa Depan: ${sections.realLifeApplication.trim()}`);
    }
    
    return parts.join("\n");
  };

  const hasContent = Object.values(sections).some(v => v.trim());

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    if (!hasContent || !id) {
      toast.error("Please fill in at least one section");
      return;
    }

    setIsSaving(true);
    try {
      const exerciseText = combineExercise();
      
      const { error: objectiveError } = await supabase
        .from("objectives")
        .update({
          title: title.trim(),
          exercise_enhanced: exerciseText,
        })
        .eq("id", id);

      if (objectiveError) throw objectiveError;

      // Delete existing sub-aspects and insert new ones
      await supabase
        .from("objective_sub_aspects")
        .delete()
        .eq("objective_id", id);

      if (selectedSubAspects.length > 0) {
        const subAspectsData = selectedSubAspects.map((subAspectKey) => ({
          objective_id: id,
          category: getCategoryForSubAspect(subAspectKey) || "unknown",
          sub_aspect_key: subAspectKey,
        }));

        const { error: subAspectsError } = await supabase
          .from("objective_sub_aspects")
          .insert(subAspectsData);

        if (subAspectsError) {
          console.error("Error saving sub-aspects:", subAspectsError);
        }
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

  const updateSection = (key: keyof ObjectiveSections, value: string) => {
    setSections(prev => ({ ...prev, [key]: value }));
  };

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
              <CardTitle>Sub-Aspects</CardTitle>
            </CardHeader>
            <CardContent>
              <SubAspectsSelector
                selectedSubAspects={selectedSubAspects}
                onSelectionChange={setSelectedSubAspects}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Objective Title</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                placeholder="Enter objective title... (e.g., Side Jump: Noodle Obstacle Avoidance)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-lg"
              />
              <Button
                variant="outline"
                onClick={handleGenerate}
                disabled={isGenerating || !title.trim()}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate with AI
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Deskripsi</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Deskripsi ringkas aktivitas latihan..."
                value={sections.deskripsi}
                onChange={(e) => updateSection("deskripsi", e.target.value)}
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>FMS Focus</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Fundamental Movement Skills focus (e.g., * Locomotor: Lateral Jumping.&#10;Stability: Dynamic Balance.)"
                value={sections.fmsFocus}
                onChange={(e) => updateSection("fmsFocus", e.target.value)}
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>The "Why"</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Penjelasan manfaat fisik secara konkret..."
                value={sections.theWhy}
                onChange={(e) => updateSection("theWhy", e.target.value)}
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aspek Psikologis & Karakter (SEL Integration)</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Self-Awareness: ...&#10;Self-Management: ...&#10;Social Awareness: ...&#10;Relationship Skills: ..."
                value={sections.selIntegration}
                onChange={(e) => updateSection("selIntegration", e.target.value)}
                className="min-h-[150px]"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aplikasi Kehidupan Nyata & Masa Depan</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Aplikasi praktis dan relevan dalam kehidupan sehari-hari..."
                value={sections.realLifeApplication}
                onChange={(e) => updateSection("realLifeApplication", e.target.value)}
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => navigate("/objectives")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !title.trim() || !hasContent}>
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
