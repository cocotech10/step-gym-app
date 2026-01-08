import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, Search, X, Check, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useRoomSubAspects } from "@/hooks/useRoomSubAspects";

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

export default function EditProgressEvaluation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [periodStartDate, setPeriodStartDate] = useState("");
  const [periodEndDate, setPeriodEndDate] = useState("");
  const [description, setDescription] = useState("");
  
  // Student selection
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [originalStudentIds, setOriginalStudentIds] = useState<Set<string>>(new Set());
  const [evaluationStudents, setEvaluationStudents] = useState<EvaluationStudent[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [evaluationRoomId, setEvaluationRoomId] = useState<string | null>(null);

  // Evaluation ratings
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

  // Fetch enabled sub-aspects based on room's lesson schedule
  const { isSubAspectEnabled, loading: loadingSubAspects, hasAnySubAspects } = useRoomSubAspects({
    roomId: evaluationRoomId,
    periodStartDate,
    periodEndDate,
  });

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
      setPeriodStartDate(evalData.period_start_date);
      setPeriodEndDate(evalData.period_end_date);
      setDescription(evalData.description || "");

      // Fetch assigned students
      const { data: assignedStudents } = await supabase
        .from("progress_evaluation_students")
        .select("id, student_id, progress_period_id")
        .eq("progress_evaluation_id", id);

      if (assignedStudents && assignedStudents.length > 0) {
        setEvaluationStudents(assignedStudents);
        const studentIds = new Set(assignedStudents.map(s => s.student_id));
        setSelectedStudentIds(studentIds);
        setOriginalStudentIds(new Set(studentIds));

        // Get the room ID from the first assigned student
        const firstStudentId = assignedStudents[0].student_id;
        const { data: studentData } = await supabase
          .from("students")
          .select("room_id")
          .eq("id", firstStudentId)
          .single();

        if (studentData?.room_id) {
          setEvaluationRoomId(studentData.room_id);
        }

        // Fetch ratings from the first assigned student's progress period
        const firstWithPeriod = assignedStudents.find(s => s.progress_period_id);
        if (firstWithPeriod?.progress_period_id) {
          await fetchRatings(firstWithPeriod.progress_period_id);
        }
      }

      setLoading(false);
    };

    fetchEvaluation();
  }, [id, navigate]);

  const fetchRatings = async (progressPeriodId: string) => {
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

    const newEvaluations: EvaluationState = {};
    const newNotes: AspectNotesState = {};

    // Body Management
    if (bodyRes.data) {
      newEvaluations["student_progress_body_management"] = {
        balance_static_rating: bodyRes.data.balance_static_rating || 0,
        balance_dynamic_rating: bodyRes.data.balance_dynamic_rating || 0,
        rolling_rating: bodyRes.data.rolling_rating || 0,
        hanging_rating: bodyRes.data.hanging_rating || 0,
        posture_rating: bodyRes.data.posture_rating || 0,
      };
      newNotes["student_progress_body_management"] = bodyRes.data.notes || "";
    } else {
      newEvaluations["student_progress_body_management"] = {
        balance_static_rating: 0, balance_dynamic_rating: 0, rolling_rating: 0, hanging_rating: 0, posture_rating: 0,
      };
      newNotes["student_progress_body_management"] = "";
    }

    // Locomotor Skills
    if (locomotorRes.data) {
      newEvaluations["student_progress_locomotor_skills"] = {
        running_rating: locomotorRes.data.running_rating || 0,
        jumping_rating: locomotorRes.data.jumping_rating || 0,
        hopping_rating: locomotorRes.data.hopping_rating || 0,
        skipping_rating: locomotorRes.data.skipping_rating || 0,
      };
      newNotes["student_progress_locomotor_skills"] = locomotorRes.data.notes || "";
    } else {
      newEvaluations["student_progress_locomotor_skills"] = {
        running_rating: 0, jumping_rating: 0, hopping_rating: 0, skipping_rating: 0,
      };
      newNotes["student_progress_locomotor_skills"] = "";
    }

    // Object Control
    if (objectRes.data) {
      newEvaluations["student_progress_object_control"] = {
        throwing_rating: objectRes.data.throwing_rating || 0,
        catching_rating: objectRes.data.catching_rating || 0,
        kicking_rating: objectRes.data.kicking_rating || 0,
        visual_motor_coordination_rating: objectRes.data.visual_motor_coordination_rating || 0,
      };
      newNotes["student_progress_object_control"] = objectRes.data.notes || "";
    } else {
      newEvaluations["student_progress_object_control"] = {
        throwing_rating: 0, catching_rating: 0, kicking_rating: 0, visual_motor_coordination_rating: 0,
      };
      newNotes["student_progress_object_control"] = "";
    }

    // Social & Emotional
    if (socialRes.data) {
      newEvaluations["student_progress_social_emotional"] = {
        self_awareness_rating: socialRes.data.self_awareness_rating || 0,
        self_management_regulation_rating: socialRes.data.self_management_regulation_rating || 0,
        social_awareness_rating: socialRes.data.social_awareness_rating || 0,
        relationship_skills_rating: socialRes.data.relationship_skills_rating || 0,
      };
      newNotes["student_progress_social_emotional"] = socialRes.data.notes || "";
    } else {
      newEvaluations["student_progress_social_emotional"] = {
        self_awareness_rating: 0, self_management_regulation_rating: 0, social_awareness_rating: 0, relationship_skills_rating: 0,
      };
      newNotes["student_progress_social_emotional"] = "";
    }

    setEvaluations(newEvaluations);
    setAspectNotes(newNotes);
  };

  useEffect(() => {
    const fetchStudents = async () => {
      setLoadingStudents(true);
      const { data, error } = await supabase
        .from("students")
        .select("id, student_name, preferred_name, photo_url, room_id, room:rooms(name)")
        .eq("status", "active")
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

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return newSet;
    });
  };

  const selectAllStudents = () => {
    setSelectedStudentIds(new Set(filteredStudents.map(s => s.id)));
  };

  const deselectAllStudents = () => {
    setSelectedStudentIds(new Set());
  };

  const filteredStudents = students.filter((student) => {
    const searchLower = studentSearch.toLowerCase();
    return (
      student.student_name.toLowerCase().includes(searchLower) ||
      student.preferred_name?.toLowerCase().includes(searchLower) ||
      student.room?.name?.toLowerCase().includes(searchLower)
    );
  });

  const handleSave = async () => {
    if (!id) return;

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

    if (selectedStudentIds.size === 0) {
      toast.error("Please select at least one student");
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
      // 1. Update the progress evaluation
      const { error: updateError } = await supabase
        .from("progress_evaluations")
        .update({
          name: name.trim(),
          period_start_date: periodStartDate,
          period_end_date: periodEndDate,
          description: description.trim() || null,
        })
        .eq("id", id);

      if (updateError) throw updateError;

      // 2. Handle student changes
      const addedStudentIds = [...selectedStudentIds].filter(sid => !originalStudentIds.has(sid));
      const removedStudentIds = [...originalStudentIds].filter(sid => !selectedStudentIds.has(sid));

      // Remove students that were deselected
      for (const studentId of removedStudentIds) {
        const evalStudent = evaluationStudents.find(es => es.student_id === studentId);
        if (evalStudent) {
          await supabase
            .from("progress_evaluation_students")
            .delete()
            .eq("id", evalStudent.id);

          if (evalStudent.progress_period_id) {
            await supabase
              .from("student_progress_periods")
              .delete()
              .eq("id", evalStudent.progress_period_id);
          }
        }
      }

      // Combine aspect notes into description
      const aspectNotesText = ASPECTS_DATA
        .filter((aspect) => aspectNotes[aspect.tableName]?.trim())
        .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.tableName]}`)
        .join("\n\n");
      
      const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");
      const ratings = evaluations;

      // Add newly selected students with ratings
      for (const studentId of addedStudentIds) {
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

        const { error: linkError } = await supabase
          .from("progress_evaluation_students")
          .insert({
            progress_evaluation_id: id,
            student_id: studentId,
            progress_period_id: periodData.id,
          });

        if (linkError) throw linkError;

        // Insert ratings for new student
        await insertRatingsForPeriod(periodData.id, ratings, aspectNotes);
      }

      // Update existing students' progress periods with new dates and ratings
      for (const evalStudent of evaluationStudents) {
        if (selectedStudentIds.has(evalStudent.student_id) && evalStudent.progress_period_id) {
          await supabase
            .from("student_progress_periods")
            .update({
              period_start_date: periodStartDate,
              period_end_date: periodEndDate,
              description: fullDescription || null,
            })
            .eq("id", evalStudent.progress_period_id);

          // Update ratings for existing students
          await updateRatingsForPeriod(evalStudent.progress_period_id, ratings, aspectNotes);
        }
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

  const insertRatingsForPeriod = async (periodId: string, ratings: EvaluationState, notes: AspectNotesState) => {
    // Body Management
    const bodyRatings = ratings["student_progress_body_management"];
    if (bodyRatings && Object.values(bodyRatings).some((r) => r > 0)) {
      await supabase.from("student_progress_body_management").insert({
        progress_period_id: periodId,
        balance_static_rating: bodyRatings.balance_static_rating || 1,
        balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 1,
        rolling_rating: bodyRatings.rolling_rating || 1,
        hanging_rating: bodyRatings.hanging_rating || 1,
        posture_rating: bodyRatings.posture_rating || 1,
        notes: notes["student_progress_body_management"] || null,
      });
    }

    // Locomotor Skills
    const locomotorRatings = ratings["student_progress_locomotor_skills"];
    if (locomotorRatings && Object.values(locomotorRatings).some((r) => r > 0)) {
      await supabase.from("student_progress_locomotor_skills").insert({
        progress_period_id: periodId,
        running_rating: locomotorRatings.running_rating || 1,
        jumping_rating: locomotorRatings.jumping_rating || 1,
        hopping_rating: locomotorRatings.hopping_rating || 1,
        skipping_rating: locomotorRatings.skipping_rating || 1,
        notes: notes["student_progress_locomotor_skills"] || null,
      });
    }

    // Object Control
    const objectRatings = ratings["student_progress_object_control"];
    if (objectRatings && Object.values(objectRatings).some((r) => r > 0)) {
      await supabase.from("student_progress_object_control").insert({
        progress_period_id: periodId,
        throwing_rating: objectRatings.throwing_rating || 1,
        catching_rating: objectRatings.catching_rating || 1,
        kicking_rating: objectRatings.kicking_rating || 1,
        visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 1,
        notes: notes["student_progress_object_control"] || null,
      });
    }

    // Social & Emotional
    const socialRatings = ratings["student_progress_social_emotional"];
    if (socialRatings && Object.values(socialRatings).some((r) => r > 0)) {
      await supabase.from("student_progress_social_emotional").insert({
        progress_period_id: periodId,
        self_awareness_rating: socialRatings.self_awareness_rating || 1,
        self_management_regulation_rating: socialRatings.self_management_regulation_rating || 1,
        social_awareness_rating: socialRatings.social_awareness_rating || 1,
        relationship_skills_rating: socialRatings.relationship_skills_rating || 1,
        notes: notes["student_progress_social_emotional"] || null,
      });
    }
  };

  const updateRatingsForPeriod = async (periodId: string, ratings: EvaluationState, notes: AspectNotesState) => {
    // Body Management - upsert
    const bodyRatings = ratings["student_progress_body_management"];
    if (bodyRatings && Object.values(bodyRatings).some((r) => r > 0)) {
      const { data: existing } = await supabase
        .from("student_progress_body_management")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_body_management").update({
          balance_static_rating: bodyRatings.balance_static_rating || 1,
          balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 1,
          rolling_rating: bodyRatings.rolling_rating || 1,
          hanging_rating: bodyRatings.hanging_rating || 1,
          posture_rating: bodyRatings.posture_rating || 1,
          notes: notes["student_progress_body_management"] || null,
        }).eq("id", existing.id);
      } else {
        await supabase.from("student_progress_body_management").insert({
          progress_period_id: periodId,
          balance_static_rating: bodyRatings.balance_static_rating || 1,
          balance_dynamic_rating: bodyRatings.balance_dynamic_rating || 1,
          rolling_rating: bodyRatings.rolling_rating || 1,
          hanging_rating: bodyRatings.hanging_rating || 1,
          posture_rating: bodyRatings.posture_rating || 1,
          notes: notes["student_progress_body_management"] || null,
        });
      }
    }

    // Locomotor Skills - upsert
    const locomotorRatings = ratings["student_progress_locomotor_skills"];
    if (locomotorRatings && Object.values(locomotorRatings).some((r) => r > 0)) {
      const { data: existing } = await supabase
        .from("student_progress_locomotor_skills")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_locomotor_skills").update({
          running_rating: locomotorRatings.running_rating || 1,
          jumping_rating: locomotorRatings.jumping_rating || 1,
          hopping_rating: locomotorRatings.hopping_rating || 1,
          skipping_rating: locomotorRatings.skipping_rating || 1,
          notes: notes["student_progress_locomotor_skills"] || null,
        }).eq("id", existing.id);
      } else {
        await supabase.from("student_progress_locomotor_skills").insert({
          progress_period_id: periodId,
          running_rating: locomotorRatings.running_rating || 1,
          jumping_rating: locomotorRatings.jumping_rating || 1,
          hopping_rating: locomotorRatings.hopping_rating || 1,
          skipping_rating: locomotorRatings.skipping_rating || 1,
          notes: notes["student_progress_locomotor_skills"] || null,
        });
      }
    }

    // Object Control - upsert
    const objectRatings = ratings["student_progress_object_control"];
    if (objectRatings && Object.values(objectRatings).some((r) => r > 0)) {
      const { data: existing } = await supabase
        .from("student_progress_object_control")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_object_control").update({
          throwing_rating: objectRatings.throwing_rating || 1,
          catching_rating: objectRatings.catching_rating || 1,
          kicking_rating: objectRatings.kicking_rating || 1,
          visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 1,
          notes: notes["student_progress_object_control"] || null,
        }).eq("id", existing.id);
      } else {
        await supabase.from("student_progress_object_control").insert({
          progress_period_id: periodId,
          throwing_rating: objectRatings.throwing_rating || 1,
          catching_rating: objectRatings.catching_rating || 1,
          kicking_rating: objectRatings.kicking_rating || 1,
          visual_motor_coordination_rating: objectRatings.visual_motor_coordination_rating || 1,
          notes: notes["student_progress_object_control"] || null,
        });
      }
    }

    // Social & Emotional - upsert
    const socialRatings = ratings["student_progress_social_emotional"];
    if (socialRatings && Object.values(socialRatings).some((r) => r > 0)) {
      const { data: existing } = await supabase
        .from("student_progress_social_emotional")
        .select("id")
        .eq("progress_period_id", periodId)
        .maybeSingle();

      if (existing) {
        await supabase.from("student_progress_social_emotional").update({
          self_awareness_rating: socialRatings.self_awareness_rating || 1,
          self_management_regulation_rating: socialRatings.self_management_regulation_rating || 1,
          social_awareness_rating: socialRatings.social_awareness_rating || 1,
          relationship_skills_rating: socialRatings.relationship_skills_rating || 1,
          notes: notes["student_progress_social_emotional"] || null,
        }).eq("id", existing.id);
      } else {
        await supabase.from("student_progress_social_emotional").insert({
          progress_period_id: periodId,
          self_awareness_rating: socialRatings.self_awareness_rating || 1,
          self_management_regulation_rating: socialRatings.self_management_regulation_rating || 1,
          social_awareness_rating: socialRatings.social_awareness_rating || 1,
          relationship_skills_rating: socialRatings.relationship_skills_rating || 1,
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
            <p className="text-sm text-muted-foreground">Update evaluation details, ratings, and assigned students</p>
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

        {/* Student Selection Section */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base md:text-lg">Assigned Students *</CardTitle>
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
                  placeholder="Search students by name or room..."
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
              <div className="text-center py-4 text-muted-foreground">No students found</div>
            ) : (
              <ScrollArea className="h-[250px] border rounded-lg">
                <div className="p-2 space-y-1">
                  {filteredStudents.map((student) => {
                    const isSelected = selectedStudentIds.has(student.id);
                    const isOriginal = originalStudentIds.has(student.id);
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
                          {student.room?.name && (
                            <p className="text-xs text-muted-foreground">{student.room.name}</p>
                          )}
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 text-primary" />
                        )}
                        {isOriginal && isSelected && (
                          <Badge variant="secondary" className="text-xs">Already assigned</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}

            <p className="text-xs text-muted-foreground">
              Note: Removing a student will delete their associated progress period and ratings for this evaluation.
            </p>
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
        {loadingSubAspects ? (
          <div className="text-center py-4 text-muted-foreground">Loading sub-aspects from lesson schedule...</div>
        ) : (
          ASPECTS_DATA.map((aspectGroup) => {
            // Check if any sub-aspect in this group is enabled
            const hasEnabledSubAspects = aspectGroup.subAspects.some((subAspect) =>
              isSubAspectEnabled(aspectGroup.tableName, subAspect.key)
            );

            return (
              <Card key={aspectGroup.tableName}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base md:text-lg">{aspectGroup.aspect}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Sub-aspects */}
                  <div className="space-y-3">
                    {aspectGroup.subAspects.map((subAspect) => {
                      const rating = evaluations[aspectGroup.tableName]?.[subAspect.key] || 0;
                      const isEnabled = isSubAspectEnabled(aspectGroup.tableName, subAspect.key);

                      // Show empty/disabled state for non-enabled sub-aspects
                      if (!isEnabled && evaluationRoomId && hasAnySubAspects) {
                        return (
                          <div
                            key={subAspect.key}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/20 opacity-50"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm md:text-base text-muted-foreground">{subAspect.name}</p>
                              {subAspect.description && (
                                <p className="text-xs md:text-sm text-muted-foreground/70 line-clamp-2">{subAspect.description}</p>
                              )}
                            </div>
                            <div className="flex-shrink-0">
                              <span className="text-xs text-muted-foreground italic">Not in lesson schedule</span>
                            </div>
                          </div>
                        );
                      }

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

                  {/* Aspect Note - only show if there are enabled sub-aspects */}
                  {(!evaluationRoomId || !hasAnySubAspects || hasEnabledSubAspects) && (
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
                  )}
                </CardContent>
              </Card>
            );
          })
        )}

        {/* Save Button */}
        <div className="flex justify-end gap-3 pb-4">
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
