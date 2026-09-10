import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Save, Star, Search, X, Building2, Info, ChevronDown, Clock, Calendar, User, BookOpen, Zap, Hand, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useFMSData, type AspectData } from "@/hooks/useFMSData";
import { AutoConvertScoreInput } from "@/components/progress/AutoConvertScoreInput";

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

type EvaluationMode = "automatic" | "manual";

interface SubAspectRatings {
  [subAspectKey: string]: number;
}

interface AspectEvaluation {
  [categoryKey: string]: SubAspectRatings;
}

interface AspectNotes {
  [categoryKey: string]: string;
}

// Per-student evaluation state
interface StudentEvaluationState {
  [studentId: string]: {
    evaluations: AspectEvaluation;
    aspectNotes: AspectNotes;
    additionalNotes: string;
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
          className="p-0.5 transition-colors"
          onClick={() => onRatingChange(rating === star ? 0 : star)}
          onMouseEnter={() => setHoveredRating(star)}
          onMouseLeave={() => setHoveredRating(0)}
        >
          <Star
            className={cn(
              "h-5 w-5 transition-colors",
              star <= (hoveredRating || rating)
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground/30"
            )}
          />
        </button>
      ))}
    </div>
  );
}

export default function CreateProgressEvaluation() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [evaluationDate, setEvaluationDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [staffId, setStaffId] = useState<string>("");
  const [staffList, setStaffList] = useState<{ id: string; name: string }[]>([]);
  const [description, setDescription] = useState("");
  
  // Dynamic FMS data from DB
  const { aspectsData: ASPECTS_DATA, loading: loadingFMS } = useFMSData();
  
  // Evaluation mode: automatic (from lessons) or manual (select sub-aspects)
  const [evaluationMode, setEvaluationMode] = useState<EvaluationMode>("automatic");
  
  // Manual mode: selected sub-aspects
  const [manualSelectedSubAspects, setManualSelectedSubAspects] = useState<RelevantSubAspect[]>([]);
  
  // Lesson info from URL params (when coming from room schedule)
  const roomLessonId = searchParams.get("room_lesson_id");
  const lessonName = searchParams.get("lesson_name") || "";
  const lessonCode = searchParams.get("lesson_code") || "";
  const lessonDate = searchParams.get("lesson_date") || "";
  const startTime = searchParams.get("start_time") || "";
  const endTime = searchParams.get("end_time") || "";
  const teacherName = searchParams.get("teacher_name") || "";
  const hasLessonInfo = !!roomLessonId;
  
  // Room selection
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  
  // Relevant sub-aspects based on room's scheduled lessons (automatic mode)
  const [relevantSubAspects, setRelevantSubAspects] = useState<RelevantSubAspect[]>([]);
  const [loadingRelevantSubAspects, setLoadingRelevantSubAspects] = useState(false);
  
  // Student selection
  const [students, setStudents] = useState<Student[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [loadingStudents, setLoadingStudents] = useState(false);
  
  // Per-student evaluations - keyed by student ID
  const [studentEvaluations, setStudentEvaluations] = useState<StudentEvaluationState>({});
  // Raw score inputs for auto-convert sub-aspects: `${studentId}:${categoryKey}:${subKey}`
  const [autoConvertScores, setAutoConvertScores] = useState<Record<string, string>>({});
  // Per sub-aspect notes for auto-convert: same key format
  const [autoConvertNotes, setAutoConvertNotes] = useState<Record<string, string>>({});
  
  // Expanded students (accordion state)
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  // Toggle manual sub-aspect selection
  const toggleManualSubAspect = (category: string, subAspectKey: string) => {
    setManualSelectedSubAspects((prev) => {
      const exists = prev.some(
        (sa) => sa.category === category && sa.sub_aspect_key === subAspectKey
      );
      if (exists) {
        return prev.filter(
          (sa) => !(sa.category === category && sa.sub_aspect_key === subAspectKey)
        );
      } else {
        return [...prev, { category, sub_aspect_key: subAspectKey }];
      }
    });
  };

  // Toggle all sub-aspects in a category
  const toggleCategory = (categoryKey: string) => {
    const aspectData = ASPECTS_DATA.find((a) => a.categoryKey === categoryKey);
    if (!aspectData) return;

    const allSelected = aspectData.subAspects.every((sub) =>
      manualSelectedSubAspects.some(
        (sa) => sa.category === categoryKey && sa.sub_aspect_key === sub.subAspectKey
      )
    );

    if (allSelected) {
      setManualSelectedSubAspects((prev) =>
        prev.filter((sa) => sa.category !== categoryKey)
      );
    } else {
      const newSubAspects = aspectData.subAspects.map((sub) => ({
        category: categoryKey,
        sub_aspect_key: sub.subAspectKey,
      }));
      setManualSelectedSubAspects((prev) => {
        const filtered = prev.filter((sa) => sa.category !== categoryKey);
        return [...filtered, ...newSubAspects];
      });
    }
  };

  // Initialize empty evaluation for a student
  const createEmptyEvaluation = (): { evaluations: AspectEvaluation; aspectNotes: AspectNotes; additionalNotes: string } => {
    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};
    ASPECTS_DATA.forEach((aspect) => {
      evaluations[aspect.categoryKey] = {};
      aspect.subAspects.forEach((sub) => {
        evaluations[aspect.categoryKey][sub.key] = 0;
      });
      aspectNotes[aspect.categoryKey] = "";
    });
    return { evaluations, aspectNotes, additionalNotes: "" };
  };

  // Get active sub-aspects based on mode
  const activeSubAspects = useMemo(() => {
    return evaluationMode === "automatic" ? relevantSubAspects : manualSelectedSubAspects;
  }, [evaluationMode, relevantSubAspects, manualSelectedSubAspects]);

  // Filter ASPECTS_DATA based on active sub-aspects
  const filteredAspectsData = useMemo(() => {
    if (activeSubAspects.length === 0) return [];
    
    return ASPECTS_DATA.map((aspect) => {
      const filteredSubAspects = aspect.subAspects.filter((sub) =>
        activeSubAspects.some(
          (rel) => rel.category === aspect.categoryKey && rel.sub_aspect_key === sub.subAspectKey
        )
      );
      
      if (filteredSubAspects.length === 0) return null;
      
      return {
        ...aspect,
        subAspects: filteredSubAspects,
      };
    }).filter(Boolean) as typeof ASPECTS_DATA;
  }, [activeSubAspects, ASPECTS_DATA]);

  // Calculate student progress (rated count / total)
  const getStudentProgress = (studentId: string) => {
    const studentEval = studentEvaluations[studentId];
    if (!studentEval) return { rated: 0, total: 0 };
    
    let ratedCount = 0;
    let totalCount = 0;
    
    filteredAspectsData.forEach((aspect) => {
      const ratings = studentEval.evaluations[aspect.categoryKey];
      aspect.subAspects.forEach((sub) => {
        totalCount++;
        if (ratings && ratings[sub.key] > 0) ratedCount++;
      });
    });
    
    return { rated: ratedCount, total: totalCount };
  };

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

    // Fetch active staff for evaluator dropdown
    const fetchStaff = async () => {
      const { data } = await supabase
        .from("staff")
        .select("id, name")
        .eq("status", "active")
        .eq("role", "teacher")
        .order("name");
      setStaffList(data || []);
    };
    fetchStaff();
  }, []);
  // Fetch students when room is selected
  useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedRoomId) {
        setStudents([]);
        setStudentEvaluations({});
        setAutoConvertScores({});
        setAutoConvertNotes({});
        setExpandedStudentId(null);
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
        // Initialize empty evaluations for all students
        const initialEvaluations: StudentEvaluationState = {};
        (data || []).forEach((student) => {
          initialEvaluations[student.id] = createEmptyEvaluation();
        });
        setStudentEvaluations(initialEvaluations);
        setAutoConvertScores({});
        setAutoConvertNotes({});
      }
      setLoadingStudents(false);
    };

    fetchStudents();
  }, [selectedRoomId, ASPECTS_DATA]);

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
      setStudentEvaluations({});
      setAutoConvertScores({});
      setAutoConvertNotes({});
      setExpandedStudentId(null);
    }
  };

  const autoScoreKey = (studentId: string, categoryKey: string, subAspectKey: string) =>
    `${studentId}:${categoryKey}:${subAspectKey}`;

  const handleRatingChange = (studentId: string, categoryKey: string, subAspectKey: string, rating: number) => {
    setStudentEvaluations((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        evaluations: {
          ...prev[studentId]?.evaluations,
          [categoryKey]: {
            ...prev[studentId]?.evaluations?.[categoryKey],
            [subAspectKey]: rating,
          },
        },
      },
    }));
  };

  const handleAutoScoreChange = (
    studentId: string,
    categoryKey: string,
    subAspectKey: string,
    score: string,
    rating: number
  ) => {
    setAutoConvertScores((prev) => ({
      ...prev,
      [autoScoreKey(studentId, categoryKey, subAspectKey)]: score,
    }));
    handleRatingChange(studentId, categoryKey, subAspectKey, rating);
  };

  const handleAutoNotesChange = (
    studentId: string,
    categoryKey: string,
    subAspectKey: string,
    notes: string
  ) => {
    setAutoConvertNotes((prev) => ({
      ...prev,
      [autoScoreKey(studentId, categoryKey, subAspectKey)]: notes,
    }));
  };

  const handleAspectNoteChange = (studentId: string, categoryKey: string, note: string) => {
    setStudentEvaluations((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        aspectNotes: {
          ...prev[studentId]?.aspectNotes,
          [categoryKey]: note,
        },
      },
    }));
  };

  const handleAdditionalNotesChange = (studentId: string, note: string) => {
    setStudentEvaluations((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        additionalNotes: note,
      },
    }));
  };

  const toggleStudentExpand = (studentId: string) => {
    setExpandedStudentId((prev) => (prev === studentId ? null : studentId));
  };

  const filteredStudents = students.filter((student) => {
    const searchLower = studentSearch.toLowerCase();
    return (
      student.student_name.toLowerCase().includes(searchLower) ||
      student.preferred_name?.toLowerCase().includes(searchLower)
    );
  });

  // Get students that have at least one rating
  const getEvaluatedStudentIds = () => {
    const evaluatedIds: string[] = [];
    
    for (const studentId of Object.keys(studentEvaluations)) {
      const studentEval = studentEvaluations[studentId];
      if (studentEval) {
        const hasRating = filteredAspectsData.some((aspect) => {
          const aspectRatings = studentEval.evaluations[aspect.categoryKey];
          return aspectRatings && aspect.subAspects.some((sub) => aspectRatings[sub.key] > 0);
        });
        if (hasRating) {
          evaluatedIds.push(studentId);
        }
      }
    }
    
    return evaluatedIds;
  };

  const handleSave = async () => {
    // Validation
    if (!name.trim()) {
      toast.error("Please enter an evaluation name");
      return;
    }

    if (!selectedRoomId) {
      toast.error("Please select a room");
      return;
    }

    const evaluatedStudentIds = getEvaluatedStudentIds();
    
    if (evaluatedStudentIds.length === 0) {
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
          description: description.trim() || null,
          room_lesson_id: roomLessonId || null,
          evaluation_date: evaluationDate,
          staff_id: staffId || null,
        })
        .select()
        .single();

      if (evaluationError) throw evaluationError;

      // 2. For each student with ratings, create progress period and ratings
      for (const studentId of evaluatedStudentIds) {
        const studentEval = studentEvaluations[studentId];
        if (!studentEval) continue;

        const { evaluations: ratings, aspectNotes } = studentEval;

        // Combine aspect notes into description (only from filtered aspects)
        const aspectNotesText = filteredAspectsData
          .filter((aspect) => aspectNotes[aspect.categoryKey]?.trim())
          .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.categoryKey]}`)
          .join("\n\n");
        
        const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

        // Create progress period for the student
        const { data: periodData, error: periodError } = await supabase
          .from("student_progress_periods")
          .insert({
            student_id: studentId,
            period_start_date: evaluationDate,
            period_end_date: evaluationDate,
            description: fullDescription || null,
            additional_notes: studentEval.additionalNotes?.trim() || null,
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

        // Insert ratings into generic student_progress_ratings table
        const ratingsToInsert: {
          progress_period_id: string;
          category_key: string;
          sub_aspect_key: string;
          rating: number;
          raw_score: number | null;
          notes: string | null;
        }[] = [];
        
        for (const aspect of filteredAspectsData) {
          const aspectRatings = ratings[aspect.categoryKey];
          if (!aspectRatings) continue;
          
          for (const sub of aspect.subAspects) {
            const ratingValue = aspectRatings[sub.key] || 0;
            const scoreKey = autoScoreKey(studentId, aspect.categoryKey, sub.key);
            const scoreRaw = autoConvertScores[scoreKey]?.trim() ?? "";
            const noteRaw = autoConvertNotes[scoreKey]?.trim() ?? "";
            const parsedScore = scoreRaw === "" ? null : Number(scoreRaw);
            const rawScore =
              parsedScore !== null && !Number.isNaN(parsedScore) ? parsedScore : null;

            if (ratingValue > 0 || noteRaw || rawScore !== null) {
              ratingsToInsert.push({
                progress_period_id: periodData.id,
                category_key: aspect.categoryKey,
                sub_aspect_key: sub.subAspectKey,
                rating: ratingValue,
                raw_score: sub.autoConvert ? rawScore : null,
                notes: noteRaw || null,
              });
            }
          }
        }

        if (ratingsToInsert.length > 0) {
          const { error: ratingsError } = await supabase
            .from("student_progress_ratings")
            .insert(ratingsToInsert);
          if (ratingsError) throw ratingsError;
        }

        // Insert category notes
        const notesToInsert: { progress_period_id: string; category_key: string; notes: string }[] = [];
        for (const aspect of filteredAspectsData) {
          const note = aspectNotes[aspect.categoryKey]?.trim();
          if (note) {
            notesToInsert.push({
              progress_period_id: periodData.id,
              category_key: aspect.categoryKey,
              notes: note,
            });
          }
        }

        if (notesToInsert.length > 0) {
          const { error: notesError } = await supabase
            .from("student_progress_category_notes")
            .insert(notesToInsert);
          if (notesError) throw notesError;
        }
      }

      toast.success(`Evaluation created for ${evaluatedStudentIds.length} student(s)`);
      navigate("/progress");
    } catch (error: any) {
      console.error("Error saving evaluation:", error);
      toast.error(error.message || "Failed to save evaluation");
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
            <h1 className="text-xl md:text-2xl font-bold">Create Progress Evaluation</h1>
            <p className="text-sm text-muted-foreground">Create an evaluation for students in a room</p>
          </div>
        </div>

        {/* Evaluation Info Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Evaluation Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {hasLessonInfo && (
              <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  Linked Lesson
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{lessonName}</span>
                    {lessonCode && <span className="text-xs">({lessonCode})</span>}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{lessonDate ? new Date(lessonDate).toLocaleDateString() : "N/A"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{startTime} - {endTime}</span>
                  </div>
                  {teacherName && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                      <span>{teacherName}</span>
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="evaluationDate" className="text-sm">Evaluation Date *</Label>
                <Input
                  id="evaluationDate"
                  type="date"
                  value={evaluationDate}
                  onChange={(e) => setEvaluationDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staffId" className="text-sm">Staff (Optional)</Label>
                <Select value={staffId || "none"} onValueChange={(v) => setStaffId(v === "none" ? "" : v)}>
                  <SelectTrigger id="staffId">
                    <SelectValue placeholder="Select staff" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— None —</SelectItem>
                    {staffList.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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

        {/* Evaluation Mode Selection - Only show after room is selected */}
        {selectedRoomId && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base md:text-lg">Evaluation Mode *</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={cn(
                    "flex items-start gap-3 p-4 rounded-lg cursor-pointer transition-all border-2",
                    evaluationMode === "automatic"
                      ? "bg-primary/10 border-primary shadow-sm"
                      : "border-transparent bg-muted/50 hover:bg-muted hover:border-muted-foreground/20"
                  )}
                  onClick={() => setEvaluationMode("automatic")}
                >
                  <Zap className={cn("h-5 w-5 mt-0.5", evaluationMode === "automatic" ? "text-primary" : "text-muted-foreground")} />
                  <div>
                    <p className={cn("font-medium text-sm", evaluationMode === "automatic" && "text-primary")}>
                      Automatic
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      FMS criteria are detected from scheduled lessons & objectives in the selected room
                    </p>
                  </div>
                </div>
                <div
                  className={cn(
                    "flex items-start gap-3 p-4 rounded-lg cursor-pointer transition-all border-2",
                    evaluationMode === "manual"
                      ? "bg-primary/10 border-primary shadow-sm"
                      : "border-transparent bg-muted/50 hover:bg-muted hover:border-muted-foreground/20"
                  )}
                  onClick={() => setEvaluationMode("manual")}
                >
                  <Hand className={cn("h-5 w-5 mt-0.5", evaluationMode === "manual" ? "text-primary" : "text-muted-foreground")} />
                  <div>
                    <p className={cn("font-medium text-sm", evaluationMode === "manual" && "text-primary")}>
                      Manual
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Manually select which FMS criteria you want to evaluate
                    </p>
                  </div>
                </div>
              </div>

              {/* Manual Sub-Aspect Selection */}
              {evaluationMode === "manual" && (
                <div className="space-y-4 pt-4 border-t">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Select FMS Criteria</Label>
                    <Badge variant="outline">{manualSelectedSubAspects.length} selected</Badge>
                  </div>
                  {loadingFMS ? (
                    <div className="text-center py-4 text-muted-foreground">Loading FMS criteria...</div>
                  ) : (
                    <div className="space-y-4">
                      {ASPECTS_DATA.map((aspect) => {
                        const allSelected = aspect.subAspects.every((sub) =>
                          manualSelectedSubAspects.some(
                            (sa) => sa.category === aspect.categoryKey && sa.sub_aspect_key === sub.subAspectKey
                          )
                        );
                        const someSelected = aspect.subAspects.some((sub) =>
                          manualSelectedSubAspects.some(
                            (sa) => sa.category === aspect.categoryKey && sa.sub_aspect_key === sub.subAspectKey
                          )
                        );

                        return (
                          <div key={aspect.categoryKey} className="space-y-2">
                            <div
                              className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                              onClick={() => toggleCategory(aspect.categoryKey)}
                            >
                              {allSelected ? (
                                <CheckSquare className="h-4 w-4 text-primary" />
                              ) : someSelected ? (
                                <div className="h-4 w-4 border-2 border-primary rounded-sm bg-primary/20" />
                              ) : (
                                <Square className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="font-medium text-sm">{aspect.aspect}</span>
                            </div>
                            <div className="ml-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                              {aspect.subAspects.map((sub) => {
                                const isSelected = manualSelectedSubAspects.some(
                                  (sa) => sa.category === aspect.categoryKey && sa.sub_aspect_key === sub.subAspectKey
                                );
                                return (
                                  <div
                                    key={sub.subAspectKey}
                                    className={cn(
                                      "flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors text-sm",
                                      isSelected
                                        ? "bg-primary/10 text-primary"
                                        : "hover:bg-muted text-muted-foreground"
                                    )}
                                    onClick={() => toggleManualSubAspect(aspect.categoryKey, sub.subAspectKey)}
                                  >
                                    {isSelected ? (
                                      <CheckSquare className="h-4 w-4 flex-shrink-0" />
                                    ) : (
                                      <Square className="h-4 w-4 flex-shrink-0" />
                                    )}
                                    <span className="truncate">{sub.name}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Student List with Accordion Evaluation - Only show when room is selected */}
        {selectedRoomId && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base md:text-lg">
                  Students in {rooms.find(r => r.id === selectedRoomId)?.name}
                </CardTitle>
                <Badge variant="outline">
                  {getEvaluatedStudentIds().length} / {students.length} evaluated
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

              {loadingStudents || loadingFMS || (evaluationMode === "automatic" && loadingRelevantSubAspects) ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No students registered in this room
                </div>
              ) : filteredAspectsData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  {evaluationMode === "automatic" ? (
                    <>
                      <p>No evaluation criteria available for this room.</p>
                      <p className="text-xs mt-1">Please ensure lessons with objectives are scheduled for this room.</p>
                    </>
                  ) : (
                    <>
                      <p>No FMS criteria selected.</p>
                      <p className="text-xs mt-1">Please select at least one FMS criteria above to start evaluating.</p>
                    </>
                  )}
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
                                {student.preferred_name && (
                                  <p className="text-xs text-muted-foreground">
                                    {student.student_name}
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
                              {filteredAspectsData.map((aspectData) => {
                                const aspectEval = studentEval?.evaluations[aspectData.categoryKey] || {};
                                const aspectNote = studentEval?.aspectNotes[aspectData.categoryKey] || "";

                                return (
                                  <div key={aspectData.categoryKey} className="space-y-3">
                                    <h4 className="font-semibold text-sm text-primary">
                                      {aspectData.aspect}
                                    </h4>
                                    <div className="space-y-3">
                                      {aspectData.subAspects.map((sub) =>
                                        sub.autoConvert ? (
                                          <AutoConvertScoreInput
                                            key={sub.key}
                                            label={
                                              <>
                                                <p className="text-sm font-medium">{sub.name}</p>
                                                {sub.description && (
                                                  <p className="text-xs text-muted-foreground line-clamp-1">
                                                    {sub.description}
                                                  </p>
                                                )}
                                              </>
                                            }
                                            subAspectName={sub.name}
                                            scoreValue={
                                              autoConvertScores[
                                                autoScoreKey(student.id, aspectData.categoryKey, sub.key)
                                              ] ?? ""
                                            }
                                            onScoreChange={(score, rating) =>
                                              handleAutoScoreChange(
                                                student.id,
                                                aspectData.categoryKey,
                                                sub.key,
                                                score,
                                                rating
                                              )
                                            }
                                            notesValue={
                                              autoConvertNotes[
                                                autoScoreKey(student.id, aspectData.categoryKey, sub.key)
                                              ] ?? ""
                                            }
                                            onNotesChange={(notes) =>
                                              handleAutoNotesChange(
                                                student.id,
                                                aspectData.categoryKey,
                                                sub.key,
                                                notes
                                              )
                                            }
                                            rating={aspectEval[sub.key] || 0}
                                            unit={sub.scoreUnit || "unit"}
                                            thresholds={sub.starThresholds}
                                          />
                                        ) : (
                                          <div
                                            key={sub.key}
                                            className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                                          >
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
                                                handleRatingChange(
                                                  student.id,
                                                  aspectData.categoryKey,
                                                  sub.key,
                                                  rating
                                                )
                                              }
                                            />
                                          </div>
                                        )
                                      )}
                                    </div>
                                    <Textarea
                                      placeholder={`Notes for ${aspectData.aspect}...`}
                                      value={aspectNote}
                                      onChange={(e) =>
                                        handleAspectNoteChange(student.id, aspectData.categoryKey, e.target.value)
                                      }
                                      rows={2}
                                      className="text-sm"
                                    />
                                  </div>
                                );
                              })}

                              {/* Additional General Notes */}
                              <div className="space-y-2 pt-3 border-t">
                                <Label className="text-sm font-medium">Additional Notes</Label>
                                <p className="text-xs text-muted-foreground">
                                  General notes about this student's overall evaluation
                                </p>
                                <Textarea
                                  placeholder="Add any additional general notes..."
                                  value={studentEval?.additionalNotes || ""}
                                  onChange={(e) =>
                                    handleAdditionalNotesChange(student.id, e.target.value)
                                  }
                                  rows={3}
                                  className="text-sm"
                                />
                              </div>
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
        )}

        {/* Save Button */}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate("/progress")}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Evaluation"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
