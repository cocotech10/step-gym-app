import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Star, Search, X, Check, Building2, Info, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface Room {
  id: string;
  name: string;
}

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  room_id: string | null;
  room?: {
    name: string;
  } | null;
}

interface RelevantSubAspect {
  category: string;
  sub_aspect_key: string;
}

// Define aspects matching the 4 database tables
const ASPECTS_DATA = [
  {
    aspect: "Body Management",
    tableName: "student_progress_body_management" as const,
    categoryKey: "body_management",
    subAspects: [
      { key: "balance_static_rating", subAspectKey: "balance_static", name: "Balance Static", description: null },
      { key: "balance_dynamic_rating", subAspectKey: "balance_dynamic", name: "Balance Dynamic", description: null },
      { key: "rolling_rating", subAspectKey: "rolling", name: "Rolling", description: null },
      { key: "hanging_rating", subAspectKey: "hanging", name: "Hanging", description: null },
      { key: "posture_rating", subAspectKey: "posture", name: "Posture", description: null },
    ],
  },
  {
    aspect: "Locomotor Skills",
    tableName: "student_progress_locomotor_skills" as const,
    categoryKey: "locomotor_skills",
    subAspects: [
      { key: "running_rating", subAspectKey: "running", name: "Running", description: null },
      { key: "jumping_rating", subAspectKey: "jumping", name: "Jumping", description: null },
      { key: "hopping_rating", subAspectKey: "hopping", name: "Hopping", description: null },
      { key: "skipping_rating", subAspectKey: "skipping", name: "Skipping", description: null },
    ],
  },
  {
    aspect: "Object Control",
    tableName: "student_progress_object_control" as const,
    categoryKey: "object_control",
    subAspects: [
      { key: "throwing_rating", subAspectKey: "throwing", name: "Throwing", description: null },
      { key: "catching_rating", subAspectKey: "catching", name: "Catching", description: null },
      { key: "kicking_rating", subAspectKey: "kicking", name: "Kicking", description: null },
      { key: "visual_motor_coordination_rating", subAspectKey: "visual_motor_coordination", name: "Visual Motor Coordination", description: null },
    ],
  },
  {
    aspect: "Social & Emotional",
    tableName: "student_progress_social_emotional" as const,
    categoryKey: "social_emotional",
    subAspects: [
      { key: "self_awareness_rating", subAspectKey: "self_awareness", name: "Self-Awareness", description: "Recognizing emotions (happy, sad, angry), strengths, and limitations." },
      { key: "self_management_regulation_rating", subAspectKey: "self_management_regulation", name: "Self-Management/Regulation", description: "Handling emotions, stress, and impulses in different situations (e.g., managing frustration)." },
      { key: "social_awareness_rating", subAspectKey: "social_awareness", name: "Social Awareness", description: "Understanding others' perspectives, showing empathy, and appreciating diversity." },
      { key: "relationship_skills_rating", subAspectKey: "relationship_skills", name: "Relationship Skills", description: "Communicating, cooperating, sharing, resolving conflicts, and forming healthy bonds with family and friends." },
    ],
  },
];

interface SubAspectRatings {
  [subAspectKey: string]: number;
}

interface AspectEvaluation {
  [aspectTable: string]: SubAspectRatings;
}

interface AspectNotes {
  [aspectTable: string]: string;
}

// Per-student evaluation state
interface StudentEvaluationState {
  [studentId: string]: {
    evaluations: AspectEvaluation;
    aspectNotes: AspectNotes;
  };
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

export default function CreateProgressEvaluation() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [periodStartDate, setPeriodStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [periodEndDate, setPeriodEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [description, setDescription] = useState("");
  
  // Room selection
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  
  // Relevant sub-aspects based on room's scheduled lessons
  const [relevantSubAspects, setRelevantSubAspects] = useState<RelevantSubAspect[]>([]);
  const [loadingRelevantSubAspects, setLoadingRelevantSubAspects] = useState(false);
  
  // Student selection
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [studentSearch, setStudentSearch] = useState("");
  const [loadingStudents, setLoadingStudents] = useState(false);
  
  // Per-student evaluations - keyed by student ID
  const [studentEvaluations, setStudentEvaluations] = useState<StudentEvaluationState>({});
  
  // Currently selected student for editing
  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);

  // Initialize empty evaluation for a student
  const createEmptyEvaluation = (): { evaluations: AspectEvaluation; aspectNotes: AspectNotes } => {
    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};
    ASPECTS_DATA.forEach((aspect) => {
      evaluations[aspect.tableName] = {};
      aspect.subAspects.forEach((sub) => {
        evaluations[aspect.tableName][sub.key] = 0;
      });
      aspectNotes[aspect.tableName] = "";
    });
    return { evaluations, aspectNotes };
  };

