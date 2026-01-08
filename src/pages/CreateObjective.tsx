import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const CreateObjective = () => {
  const navigate = useNavigate();
  const [objectiveDescription, setObjectiveDescription] = useState("");
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<ObjectiveSections>({
    deskripsi: "",
    fmsFocus: "",
    theWhy: "",
    selIntegration: "",
    realLifeApplication: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedSubAspects, setSelectedSubAspects] = useState<string[]>([]);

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

  const handleGenerateWithAI = async () => {
    if (!objectiveDescription.trim()) {
      toast.error("Please enter an objective description first");
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-objective", {
        body: { description: objectiveDescription.trim() },
      });

      if (error) throw error;

      if (data) {
        setTitle(data.title || "");
        setSelectedSubAspects(data.subAspects || []);
        setSections({
          deskripsi: data.deskripsi || "",
          fmsFocus: data.fmsFocus || "",
          theWhy: data.theWhy || "",
          selIntegration: data.selIntegration || "",
          realLifeApplication: data.realLifeApplication || "",
        });
        toast.success("Generated successfully! You can edit the results below.");
      }
    } catch (error) {
      console.error("Error generating:", error);
      toast.error("Failed to generate objective. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    if (!hasContent) {
      toast.error("Please fill in at least one section");
      return;
    }

    setIsSaving(true);
    try {
      const exerciseText = combineExercise();
      
      const { data: newObjective, error: objectiveError } = await supabase
        .from("objectives")
        .insert({
          title: title.trim(),
          exercise_raw: exerciseText,
          exercise_enhanced: exerciseText,
        })
        .select("id")
        .single();

      if (objectiveError) throw objectiveError;

      if (selectedSubAspects.length > 0 && newObjective) {
        const subAspectsData = selectedSubAspects.map((subAspectKey) => ({
          objective_id: newObjective.id,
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

      toast.success("Objective created successfully");
      navigate("/objectives");
    } catch (error) {
      console.error("Error saving:", error);
      toast.error("Failed to create objective");
    } finally {
      setIsSaving(false);
    }
  };

  const updateSection = (key: keyof ObjectiveSections, value: string) => {
    setSections(prev => ({ ...prev, [key]: value }));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/objectives")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Create Objective</h1>
            <p className="text-muted-foreground">
              Add a new exercise objective to your library
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Objective Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Describe the exercise objective you want to create... (e.g., 'An exercise where children jump sideways over noodle obstacles to improve balance and coordination')"
                value={objectiveDescription}
                onChange={(e) => setObjectiveDescription(e.target.value)}
                className="min-h-[100px]"
              />
              <Button
                onClick={handleGenerateWithAI}
                disabled={isGenerating || !objectiveDescription.trim()}
                className="w-full sm:w-auto"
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
              <CardTitle>Exercise Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea
                  placeholder="Deskripsi ringkas aktivitas latihan..."
                  value={sections.deskripsi}
                  onChange={(e) => updateSection("deskripsi", e.target.value)}
                  className="min-h-[80px]"
                />
              </div>

              <div className="space-y-2">
                <Label>FMS Focus</Label>
                <Textarea
                  placeholder="Fundamental Movement Skills focus (e.g., * Locomotor: Lateral Jumping. Stability: Dynamic Balance.)"
                  value={sections.fmsFocus}
                  onChange={(e) => updateSection("fmsFocus", e.target.value)}
                  className="min-h-[80px]"
                />
              </div>

              <div className="space-y-2">
                <Label>The "Why"</Label>
                <Textarea
                  placeholder="Penjelasan manfaat fisik secara konkret..."
                  value={sections.theWhy}
                  onChange={(e) => updateSection("theWhy", e.target.value)}
                  className="min-h-[80px]"
                />
              </div>

              <div className="space-y-2">
                <Label>Aspek Psikologis & Karakter (SEL Integration)</Label>
                <Textarea
                  placeholder="Self-Awareness: ... Self-Management: ... Social Awareness: ... Relationship Skills: ..."
                  value={sections.selIntegration}
                  onChange={(e) => updateSection("selIntegration", e.target.value)}
                  className="min-h-[100px]"
                />
              </div>

              <div className="space-y-2">
                <Label>Aplikasi Kehidupan Nyata & Masa Depan</Label>
                <Textarea
                  placeholder="Aplikasi praktis dan relevan dalam kehidupan sehari-hari..."
                  value={sections.realLifeApplication}
                  onChange={(e) => updateSection("realLifeApplication", e.target.value)}
                  className="min-h-[80px]"
                />
              </div>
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
              "Save Objective"
            )}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CreateObjective;