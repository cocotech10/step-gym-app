import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, Search, X, Star, ChevronDown, Clock, Calendar, User, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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

interface EvaluationStudent {
  id: string;
  student_id: string;
  progress_period_id: string | null;
}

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
      { key: "self_management_regulation_rating", name: "Self-Management/Regulation", description: "Handling emotions, stress, and impulses in different situations." },
      { key: "social_awareness_rating", name: "Social Awareness", description: "Understanding others' perspectives, showing empathy, and appreciating diversity." },
      { key: "relationship_skills_rating", name: "Relationship Skills", description: "Communicating, cooperating, sharing, resolving conflicts." },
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
    progressPeriodId: string | null;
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

export default function EditProgressEvaluation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  
  // Linked lesson info
  const [lessonInfo, setLessonInfo] = useState<{
    lessonName: string;
    lessonCode: string;
    lessonDate: string;
    startTime: string;
    endTime: string;
    teacherName: string;
  } | null>(null);
  
  // Students assigned to this evaluation
  const [assignedStudents, setAssignedStudents] = useState<Student[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  
  // Per-student evaluations - keyed by student ID
  const [studentEvaluations, setStudentEvaluations] = useState<StudentEvaluationState>({});
  
  // Expanded student (accordion state)
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  // Initialize empty evaluation for a student
  const createEmptyEvaluation = (progressPeriodId: string | null): StudentEvaluationState[string] => {
    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};
    ASPECTS_DATA.forEach((aspect) => {
      evaluations[aspect.tableName] = {};
      aspect.subAspects.forEach((sub) => {
        evaluations[aspect.tableName][sub.key] = 0;
      });
      aspectNotes[aspect.tableName] = "";
    });
    return { evaluations, aspectNotes, progressPeriodId };
  };

  // Calculate student progress (rated count / total)
  const getStudentProgress = (studentId: string) => {
    const studentEval = studentEvaluations[studentId];
    if (!studentEval) return { rated: 0, total: 0 };
    
    let ratedCount = 0;
    let totalCount = 0;
    
    ASPECTS_DATA.forEach((aspect) => {
      const ratings = studentEval.evaluations[aspect.tableName];
      aspect.subAspects.forEach((sub) => {
        totalCount++;
        if (ratings && ratings[sub.key] > 0) ratedCount++;
      });
    });
    
    return { rated: ratedCount, total: totalCount };
  };

  useEffect(() => {
    const fetchEvaluation = async () => {
      if (!id) return;

      setLoading(true);
      
      // Fetch evaluation details
      const { data: evalData, error: evalError } = await supabase
        .from("progress_evaluations")
        .select("*")
        .eq("id", id)
        .single();

      if (evalError || !evalData) {
        toast.error("Failed to load evaluation");
        navigate("/progress");
        return;
      }

      setName(evalData.name);
      setDescription(evalData.description || "");

      // Fetch linked lesson info if room_lesson_id exists
      if (evalData.room_lesson_id) {
        const { data: roomLessonData } = await supabase
          .from("room_lessons")
          .select("*, lesson:lesson_id(name, code), staff:staff_id(name)")
          .eq("id", evalData.room_lesson_id)
          .maybeSingle();

        if (roomLessonData) {
          setLessonInfo({
            lessonName: roomLessonData.lesson?.name || roomLessonData.title || "",
            lessonCode: roomLessonData.lesson?.code || "",
            lessonDate: roomLessonData.lesson_date,
            startTime: roomLessonData.start_time?.slice(0, 5) || "",
            endTime: roomLessonData.end_time?.slice(0, 5) || "",
            teacherName: roomLessonData.staff?.name || "",
          });
        }
      }
      const { data: evalStudents } = await supabase
        .from("progress_evaluation_students")
        .select("id, student_id, progress_period_id")
        .eq("progress_evaluation_id", id);

      if (evalStudents && evalStudents.length > 0) {
        const studentIds = evalStudents.map(es => es.student_id);
        
        // Fetch student details
        const { data: studentsData } = await supabase
          .from("students")
          .select("id, student_name, preferred_name, photo_url, room_id, room:rooms(name)")
          .in("id", studentIds)
          .order("student_name");

        if (studentsData) {
          setAssignedStudents(studentsData);
        }

        // Fetch ratings for each student
        const newEvaluations: StudentEvaluationState = {};
        
        for (const evalStudent of evalStudents) {
          newEvaluations[evalStudent.student_id] = createEmptyEvaluation(evalStudent.progress_period_id);
          
          if (evalStudent.progress_period_id) {
            const ratings = await fetchRatingsForPeriod(evalStudent.progress_period_id);
            newEvaluations[evalStudent.student_id] = {
              ...ratings,
              progressPeriodId: evalStudent.progress_period_id,
            };
          }
        }
        
        setStudentEvaluations(newEvaluations);
      }

      setLoading(false);
    };

    fetchEvaluation();
  }, [id, navigate]);

  const fetchRatingsForPeriod = async (progressPeriodId: string): Promise<{ evaluations: AspectEvaluation; aspectNotes: AspectNotes }> => {
    const [bodyRes, locomotorRes, objectRes, socialRes] = await Promise.all([
      supabase
        .from("student_progress_body_management")
        .select("*")
        .eq("progress_period_id", progressPeriodId)
        .maybeSingle(),
      supabase
        .from("student_progress_locomotor_skills")
        .select("*")
        .eq("progress_period_id", progressPeriodId)
        .maybeSingle(),
      supabase
        .from("student_progress_object_control")
        .select("*")
        .eq("progress_period_id", progressPeriodId)
        .maybeSingle(),
      supabase
        .from("student_progress_social_emotional")
        .select("*")
        .eq("progress_period_id", progressPeriodId)
        .maybeSingle(),
    ]);

    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};

    // Body Management
    if (bodyRes.data) {
      evaluations["student_progress_body_management"] = {
        balance_static_rating: bodyRes.data.balance_static_rating || 0,
        balance_dynamic_rating: bodyRes.data.balance_dynamic_rating || 0,
        rolling_rating: bodyRes.data.rolling_rating || 0,
        hanging_rating: bodyRes.data.hanging_rating || 0,
        posture_rating: bodyRes.data.posture_rating || 0,
      };
      aspectNotes["student_progress_body_management"] = bodyRes.data.notes || "";
    } else {
      evaluations["student_progress_body_management"] = {
        balance_static_rating: 0, balance_dynamic_rating: 0, rolling_rating: 0, hanging_rating: 0, posture_rating: 0,
      };
      aspectNotes["student_progress_body_management"] = "";
    }

    // Locomotor Skills
    if (locomotorRes.data) {
      evaluations["student_progress_locomotor_skills"] = {
        running_rating: locomotorRes.data.running_rating || 0,
        jumping_rating: locomotorRes.data.jumping_rating || 0,
        hopping_rating: locomotorRes.data.hopping_rating || 0,
        skipping_rating: locomotorRes.data.skipping_rating || 0,
      };
      aspectNotes["student_progress_locomotor_skills"] = locomotorRes.data.notes || "";
    } else {
      evaluations["student_progress_locomotor_skills"] = {
        running_rating: 0, jumping_rating: 0, hopping_rating: 0, skipping_rating: 0,
      };
      aspectNotes["student_progress_locomotor_skills"] = "";
    }

    // Object Control
    if (objectRes.data) {
      evaluations["student_progress_object_control"] = {
        throwing_rating: objectRes.data.throwing_rating || 0,
        catching_rating: objectRes.data.catching_rating || 0,
        kicking_rating: objectRes.data.kicking_rating || 0,
        visual_motor_coordination_rating: objectRes.data.visual_motor_coordination_rating || 0,
      };
      aspectNotes["student_progress_object_control"] = objectRes.data.notes || "";
    } else {
      evaluations["student_progress_object_control"] = {
        throwing_rating: 0, catching_rating: 0, kicking_rating: 0, visual_motor_coordination_rating: 0,
      };
      aspectNotes["student_progress_object_control"] = "";
    }

    // Social & Emotional
    if (socialRes.data) {
      evaluations["student_progress_social_emotional"] = {
        self_awareness_rating: socialRes.data.self_awareness_rating || 0,
        self_management_regulation_rating: socialRes.data.self_management_regulation_rating || 0,
        social_awareness_rating: socialRes.data.social_awareness_rating || 0,
        relationship_skills_rating: socialRes.data.relationship_skills_rating || 0,
      };
      aspectNotes["student_progress_social_emotional"] = socialRes.data.notes || "";
    } else {
      evaluations["student_progress_social_emotional"] = {
        self_awareness_rating: 0, self_management_regulation_rating: 0, social_awareness_rating: 0, relationship_skills_rating: 0,
      };
      aspectNotes["student_progress_social_emotional"] = "";
    }

    return { evaluations, aspectNotes };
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

  const toggleStudentExpand = (studentId: string) => {
    setExpandedStudentId((prev) => (prev === studentId ? null : studentId));
  };

  const filteredStudents = assignedStudents.filter((student) => {
    const searchLower = studentSearch.toLowerCase();
    return (
      student.student_name.toLowerCase().includes(searchLower) ||
      student.preferred_name?.toLowerCase().includes(searchLower) ||
      student.room?.name?.toLowerCase().includes(searchLower)
    );
  });

  // Get students that have at least one rating
  const getEvaluatedStudentCount = () => {
    let count = 0;
    for (const studentId of Object.keys(studentEvaluations)) {
      const studentEval = studentEvaluations[studentId];
      if (studentEval) {
        const hasRating = ASPECTS_DATA.some((aspect) => {
          const aspectRatings = studentEval.evaluations[aspect.tableName];
          return aspectRatings && aspect.subAspects.some((sub) => aspectRatings[sub.key] > 0);
        });
        if (hasRating) count++;
      }
    }
    return count;
  };

  const handleSave = async () => {
    if (!id) return;

    // Validation
    if (!name.trim()) {
      toast.error("Please enter an evaluation name");
      return;
    }


    setSaving(true);
    try {
      // 1. Update the progress evaluation
      const { error: updateError } = await supabase
        .from("progress_evaluations")
        .update({
          name: name.trim(),
          description: description.trim() || null,
        })
        .eq("id", id);

      if (updateError) throw updateError;

      // 2. Update each student's ratings
      for (const studentId of Object.keys(studentEvaluations)) {
        const studentEval = studentEvaluations[studentId];
        if (!studentEval || !studentEval.progressPeriodId) continue;

        const { evaluations: ratings, aspectNotes } = studentEval;

        // Combine aspect notes into description
        const aspectNotesText = ASPECTS_DATA
          .filter((aspect) => aspectNotes[aspect.tableName]?.trim())
          .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.tableName]}`)
          .join("\n\n");
        
        const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

        // Update progress period
        await supabase
          .from("student_progress_periods")
          .update({
            description: fullDescription || null,
          })
          .eq("id", studentEval.progressPeriodId);

        // Update ratings for this student
        await updateRatingsForPeriod(studentEval.progressPeriodId, ratings, aspectNotes);
      }

      toast.success("Evaluation updated successfully");
      navigate("/progress");
    } catch (error: any) {
      console.error("Error saving evaluation:", error);
      toast.error(error.message || "Failed to save evaluation");
    } finally {
      setSaving(false);
    }
  };

  const updateRatingsForPeriod = async (periodId: string, ratings: AspectEvaluation, notes: AspectNotes) => {
    // Body Management - upsert
    const bodyRatings = ratings["student_progress_body_management"];
    if (bodyRatings) {
      const { data: existing } = await supabase
        .from("student_progress_body_management")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_body_management").update({
          balance_static_rating: bodyRatings.balance_static_rating || 0,
          balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 0,
          rolling_rating: bodyRatings.rolling_rating || 0,
          hanging_rating: bodyRatings.hanging_rating || 0,
          posture_rating: bodyRatings.posture_rating || 0,
          notes: notes["student_progress_body_management"] || null,
        }).eq("id", existing.id);
      } else if (Object.values(bodyRatings).some((r) => r > 0)) {
        await supabase.from("student_progress_body_management").insert({
          progress_period_id: periodId,
          balance_static_rating: bodyRatings.balance_static_rating || 0,
          balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 0,
          rolling_rating: bodyRatings.rolling_rating || 0,
          hanging_rating: bodyRatings.hanging_rating || 0,
          posture_rating: bodyRatings.posture_rating || 0,
          notes: notes["student_progress_body_management"] || null,
        });
      }
    }

    // Locomotor Skills - upsert
    const locomotorRatings = ratings["student_progress_locomotor_skills"];
    if (locomotorRatings) {
      const { data: existing } = await supabase
        .from("student_progress_locomotor_skills")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_locomotor_skills").update({
          running_rating: locomotorRatings.running_rating || 0,
          jumping_rating: locomotorRatings.jumping_rating || 0,
          hopping_rating: locomotorRatings.hopping_rating || 0,
          skipping_rating: locomotorRatings.skipping_rating || 0,
          notes: notes["student_progress_locomotor_skills"] || null,
        }).eq("id", existing.id);
      } else if (Object.values(locomotorRatings).some((r) => r > 0)) {
        await supabase.from("student_progress_locomotor_skills").insert({
          progress_period_id: periodId,
          running_rating: locomotorRatings.running_rating || 0,
          jumping_rating: locomotorRatings.jumping_rating || 0,
          hopping_rating: locomotorRatings.hopping_rating || 0,
          skipping_rating: locomotorRatings.skipping_rating || 0,
          notes: notes["student_progress_locomotor_skills"] || null,
        });
      }
    }

    // Object Control - upsert
    const objectRatings = ratings["student_progress_object_control"];
    if (objectRatings) {
      const { data: existing } = await supabase
        .from("student_progress_object_control")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_object_control").update({
          throwing_rating: objectRatings.throwing_rating || 0,
          catching_rating: objectRatings.catching_rating || 0,
          kicking_rating: objectRatings.kicking_rating || 0,
          visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 0,
          notes: notes["student_progress_object_control"] || null,
        }).eq("id", existing.id);
      } else if (Object.values(objectRatings).some((r) => r > 0)) {
        await supabase.from("student_progress_object_control").insert({
          progress_period_id: periodId,
          throwing_rating: objectRatings.throwing_rating || 0,
          catching_rating: objectRatings.catching_rating || 0,
          kicking_rating: objectRatings.kicking_rating || 0,
          visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 0,
          notes: notes["student_progress_object_control"] || null,
        });
      }
    }

    // Social & Emotional - upsert
    const socialRatings = ratings["student_progress_social_emotional"];
    if (socialRatings) {
      const { data: existing } = await supabase
        .from("student_progress_social_emotional")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_social_emotional").update({
          self_awareness_rating: socialRatings.self_awareness_rating || 0,
          self_management_regulation_rating: socialRatings.self_management_regulation_rating || 0,
          social_awareness_rating: socialRatings.social_awareness_rating || 0,
          relationship_skills_rating: socialRatings.relationship_skills_rating || 0,
          notes: notes["student_progress_social_emotional"] || null,
        }).eq("id", existing.id);
      } else if (Object.values(socialRatings).some((r) => r > 0)) {
        await supabase.from("student_progress_social_emotional").insert({
          progress_period_id: periodId,
          self_awareness_rating: socialRatings.self_awareness_rating || 0,
          self_management_regulation_rating: socialRatings.self_management_regulation_rating || 0,
          social_awareness_rating: socialRatings.social_awareness_rating || 0,
          relationship_skills_rating: socialRatings.relationship_skills_rating || 0,
          notes: notes["student_progress_social_emotional"] || null,
        });
      }
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading evaluation...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/progress")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">Edit Progress Evaluation</h1>
            <p className="text-sm text-muted-foreground">Update evaluation details and student ratings</p>
          </div>
        </div>

        {/* Evaluation Info Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Evaluation Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {lessonInfo && (
              <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  Linked Lesson
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{lessonInfo.lessonName}</span>
                    {lessonInfo.lessonCode && <span className="text-xs">({lessonInfo.lessonCode})</span>}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{lessonInfo.lessonDate ? new Date(lessonInfo.lessonDate).toLocaleDateString() : "N/A"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{lessonInfo.startTime} - {lessonInfo.endTime}</span>
                  </div>
                  {lessonInfo.teacherName && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                      <span>{lessonInfo.teacherName}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm">Evaluation Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Term 1 Evaluation 2025"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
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

        {/* Student Evaluations with Accordion */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base md:text-lg">Student Evaluations</CardTitle>
              <Badge variant="outline">
                {getEvaluatedStudentCount()} / {assignedStudents.length} evaluated
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search */}
            <div className="relative">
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

            {filteredStudents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No students found
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="space-y-2 pr-4">
                  {filteredStudents.map((student) => {
                    const isExpanded = expandedStudentId === student.id;
                    const progress = getStudentProgress(student.id);
                    const studentEval = studentEvaluations[student.id];

                    return (
                      <Collapsible
                        key={student.id}
                        open={isExpanded}
                        onOpenChange={() => toggleStudentExpand(student.id)}
                      >
                        <CollapsibleTrigger asChild>
                          <div
                            className={cn(
                              "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors border",
                              isExpanded 
                                ? "bg-primary/5 border-primary/30" 
                                : "hover:bg-muted/50 border-transparent"
                            )}
                          >
                            {student.photo_url ? (
                              <img
                                src={student.photo_url}
                                alt={student.student_name}
                                className="h-10 w-10 rounded-full object-cover"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                                {student.student_name.charAt(0)}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium">
                                {student.preferred_name || student.student_name}
                              </p>
                              {student.room?.name && (
                                <p className="text-xs text-muted-foreground">
                                  {student.room.name}
                                </p>
                              )}
                            </div>
                            <Badge 
                              variant={progress.rated > 0 ? "default" : "secondary"}
                              className="mr-2"
                            >
                              {progress.rated}/{progress.total}
                            </Badge>
                            <ChevronDown 
                              className={cn(
                                "h-5 w-5 text-muted-foreground transition-transform",
                                isExpanded && "rotate-180"
                              )} 
                            />
                          </div>
                        </CollapsibleTrigger>
                        
                        <CollapsibleContent>
                          <div className="mt-2 p-4 bg-muted/30 rounded-lg border space-y-6">
                            {/* Evaluation Form for this student */}
                            {ASPECTS_DATA.map((aspectData) => {
                              const aspectEval = studentEval?.evaluations[aspectData.tableName] || {};
                              const aspectNote = studentEval?.aspectNotes[aspectData.tableName] || "";

                              return (
                                <div key={aspectData.tableName} className="space-y-3">
                                  <h4 className="font-semibold text-sm text-primary">
                                    {aspectData.aspect}
                                  </h4>
                                  <div className="space-y-3">
                                    {aspectData.subAspects.map((sub) => (
                                      <div key={sub.key} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium">{sub.name}</p>
                                          {sub.description && (
                                            <p className="text-xs text-muted-foreground line-clamp-1">
                                              {sub.description}
                                            </p>
                                          )}
                                        </div>
                                        <StarRating
                                          rating={aspectEval[sub.key] || 0}
                                          onRatingChange={(rating) =>
                                            handleRatingChange(student.id, aspectData.tableName, sub.key, rating)
                                          }
                                        />
                                      </div>
                                    ))}
                                  </div>
                                  <Textarea
                                    placeholder={`Notes for ${aspectData.aspect}...`}
                                    value={aspectNote}
                                    onChange={(e) =>
                                      handleAspectNoteChange(student.id, aspectData.tableName, e.target.value)
                                    }
                                    rows={2}
                                    className="text-sm"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate("/progress")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