  // Filter ASPECTS_DATA based on relevant sub-aspects from scheduled lessons
  const filteredAspectsData = useMemo(() => {
    if (relevantSubAspects.length === 0) return [];
    
    return ASPECTS_DATA.map((aspect) => {
      const filteredSubAspects = aspect.subAspects.filter((sub) =>
        relevantSubAspects.some(
          (rel) => rel.category === aspect.categoryKey && rel.sub_aspect_key === sub.subAspectKey
        )
      );
      
      if (filteredSubAspects.length === 0) return null;
      
      return {
        ...aspect,
        subAspects: filteredSubAspects,
      };
    }).filter(Boolean) as typeof ASPECTS_DATA;
  }, [relevantSubAspects]);

  // Get selected students list
  const selectedStudents = useMemo(() => {
    return students.filter(s => selectedStudentIds.has(s.id));
  }, [students, selectedStudentIds]);

  // Get current student's evaluation
  const currentEvaluation = useMemo(() => {
    if (!currentStudentId || !studentEvaluations[currentStudentId]) {
      return null;
    }
    return studentEvaluations[currentStudentId];
  }, [currentStudentId, studentEvaluations]);

  // Fetch rooms on mount
  useEffect(() => {
    const fetchRooms = async () => {
      setLoadingRooms(true);
      const { data, error } = await supabase
        .from("rooms")
        .select("id, name")
        .order("name");

      if (error) {
        toast.error("Failed to load rooms");
        console.error(error);
      } else {
        setRooms(data || []);
      }
      setLoadingRooms(false);
    };

    fetchRooms();
  }, []);

