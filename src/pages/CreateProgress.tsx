import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Star, Users, Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

// Define aspects matching the 4 database tables
const ASPECTS_DATA = [
  {
    aspect: "Body Management",
    tableName: "student_progress_body_management" as const,
    subAspects: [
      { key: "balance_static_rating", name: "Balance Static", description: null },
      { key: "balance_dynamic_rating", name: "Balance Dynamic", description: null },
      { key: "rolling_rating", name: "Rolling", description: null },
      { key: "hanging_rating", name: "Hanging", description: null },
      { key: "posture_rating", name: "Posture", description: null },
    ],
  },
  {
    aspect: "Locomotor Skills",
    tableName: "student_progress_locomotor_skills" as const,
    subAspects: [
      { key: "running_rating", name: "Running", description: null },
      { key: "jumping_rating", name: "Jumping", description: null },
      { key: "hopping_rating", name: "Hopping", description: null },
      { key: "skipping_rating", name: "Skipping", description: null },
    ],
  },
  {
    aspect: "Object Control",
    tableName: "student_progress_object_control" as const,
    subAspects: [
      { key: "throwing_rating", name: "Throwing", description: null },
      { key: "catching_rating", name: "Catching", description: null },
      { key: "kicking_rating", name: "Kicking", description: null },
      { key: "visual_motor_coordination_rating", name: "Visual Motor Coordination", description: null },
    ],
  },
  {
    aspect: "Social & Emotional",
    tableName: "student_progress_social_emotional" as const,
    subAspects: [
      { key: "self_awareness_rating", name: "Self-Awareness", description: "Recognizing emotions (happy, sad, angry), strengths, and limitations." },
      { key: "self_management_regulation_rating", name: "Self-Management/Regulation", description: "Handling emotions, stress, and impulses in different situations (e.g., managing frustration)." },
      { key: "social_awareness_rating", name: "Social Awareness", description: "Understanding others' perspectives, showing empathy, and appreciating diversity." },
      { key: "relationship_skills_rating", name: "Relationship Skills", description: "Communicating, cooperating, sharing, resolving conflicts, and forming healthy bonds with family and friends." },
    ],
  },
];

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  status: string;
}

interface EvaluationState {
  [aspectTable: string]: {
    [subAspectKey: string]: number;
  };
}

interface AspectNotesState {
  [aspectTable: string]: string;
}

// Star Rating Component
function StarRating({ 
  rating, 
  onRatingChange 
}: { 
  rating: number; 
  onRatingChange: (rating: number) => void;
}) {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className="p-0.5 transition-transform hover:scale-110"
          onMouseEnter={() => setHoveredRating(star)}
          onMouseLeave={() => setHoveredRating(0)}
          onClick={() => onRatingChange(rating === star ? 0 : star)}
        >
          <Star
            className={cn(
              "h-5 w-5 md:h-6 md:w-6 transition-colors",
              (hoveredRating || rating) >= star
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground/40"
            )}
          />
        </button>
      ))}
    </div>
  );
}

