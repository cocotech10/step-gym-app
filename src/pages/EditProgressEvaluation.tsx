import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { ArrowLeft, Save, Search, X, Star, ChevronDown, Clock, Calendar, User, BookOpen } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { useFMSData } from "@/hooks/useFMSData";
import { AutoConvertScoreInput } from "@/components/progress/AutoConvertScoreInput";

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
          className="p-0.5 transition-colors"
          onMouseEnter={() => setHoveredRating(star)}
          onMouseLeave={() => setHoveredRating(0)}
          onClick={() => onRatingChange(rating === star ? 0 : star)}
        >
          <Star
            className={cn(
              "h-5 w-5 transition-colors",
              (hoveredRating || rating) >= star
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground/30"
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
  const [evaluationDate, setEvaluationDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [staffId, setStaffId] = useState<string>("");
  const [staffList, setStaffList] = useState<{ id: string; name: string }[]>([]);
  
  // Dynamic FMS data
  const { aspectsData: ASPECTS_DATA, loading: loadingFMS } = useFMSData();
  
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
  // Raw score inputs for auto-convert sub-aspects: `${studentId}:${categoryKey}:${subKey}`
  const [autoConvertScores, setAutoConvertScores] = useState<Record<string, string>>({});
  // Per sub-aspect notes for auto-convert: same key format
  const [autoConvertNotes, setAutoConvertNotes] = useState<Record<string, string>>({});
  
  // Expanded student (accordion state)
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  // Initialize empty evaluation for a student
  const createEmptyEvaluation = (progressPeriodId: string | null): StudentEvaluationState[string] => {
    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};
    ASPECTS_DATA.forEach((aspect) => {
      evaluations[aspect.categoryKey] = {};
      aspect.subAspects.forEach((sub) => {
        evaluations[aspect.categoryKey][sub.key] = 0;
      });
      aspectNotes[aspect.categoryKey] = "";
    });
    return { evaluations, aspectNotes, additionalNotes: "", progressPeriodId };
  };

  // Calculate student progress (rated count / total)
  const getStudentProgress = (studentId: string) => {
    const studentEval = studentEvaluations[studentId];
    if (!studentEval) return { rated: 0, total: 0 };
    
    let ratedCount = 0;
    let totalCount = 0;
    
    ASPECTS_DATA.forEach((aspect) => {
      const ratings = studentEval.evaluations[aspect.categoryKey];
      aspect.subAspects.forEach((sub) => {
        totalCount++;
        if (ratings && ratings[sub.key] > 0) ratedCount++;
      });
    });
    
    return { rated: ratedCount, total: totalCount };
  };

  useEffect(() => {
    if (loadingFMS || !id) return;

    const fetchEvaluation = async () => {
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
      setEvaluationDate(evalData.evaluation_date || format(new Date(evalData.created_at), "yyyy-MM-dd"));
      setStaffId((evalData as any).staff_id || "");

      // Fetch active staff for dropdown
      const { data: staffData } = await supabase
        .from("staff")
        .select("id, name")
        .eq("status", "active")
        .eq("role", "teacher")
        .order("name");
      setStaffList(staffData || []);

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

        // Fetch ratings for each student from generic tables
        const newEvaluations: StudentEvaluationState = {};
        const loadedScores: Record<string, string> = {};
        const loadedNotes: Record<string, string> = {};
        
        for (const evalStudent of evalStudents) {
          newEvaluations[evalStudent.student_id] = createEmptyEvaluation(evalStudent.progress_period_id);
          
          if (evalStudent.progress_period_id) {
            const ratings = await fetchRatingsForPeriod(evalStudent.progress_period_id);
            newEvaluations[evalStudent.student_id] = {
              ...ratings,
              progressPeriodId: evalStudent.progress_period_id,
            };

            // Prefill auto-convert score + notes from stored rating rows
            const { data: ratingRows } = await supabase
              .from("student_progress_ratings")
              .select("category_key, sub_aspect_key, raw_score, notes")
              .eq("progress_period_id", evalStudent.progress_period_id);

            for (const row of ratingRows || []) {
              const key = `${evalStudent.student_id}:${row.category_key}:${row.sub_aspect_key}`;
              if (row.raw_score !== null && row.raw_score !== undefined) {
                loadedScores[key] = String(row.raw_score);
              }
              if (row.notes?.trim()) {
                loadedNotes[key] = row.notes;
              }
            }
          }
        }
        
        setStudentEvaluations(newEvaluations);
        setAutoConvertScores(loadedScores);
        setAutoConvertNotes(loadedNotes);
      }

      setLoading(false);
    };

    fetchEvaluation();
  }, [id, navigate, loadingFMS, ASPECTS_DATA]);

  const fetchRatingsForPeriod = async (progressPeriodId: string): Promise<{ evaluations: AspectEvaluation; aspectNotes: AspectNotes; additionalNotes: string }> => {
    // Fetch from generic tables + period for additional notes
    const [ratingsRes, notesRes, periodRes] = await Promise.all([
      supabase
        .from("student_progress_ratings")
        .select("category_key, sub_aspect_key, rating")
        .eq("progress_period_id", progressPeriodId),
      supabase
        .from("student_progress_category_notes")
        .select("category_key, notes")
        .eq("progress_period_id", progressPeriodId),
      supabase
        .from("student_progress_periods")
        .select("additional_notes")
        .eq("id", progressPeriodId)
        .maybeSingle(),
    ]);

    const evaluations: AspectEvaluation = {};
    const aspectNotes: AspectNotes = {};

    // Initialize with zeros
    ASPECTS_DATA.forEach((aspect) => {
      evaluations[aspect.categoryKey] = {};
      aspect.subAspects.forEach((sub) => {
        evaluations[aspect.categoryKey][sub.key] = 0;
      });
      aspectNotes[aspect.categoryKey] = "";
    });

    // Populate from DB
    if (ratingsRes.data) {
      for (const row of ratingsRes.data) {
        if (!evaluations[row.category_key]) {
          evaluations[row.category_key] = {};
        }
        evaluations[row.category_key][row.sub_aspect_key] = row.rating;
      }
    }

    if (notesRes.data) {
      for (const row of notesRes.data) {
        aspectNotes[row.category_key] = row.notes || "";
      }
    }

    return { evaluations, aspectNotes, additionalNotes: periodRes.data?.additional_notes || "" };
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
          const aspectRatings = studentEval.evaluations[aspect.categoryKey];
          return aspectRatings && aspect.subAspects.some((sub) => aspectRatings[sub.key] > 0);
        });
        if (hasRating) count++;
      }
    }
    return count;
  };

  const handleSave = async () => {
    if (!id) return;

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
          evaluation_date: evaluationDate,
          staff_id: staffId || null,
        } as any)
        .eq("id", id);

      if (updateError) throw updateError;

      // 2. Update each student's ratings using generic tables
      for (const studentId of Object.keys(studentEvaluations)) {
        const studentEval = studentEvaluations[studentId];
        if (!studentEval || !studentEval.progressPeriodId) continue;

        const { evaluations: ratings, aspectNotes } = studentEval;
        const periodId = studentEval.progressPeriodId;

        // Combine aspect notes into description
        const aspectNotesText = ASPECTS_DATA
          .filter((aspect) => aspectNotes[aspect.categoryKey]?.trim())
          .map((aspect) => `[${aspect.aspect}]\n${aspectNotes[aspect.categoryKey]}`)
          .join("\n\n");
        
        const fullDescription = [description.trim(), aspectNotesText].filter(Boolean).join("\n\n---\n\n");

        // Update progress period
        await supabase
          .from("student_progress_periods")
          .update({ description: fullDescription || null, period_start_date: evaluationDate, period_end_date: evaluationDate, additional_notes: studentEval.additionalNotes?.trim() || null })
          .eq("id", periodId);

        // Delete existing ratings and re-insert
        await supabase
          .from("student_progress_ratings")
          .delete()
          .eq("progress_period_id", periodId);

        const ratingsToInsert: {
          progress_period_id: string;
          category_key: string;
          sub_aspect_key: string;
          rating: number;
          raw_score: number | null;
          notes: string | null;
        }[] = [];
        
        for (const aspect of ASPECTS_DATA) {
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
                progress_period_id: periodId,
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

        // Delete existing notes and re-insert
        await supabase
          .from("student_progress_category_notes")
          .delete()
          .eq("progress_period_id", periodId);

        const notesToInsert: { progress_period_id: string; category_key: string; notes: string }[] = [];
        for (const aspect of ASPECTS_DATA) {
          const note = aspectNotes[aspect.categoryKey]?.trim();
          if (note) {
            notesToInsert.push({
              progress_period_id: periodId,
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

      toast.success("Evaluation updated successfully");
    } catch (error: any) {
      console.error("Error saving evaluation:", error);
      toast.error(error.message || "Failed to save evaluation");
    } finally {
      setSaving(false);
    }
  };

  if (loading || loadingFMS) {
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