  // Fetch students and relevant sub-aspects when room is selected
  useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedRoomId) {
        setStudents([]);
        setSelectedStudentIds(new Set());
        setStudentEvaluations({});
        setCurrentStudentId(null);
        return;
      }

      setLoadingStudents(true);
      const { data, error } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, room_id, room:rooms(name)")
        .eq("status", "active")
        .eq("room_id", selectedRoomId)
        .order("student_name");

      if (error) {
        toast.error("Failed to load students");
        console.error(error);
      } else {
        setStudents(data || []);
      }
      setLoadingStudents(false);
    };

    fetchStudents();
  }, [selectedRoomId]);

  // Fetch relevant sub-aspects based on room's scheduled lessons
  useEffect(() => {
    const fetchRelevantSubAspects = async () => {
      if (!selectedRoomId) {
        setRelevantSubAspects([]);
        return;
      }

      setLoadingRelevantSubAspects(true);
      
      try {
        // 1. Get all lessons scheduled for this room
        const { data: roomLessons, error: roomLessonsError } = await supabase
          .from("room_lessons")
          .select("lesson_id")
          .eq("room_id", selectedRoomId);

        if (roomLessonsError) throw roomLessonsError;
        if (!roomLessons || roomLessons.length === 0) {
          setRelevantSubAspects([]);
          setLoadingRelevantSubAspects(false);
          return;
        }

        const lessonIds = [...new Set(roomLessons.map(rl => rl.lesson_id).filter(Boolean))];
        
        if (lessonIds.length === 0) {
          setRelevantSubAspects([]);
          setLoadingRelevantSubAspects(false);
          return;
        }

        // 2. Get all lesson activities for these lessons
        const { data: lessonActivities, error: activitiesError } = await supabase
          .from("lesson_activities")
          .select("objective")
          .in("lesson_id", lessonIds);

        if (activitiesError) throw activitiesError;
        if (!lessonActivities || lessonActivities.length === 0) {
          setRelevantSubAspects([]);
          setLoadingRelevantSubAspects(false);
          return;
        }

        const objectiveTitles = [...new Set(lessonActivities.map(la => la.objective).filter(Boolean))];
        
        if (objectiveTitles.length === 0) {
          setRelevantSubAspects([]);
          setLoadingRelevantSubAspects(false);
          return;
        }

        // 3. Get objectives matching these titles
        const { data: objectives, error: objectivesError } = await supabase
          .from("objectives")
          .select("id, title")
          .in("title", objectiveTitles);

        if (objectivesError) throw objectivesError;
        if (!objectives || objectives.length === 0) {
          setRelevantSubAspects([]);
          setLoadingRelevantSubAspects(false);
          return;
        }

        const objectiveIds = objectives.map(o => o.id);

        // 4. Get all sub-aspects linked to these objectives
        const { data: subAspects, error: subAspectsError } = await supabase
          .from("objective_sub_aspects")
          .select("category, sub_aspect_key")
          .in("objective_id", objectiveIds);

        if (subAspectsError) throw subAspectsError;

        // Remove duplicates
        const uniqueSubAspects = subAspects
          ? [...new Map(subAspects.map(item => [`${item.category}-${item.sub_aspect_key}`, item])).values()]
          : [];

        setRelevantSubAspects(uniqueSubAspects);
      } catch (error) {
        console.error("Error fetching relevant sub-aspects:", error);
        setRelevantSubAspects([]);
      } finally {
        setLoadingRelevantSubAspects(false);
      }
    };

    fetchRelevantSubAspects();
  }, [selectedRoomId]);

  const handleRoomSelect = (roomId: string) => {
    if (selectedRoomId === roomId) {
      setSelectedRoomId(null);
    } else {
      setSelectedRoomId(roomId);
      setSelectedStudentIds(new Set());
      setStudentEvaluations({});
      setCurrentStudentId(null);
    }
  };

  const handleRatingChange = (studentId: string, tableName: string, subAspectKey: string, rating: number) => {
    setStudentEvaluations((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        evaluations: {
          ...prev[studentId]?.evaluations,
          [tableName]: {
            ...prev[studentId]?.evaluations?.[tableName],
            [subAspectKey]: rating,
          },
        },
      },
    }));
  };

  const handleAspectNoteChange = (studentId: string, tableName: string, note: string) => {
    setStudentEvaluations((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        aspectNotes: {
          ...prev[studentId]?.aspectNotes,
          [tableName]: note,
        },
      },
    }));
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
        // Also remove their evaluation data
        setStudentEvaluations((prevEval) => {
          const { [studentId]: removed, ...rest } = prevEval;
          return rest;
        });
        // If this was the current student, clear selection
        if (currentStudentId === studentId) {
          setCurrentStudentId(null);
        }
      } else {
        newSet.add(studentId);
        // Initialize evaluation for this student
        setStudentEvaluations((prevEval) => ({
          ...prevEval,
          [studentId]: createEmptyEvaluation(),
        }));
        // Auto-select this student for editing if none selected
        if (!currentStudentId) {
          setCurrentStudentId(studentId);
        }
      }
      return newSet;
    });
  };

  const selectAllStudents = () => {
    const allIds = new Set(filteredStudents.map(s => s.id));
    setSelectedStudentIds(allIds);
    // Initialize evaluations for all students
    const newEvaluations: StudentEvaluationState = {};
    filteredStudents.forEach(s => {
      if (!studentEvaluations[s.id]) {
        newEvaluations[s.id] = createEmptyEvaluation();
      } else {
        newEvaluations[s.id] = studentEvaluations[s.id];
      }
    });
    setStudentEvaluations(newEvaluations);
    // Auto-select first student if none selected
    if (!currentStudentId && filteredStudents.length > 0) {
      setCurrentStudentId(filteredStudents[0].id);
    }
  };

  const deselectAllStudents = () => {
    setSelectedStudentIds(new Set());
    setStudentEvaluations({});
    setCurrentStudentId(null);
  };

  const filteredStudents = students.filter((student) => {
    const searchLower = studentSearch.toLowerCase();
    return (
      student.student_name.toLowerCase().includes(searchLower) ||
      student.preferred_name?.toLowerCase().includes(searchLower)
    );
  });

  const handleSave = async () => {
    // Validation
    if (!name.trim()) {
      toast.error("Please enter an evaluation name");
      return;
    }

    if (!periodStartDate || !periodEndDate) {
      toast.error("Please fill in the evaluation period dates");
      return;
    }

    if (new Date(periodEndDate) < new Date(periodStartDate)) {
      toast.error("End date must be after start date");
      return;
    }

    if (!selectedRoomId) {
      toast.error("Please select a room");
      return;
    }

    if (selectedStudentIds.size === 0) {
      toast.error("Please select at least one student");
      return;
    }

    // Check if at least one student has at least one rating
    let hasAnyEvaluation = false;
    for (const studentId of selectedStudentIds) {
      const studentEval = studentEvaluations[studentId];
      if (studentEval) {
        const hasRating = filteredAspectsData.some((aspect) => {
          const aspectRatings = studentEval.evaluations[aspect.tableName];
          return aspectRatings && aspect.subAspects.some((sub) => aspectRatings[sub.key] > 0);
        });
        if (hasRating) {
          hasAnyEvaluation = true;
          break;
        }
      }
    }
    
    if (!hasAnyEvaluation) {
      toast.error("Please rate at least one sub-aspect for at least one student");
      return;
    }

    setSaving(true);
    try {
      // 1. Create the progress evaluation
      const { data: evaluationData, error: evaluationError } = await supabase
        .from("progress_evaluations")
        .insert({
          name: name.trim(),
          period_start_date: periodStartDate,
          period_end_date: periodEndDate,
          description: description.trim() || null,
        })
        .select()
        .single();

      if (evaluationError) throw evaluationError;

      // 2. For each selected student, create progress period and ratings
      for (const studentId of selectedStudentIds) {
        const studentEval = studentEvaluations[studentId];
        if (!studentEval) continue;

        const { evaluations: ratings, aspectNotes } = studentEval;

        // Combine aspect notes into description (only from filtered aspects)
        const aspectNotesText = filteredAspectsData
          .filter((aspect) => aspectNotes[aspect.tableName]?.trim())
          .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.tableName]}`)
          .join("\n\n");
        
        const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

        // Create progress period for the student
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

        // Link evaluation to student with the created progress period
        const { error: linkError } = await supabase
          .from("progress_evaluation_students")
          .insert({
            progress_evaluation_id: evaluationData.id,
            student_id: studentId,
            progress_period_id: periodData.id,
          });

        if (linkError) throw linkError;

        // Insert ratings for this student's progress period
        // Only insert for aspects that are in the filtered list
        
        // Body Management
        const hasBodyManagement = filteredAspectsData.some(a => a.tableName === "student_progress_body_management");
        if (hasBodyManagement) {
          const bodyRatings = ratings["student_progress_body_management"];
          if (bodyRatings && Object.values(bodyRatings).some((r) => (r as number) > 0)) {
            const { error } = await supabase
              .from("student_progress_body_management")
              .insert({
                progress_period_id: periodData.id,
                balance_static_rating: bodyRatings.balance_static_rating || 0,
                balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 0,
                rolling_rating: bodyRatings.rolling_rating || 0,
                hanging_rating: bodyRatings.hanging_rating || 0,
                posture_rating: bodyRatings.posture_rating || 0,
                notes: aspectNotes["student_progress_body_management"] || null,
              });
            if (error) throw error;
          }
        }

        // Locomotor Skills
        const hasLocomotor = filteredAspectsData.some(a => a.tableName === "student_progress_locomotor_skills");
        if (hasLocomotor) {
          const locomotorRatings = ratings["student_progress_locomotor_skills"];
          if (locomotorRatings && Object.values(locomotorRatings).some((r) => (r as number) > 0)) {
            const { error } = await supabase
              .from("student_progress_locomotor_skills")
              .insert({
                progress_period_id: periodData.id,
                running_rating: locomotorRatings.running_rating || 0,
                jumping_rating: locomotorRatings.jumping_rating || 0,
                hopping_rating: locomotorRatings.hopping_rating || 0,
                skipping_rating: locomotorRatings.skipping_rating || 0,
                notes: aspectNotes["student_progress_locomotor_skills"] || null,
              });
            if (error) throw error;
          }
        }

        // Object Control
        const hasObjectControl = filteredAspectsData.some(a => a.tableName === "student_progress_object_control");
        if (hasObjectControl) {
          const objectRatings = ratings["student_progress_object_control"];
          if (objectRatings && Object.values(objectRatings).some((r) => (r as number) > 0)) {
            const { error } = await supabase
              .from("student_progress_object_control")
              .insert({
                progress_period_id: periodData.id,
                throwing_rating: objectRatings.throwing_rating || 0,
                catching_rating: objectRatings.catching_rating || 0,
                kicking_rating: objectRatings.kicking_rating || 0,
                visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 0,
                notes: aspectNotes["student_progress_object_control"] || null,
              });
            if (error) throw error;
          }
        }

        // Social & Emotional
        const hasSocialEmotional = filteredAspectsData.some(a => a.tableName === "student_progress_social_emotional");
        if (hasSocialEmotional) {
          const socialRatings = ratings["student_progress_social_emotional"];
          if (socialRatings && Object.values(socialRatings).some((r) => (r as number) > 0)) {
            const { error } = await supabase
              .from("student_progress_social_emotional")
              .insert({
                progress_period_id: periodData.id,
                self_awareness_rating: socialRatings.self_awareness_rating || 0,
                self_management_regulation_rating: socialRatings.self_management_regulation_rating || 0,
                social_awareness_rating: socialRatings.social_awareness_rating || 0,
                relationship_skills_rating: socialRatings.relationship_skills_rating || 0,
                notes: aspectNotes["student_progress_social_emotional"] || null,
              });
            if (error) throw error;
          }
        }
      }

      toast.success(`Evaluation created for ${selectedStudentIds.size} student(s)`);
      navigate("/progress");
    } catch (error: any) {
      console.error("Error saving evaluation:", error);
      toast.error(error.message || "Failed to save evaluation");
    } finally {
      setSaving(false);
    }
  };

  // Get current student info
  const currentStudent = useMemo(() => {
    return selectedStudents.find(s => s.id === currentStudentId);
  }, [selectedStudents, currentStudentId]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/progress")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">Create Progress Evaluation</h1>
            <p className="text-sm text-muted-foreground">Create an evaluation and assign to multiple students</p>
          </div>
        </div>

        {/* Evaluation Info Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Evaluation Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm">Evaluation Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Term 1 Evaluation 2025"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="periodStartDate" className="text-sm">Start Date *</Label>
                <Input
                  id="periodStartDate"
                  type="date"
                  value={periodStartDate}
                  onChange={(e) => setPeriodStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodEndDate" className="text-sm">End Date *</Label>
                <Input
                  id="periodEndDate"
                  type="date"
                  value={periodEndDate}
                  onChange={(e) => setPeriodEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Add a description for this evaluation..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Room Selection Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Select Room *</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingRooms ? (
              <div className="text-center py-4 text-muted-foreground">Loading rooms...</div>
            ) : rooms.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">No rooms found</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {rooms.map((room) => {
                  const isSelected = selectedRoomId === room.id;
                  return (
                    <div
                      key={room.id}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-lg cursor-pointer transition-all border-2",
                        isSelected 
                          ? "bg-primary/10 border-primary shadow-sm" 
                          : "border-transparent bg-muted/50 hover:bg-muted hover:border-muted-foreground/20"
                      )}
                      onClick={() => handleRoomSelect(room.id)}
                    >
                      <Building2 className={cn("h-5 w-5", isSelected ? "text-primary" : "text-muted-foreground")} />
                      <span className={cn("font-medium text-sm", isSelected && "text-primary")}>
                        {room.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Student Selection Section - Only show when room is selected */}
        {selectedRoomId && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base md:text-lg">
                  Select Students from {rooms.find(r => r.id === selectedRoomId)?.name} *
                </CardTitle>
                <Badge variant="outline">
                  {selectedStudentIds.size} selected
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search students by name..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="pl-9"
                  />
                  {studentSearch && (
                    <button
                      onClick={() => setStudentSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                    >
                      <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </button>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={selectAllStudents}
                  disabled={filteredStudents.length === 0}
                >
                  Select All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={deselectAllStudents}
                  disabled={selectedStudentIds.size === 0}
                >
                  Clear
                </Button>
              </div>

              {loadingStudents ? (
                <div className="text-center py-4 text-muted-foreground">Loading students...</div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  No students registered in this room
                </div>
              ) : (
                <ScrollArea className="h-[300px] border rounded-lg">
                  <div className="p-2 space-y-1">
                    {filteredStudents.map((student) => {
                      const isSelected = selectedStudentIds.has(student.id);
                      return (
                        <div
                          key={student.id}
                          className={cn(
                            "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors",
                            isSelected ? "bg-primary/10 border border-primary/20" : "hover:bg-muted/50"
                          )}
                          onClick={() => toggleStudent(student.id)}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleStudent(student.id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          {student.photo_url ? (
                            <img
                              src={student.photo_url}
                              alt={student.student_name}
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-medium">
                              {student.student_name.charAt(0)}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">
                              {student.preferred_name || student.student_name}
                            </p>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 text-primary" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        )}

        {/* Student Evaluation Section - Only show when students are selected */}
        {selectedStudentIds.size > 0 && filteredAspectsData.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-base md:text-lg">Student Evaluations</CardTitle>
                <Select
                  value={currentStudentId || ""}
                  onValueChange={(value) => setCurrentStudentId(value)}
                >
                  <SelectTrigger className="w-full sm:w-[280px]">
                    <SelectValue placeholder="Select a student to evaluate">
                      {currentStudent && (
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          <span>{currentStudent.preferred_name || currentStudent.student_name}</span>
                        </div>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {selectedStudents.map((student) => {
                      // Count rated items for this student
                      const studentEval = studentEvaluations[student.id];
                      let ratedCount = 0;
                      if (studentEval) {
                        filteredAspectsData.forEach((aspect) => {
                          const ratings = studentEval.evaluations[aspect.tableName];
                          if (ratings) {
                            aspect.subAspects.forEach((sub) => {
                              if (ratings[sub.key] > 0) ratedCount++;
                            });
                          }
                        });
                      }
                      const totalItems = filteredAspectsData.reduce((sum, a) => sum + a.subAspects.length, 0);
                      
                      return (
                        <SelectItem key={student.id} value={student.id}>
                          <div className="flex items-center justify-between gap-4 w-full">
                            <div className="flex items-center gap-2">
                              {student.photo_url ? (
                                <img
                                  src={student.photo_url}
                                  alt={student.student_name}
                                  className="h-6 w-6 rounded-full object-cover"
                                />
                              ) : (
                                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-medium">
                                  {student.student_name.charAt(0)}
                                </div>
                              )}
                              <span>{student.preferred_name || student.student_name}</span>
                            </div>
                            <Badge variant={ratedCount > 0 ? "default" : "secondary"} className="text-xs">
                              {ratedCount}/{totalItems}
                            </Badge>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {/* Rating Legend */}
              <div className="mb-4 p-3 rounded-lg bg-muted/30">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs md:text-sm text-muted-foreground">
                  <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 1 = Still learning</span>
                  <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 3 = Developing</span>
                  <span><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /><Star className="inline h-3 w-3 fill-yellow-400 text-yellow-400" /> 5 = Mastered</span>
                </div>
              </div>

              {!currentStudentId ? (
                <div className="text-center py-8 text-muted-foreground">
                  Select a student from the dropdown above to start evaluating
                </div>
              ) : (
                <div className="space-y-6">
                  {filteredAspectsData.map((aspectGroup) => (
                    <div key={aspectGroup.tableName} className="space-y-3">
                      <h3 className="font-semibold text-base border-b pb-2">{aspectGroup.aspect}</h3>
                      <div className="space-y-2">
                        {aspectGroup.subAspects.map((subAspect) => {
                          const rating = currentEvaluation?.evaluations?.[aspectGroup.tableName]?.[subAspect.key] || 0;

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
                                  onRatingChange={(newRating) => handleRatingChange(currentStudentId, aspectGroup.tableName, subAspect.key, newRating)}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Aspect Note */}
                      <div className="pt-2">
                        <Label className="text-sm text-muted-foreground">Notes for {aspectGroup.aspect}</Label>
                        <Textarea
                          placeholder={`Add notes about ${aspectGroup.aspect.toLowerCase()}...`}
                          value={currentEvaluation?.aspectNotes?.[aspectGroup.tableName] || ""}
                          onChange={(e) => handleAspectNoteChange(currentStudentId, aspectGroup.tableName, e.target.value)}
                          rows={2}
                          className="mt-2 text-sm"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Loading or No Aspects Message */}
        {selectedRoomId && loadingRelevantSubAspects && (
          <Card>
            <CardContent className="py-8">
              <div className="text-center text-muted-foreground">
                Loading evaluation criteria based on scheduled lessons...
              </div>
            </CardContent>
          </Card>
        )}

        {selectedRoomId && !loadingRelevantSubAspects && filteredAspectsData.length === 0 && (
          <Card>
            <CardContent className="py-8">
              <div className="flex flex-col items-center gap-2 text-center">
                <Info className="h-8 w-8 text-muted-foreground" />
                <p className="text-muted-foreground">
                  No evaluation criteria found for this room.
                </p>
                <p className="text-sm text-muted-foreground">
                  Please ensure lessons with objectives are scheduled for this room, and that those objectives have sub-aspects assigned in the Library.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Save Button - Only show when we have aspects to evaluate and students selected */}
        {selectedRoomId && filteredAspectsData.length > 0 && selectedStudentIds.size > 0 && (
          <div className="flex justify-end pb-4">
            <Button onClick={handleSave} disabled={saving} size="lg">
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving..." : "Create Evaluation"}
            </Button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