export default function CreateProgress() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [periodStartDate, setPeriodStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [periodEndDate, setPeriodEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [description, setDescription] = useState("");
  
  const [evaluations, setEvaluations] = useState<EvaluationState>(() => {
    const initial: EvaluationState = {};
    ASPECTS_DATA.forEach((aspect) => {
      initial[aspect.tableName] = {};
      aspect.subAspects.forEach((sub) => {
        initial[aspect.tableName][sub.key] = 0;
      });
    });
    return initial;
  });
  
  const [aspectNotes, setAspectNotes] = useState<AspectNotesState>(() => {
    const initial: AspectNotesState = {};
    ASPECTS_DATA.forEach((aspect) => {
      initial[aspect.tableName] = "";
    });
    return initial;
  });

  useEffect(() => {
    const fetchStudents = async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, status")
        .eq("status", "active")
        .order("student_name");

      if (error) {
        toast.error("Failed to load students");
      } else {
        setStudents(data || []);
      }
      setLoadingStudents(false);
    };

    fetchStudents();
  }, []);

  const handleRatingChange = (tableName: string, subAspectKey: string, rating: number) => {
    setEvaluations((prev) => ({
      ...prev,
      [tableName]: {
        ...prev[tableName],
        [subAspectKey]: rating,
      },
    }));
  };

  const handleAspectNoteChange = (tableName: string, note: string) => {
    setAspectNotes((prev) => ({
      ...prev,
      [tableName]: note,
    }));
  };

  const handleStudentToggle = (studentId: string) => {
    setSelectedStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSelectAll = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map((s) => s.id));
    }
  };

  const handleSave = async () => {
    // Validate students
    if (selectedStudents.length === 0) {
      toast.error("Please select at least one student");
      return;
    }

    // Validate dates
    if (!periodStartDate || !periodEndDate) {
      toast.error("Please fill in the progress period dates");
      return;
    }

    if (new Date(periodEndDate) < new Date(periodStartDate)) {
      toast.error("End date must be after start date");
      return;
    }

    // Check if at least one evaluation has a rating
    const hasEvaluations = Object.values(evaluations).some((aspectRatings) =>
      Object.values(aspectRatings).some((rating) => rating > 0)
    );
    if (!hasEvaluations) {
      toast.error("Please rate at least one sub-aspect");
      return;
    }

    setSaving(true);
    try {
      // Combine aspect notes into description
      const aspectNotesText = ASPECTS_DATA
        .filter((aspect) => aspectNotes[aspect.tableName]?.trim())
        .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.tableName]}`)
        .join("\n\n");
      
      const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

      // Create progress period for each selected student
      for (const studentId of selectedStudents) {
        const { data: periodData, error: periodError } = await supabase
          .from("student_progress_periods")
          .insert({
            student_id: studentId,
            period_start_date: periodStartDate,
            period_end_date: periodEndDate,
            description: fullDescription || null,
          })
          .select()
          .single();

        if (periodError) throw periodError;

        const ratings = evaluations;

        // Body Management
        const bodyRatings = ratings["student_progress_body_management"];
        if (bodyRatings && Object.values(bodyRatings).some((r) => r > 0)) {
          const { error } = await supabase
            .from("student_progress_body_management")
            .insert({
              progress_period_id: periodData.id,
              balance_static_rating: bodyRatings.balance_static_rating || 1,
              balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 1,
              rolling_rating: bodyRatings.rolling_rating || 1,
              hanging_rating: bodyRatings.hanging_rating || 1,
              posture_rating: bodyRatings.posture_rating || 1,
              notes: aspectNotes["student_progress_body_management"] || null,
            });
          if (error) throw error;
        }

        // Locomotor Skills
        const locomotorRatings = ratings["student_progress_locomotor_skills"];
        if (locomotorRatings && Object.values(locomotorRatings).some((r) => r > 0)) {
          const { error } = await supabase
            .from("student_progress_locomotor_skills")
            .insert({
              progress_period_id: periodData.id,
              running_rating: locomotorRatings.running_rating || 1,
              jumping_rating: locomotorRatings.jumping_rating || 1,
              hopping_rating: locomotorRatings.hopping_rating || 1,
              skipping_rating: locomotorRatings.skipping_rating || 1,
              notes: aspectNotes["student_progress_locomotor_skills"] || null,
            });
          if (error) throw error;
        }

        // Object Control
        const objectRatings = ratings["student_progress_object_control"];
        if (objectRatings && Object.values(objectRatings).some((r) => r > 0)) {
          const { error } = await supabase
            .from("student_progress_object_control")
            .insert({
              progress_period_id: periodData.id,
              throwing_rating: objectRatings.throwing_rating || 1,
              catching_rating: objectRatings.catching_rating || 1,
              kicking_rating: objectRatings.kicking_rating || 1,
              visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 1,
              notes: aspectNotes["student_progress_object_control"] || null,
            });
          if (error) throw error;
        }

        // Social & Emotional
        const socialRatings = ratings["student_progress_social_emotional"];
        if (socialRatings && Object.values(socialRatings).some((r) => r > 0)) {
          const { error } = await supabase
            .from("student_progress_social_emotional")
            .insert({
              progress_period_id: periodData.id,
              self_awareness_rating: socialRatings.self_awareness_rating || 1,
              self_management_regulation_rating: socialRatings.self_management_regulation_rating || 1,
              social_awareness_rating: socialRatings.social_awareness_rating || 1,
              relationship_skills_rating: socialRatings.relationship_skills_rating || 1,
              notes: aspectNotes["student_progress_social_emotional"] || null,
            });
          if (error) throw error;
        }
      }

      toast.success(`Progress record saved for ${selectedStudents.length} student(s)`);
      navigate("/progress");
    } catch (error: any) {
      console.error("Error saving progress record:", error);
      toast.error(error.message || "Failed to save progress record");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/progress")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">Add Progress Record</h1>
            <p className="text-sm text-muted-foreground">Evaluate student development aspects for multiple students</p>
          </div>
        </div>

        {/* Student Selection Section */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base md:text-lg flex items-center gap-2">
                <Users className="h-5 w-5" />
                Select Students
              </CardTitle>
              <Button variant="outline" size="sm" onClick={handleSelectAll}>
                {selectedStudents.length === students.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingStudents ? (
              <p className="text-muted-foreground text-center py-4">Loading students...</p>
            ) : students.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No active students found</p>
            ) : (
              <>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between"
                    >
                      {selectedStudents.length === 0
                        ? "Select students..."
                        : `${selectedStudents.length} student(s) selected`}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0 bg-popover border shadow-md z-50" align="start">
                    <Command>
                      <CommandInput placeholder="Search students..." />
                      <CommandList>
                        <CommandEmpty>No student found.</CommandEmpty>
                        <CommandGroup>
                          {students.map((student) => (
                            <CommandItem
                              key={student.id}
                              value={student.preferred_name || student.student_name}
                              onSelect={() => handleStudentToggle(student.id)}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedStudents.includes(student.id)
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {student.preferred_name || student.student_name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>

                {/* Selected students display */}
                {selectedStudents.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedStudents.map((studentId) => {
                      const student = students.find((s) => s.id === studentId);
                      if (!student) return null;
                      return (
                        <Badge
                          key={studentId}
                          variant="secondary"
                          className="flex items-center gap-1 pr-1"
                        >
                          {student.preferred_name || student.student_name}
                          <button
                            type="button"
                            className="ml-1 rounded-full hover:bg-muted p-0.5"
                            onClick={() => handleStudentToggle(studentId)}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Period Date Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Progress Period</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="periodStartDate" className="text-sm">Start Date</Label>
                <Input
                  id="periodStartDate"
                  type="date"
                  value={periodStartDate}
                  onChange={(e) => setPeriodStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodEndDate" className="text-sm">End Date</Label>
                <Input
                  id="periodEndDate"
                  type="date"
                  value={periodEndDate}
                  onChange={(e) => setPeriodEndDate(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rating Legend */}
        <Card className="bg-muted/30">
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs md:text-sm text-muted-foreground">
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 1 = Still learning</span>
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 3 = Developing</span>
              <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 5 = Mastered</span>
            </div>
          </CardContent>
        </Card>

        {/* Aspects Evaluation */}
        {ASPECTS_DATA.map((aspectGroup) => (
          <Card key={aspectGroup.tableName}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base md:text-lg">{aspectGroup.aspect}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Sub-aspects */}
              <div className="space-y-3">
                {aspectGroup.subAspects.map((subAspect) => {
                  const rating = evaluations[aspectGroup.tableName]?.[subAspect.key] || 0;

                  return (
                    <div
                      key={subAspect.key}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm md:text-base">{subAspect.name}</p>
                        {subAspect.description && (
                          <p className="text-xs md:text-sm text-muted-foreground line-clamp-2">{subAspect.description}</p>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        <StarRating
                          rating={rating}
                          onRatingChange={(newRating) => handleRatingChange(aspectGroup.tableName, subAspect.key, newRating)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Aspect Note */}
              <div className="pt-2 border-t">
                <Label className="text-sm text-muted-foreground">Notes for {aspectGroup.aspect}</Label>
                <Textarea
                  placeholder={`Add notes about ${aspectGroup.aspect.toLowerCase()}...`}
                  value={aspectNotes[aspectGroup.tableName]}
                  onChange={(e) => handleAspectNoteChange(aspectGroup.tableName, e.target.value)}
                  rows={2}
                  className="mt-2 text-sm"
                />
              </div>
            </CardContent>
          </Card>
        ))}

        {/* General Description Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">General Notes (Optional)</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Add any additional observations or notes about the students' overall progress..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end pb-4">
          <Button onClick={handleSave} disabled={saving || selectedStudents.length === 0} size="lg">
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : `Save Progress Record for ${selectedStudents.length} Student(s)`}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
