import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { User, Star } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  date_of_birth: string | null;
}

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  additional_notes?: string | null;
  evaluation_name?: string | null;
  evaluator_name?: string | null;
}

interface BodyMeasurement {
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  measurement_date: string;
}

interface ProgressSkillData {
  balance_static_rating?: number;
  balance_dynamic_rating?: number;
  rolling_rating?: number;
  hanging_rating?: number;
  posture_rating?: number;
  running_rating?: number;
  jumping_rating?: number;
  hopping_rating?: number;
  skipping_rating?: number;
  throwing_rating?: number;
  catching_rating?: number;
  kicking_rating?: number;
  visual_motor_coordination_rating?: number;
  self_awareness_rating?: number;
  self_management_regulation_rating?: number;
  social_awareness_rating?: number;
  relationship_skills_rating?: number;
  notes?: string | null;
}

interface PeriodSkillData {
  periodId: string;
  periodStartDate: string;
  periodEndDate: string;
  periodCreatedAt: string;
  evaluationName: string | null;
  evaluatorName?: string | null;
  bodyManagement: ProgressSkillData | null;
  locomotorSkills: ProgressSkillData | null;
  objectControl: ProgressSkillData | null;
  socialEmotional: ProgressSkillData | null;
  categoryData?: Record<string, ProgressSkillData | null>;
}

export interface ReportCategoryDef {
  key: string;
  label: string;
  items: { label: string; field: string }[];
}

interface ReportPreviewProps {
  student: Student;
  periods: ProgressPeriod[];
  allPeriodSkillData: PeriodSkillData[];
  measurement: BodyMeasurement | null;
  allMeasurements: BodyMeasurement[];
  attendanceRate: number;
  developmentFeedback: string;
  futurePlanning: string;
  /** Optional FMS-driven category definitions; falls back to legacy hardcoded categories if omitted */
  categories?: ReportCategoryDef[];
}

function RatingStars({ rating }: { rating: number }) {
  if (rating === 0) return <span className="text-muted-foreground text-xs">Not rated</span>;
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`h-4 w-4 ${
            star <= rating
              ? "fill-yellow-400 text-yellow-400"
              : "text-muted-foreground/30"
          }`}
        />
      ))}
    </div>
  );
}

// Map legacy typed category names to FMS category keys
const LEGACY_CATEGORY_KEY_MAP: Record<string, "bodyManagement" | "locomotorSkills" | "objectControl" | "socialEmotional"> = {
  body_management: "bodyManagement",
  locomotor_skills: "locomotorSkills",
  object_control: "objectControl",
  social_emotional: "socialEmotional",
};

function getCategoryData(period: PeriodSkillData | undefined, categoryKey: string): ProgressSkillData | null {
  if (!period) return null;
  if (period.categoryData && period.categoryData[categoryKey] !== undefined) {
    return period.categoryData[categoryKey];
  }
  const legacy = LEGACY_CATEGORY_KEY_MAP[categoryKey];
  if (legacy) return period[legacy];
  return null;
}

// Helper to get rating from first and last period for comparison (by FMS category key)
function getComparisonRatings(
  allPeriodSkillData: PeriodSkillData[],
  categoryKey: string,
  field: string
): { startRating: number; endRating: number } {
  const firstPeriod = allPeriodSkillData[0];
  const lastPeriod = allPeriodSkillData[allPeriodSkillData.length - 1];

  const getFieldValue = (data: ProgressSkillData | null, fieldName: string): number => {
    if (!data) return 0;
    return (data as Record<string, number | string | null | undefined>)[fieldName] as number || 0;
  };

  return {
    startRating: getFieldValue(getCategoryData(firstPeriod, categoryKey), field),
    endRating: getFieldValue(getCategoryData(lastPeriod, categoryKey), field),
  };
}

function ComparisonAspectTable({
  title,
  items,
  allPeriodSkillData,
  categoryKey,
}: {
  title: string;
  items: { label: string; field: string }[];
  allPeriodSkillData: PeriodSkillData[];
  categoryKey: string;
}) {
  // Filter items that have at least one rating in any period
  const hasAnyRating = items.some(item => {
    const { startRating, endRating } = getComparisonRatings(allPeriodSkillData, categoryKey, item.field);
    return startRating > 0 || endRating > 0;
  });

  if (!hasAnyRating) return null;

  return (
    <div className="space-y-3">
      <h4 className="font-semibold text-sm">{title}</h4>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sub-Aspect</TableHead>
            <TableHead className="w-[140px] text-center">Start Period</TableHead>
            <TableHead className="w-[140px] text-center">End Period</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const { startRating, endRating } = getComparisonRatings(allPeriodSkillData, categoryKey, item.field);
            // Only show if at least one rating exists
            if (startRating === 0 && endRating === 0) return null;
            
            return (
              <TableRow key={item.field}>
                <TableCell className="text-sm">{item.label}</TableCell>
                <TableCell className="text-center">
                  <div className="flex justify-center">
                    <RatingStars rating={startRating} />
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex justify-center">
                    <RatingStars rating={endRating} />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function ReportPreview({
  student,
  periods,
  allPeriodSkillData,
  measurement,
  allMeasurements,
  attendanceRate,
  developmentFeedback,
  futurePlanning,
  categories,
}: ReportPreviewProps) {
  const firstPeriod = periods[0];
  const lastPeriod = periods[periods.length - 1];
  const periodDates = `${format(new Date(firstPeriod.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(lastPeriod.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;

  // Calculate growth development data
  const calculateBMI = (height: number | null, weight: number | null): number | null => {
    if (!height || !weight || height === 0) return null;
    const heightM = height / 100;
    return weight / (heightM * heightM);
  };

  const getBMICategory = (bmi: number | null): string => {
    if (bmi === null) return "N/A";
    if (bmi < 18.5) return "Underweight";
    if (bmi < 25) return "Normal weight";
    if (bmi < 30) return "Overweight";
    return "Obese";
  };

  const getGrowthData = () => {
    if (allMeasurements.length < 2) return null;
    
    const sorted = [...allMeasurements].sort((a, b) => 
      new Date(a.measurement_date).getTime() - new Date(b.measurement_date).getTime()
    );
    
    const first = sorted[0];
    const latest = sorted[sorted.length - 1];
    
    const calculateProgress = (firstVal: number | null, latestVal: number | null): { value: string; isPositive: boolean } | null => {
      if (!firstVal || !latestVal || firstVal === 0) return null;
      const percent = ((latestVal - firstVal) / firstVal) * 100;
      return {
        value: `${percent >= 0 ? "+" : ""}${percent.toFixed(1)}%`,
        isPositive: percent >= 0
      };
    };
    
    const firstBMI = calculateBMI(first.height_cm, first.weight_kg);
    const latestBMI = calculateBMI(latest.height_cm, latest.weight_kg);
    const latestBMICategory = getBMICategory(latestBMI);
    
    return [
      { 
        metric: "Height", 
        first: first.height_cm ? `${first.height_cm} cm` : "N/A",
        latest: latest.height_cm ? `${latest.height_cm} cm` : "N/A",
        progress: calculateProgress(first.height_cm, latest.height_cm),
        isBMI: false
      },
      { 
        metric: "Weight", 
        first: first.weight_kg ? `${first.weight_kg} kg` : "N/A",
        latest: latest.weight_kg ? `${latest.weight_kg} kg` : "N/A",
        progress: calculateProgress(first.weight_kg, latest.weight_kg),
        isBMI: false
      },
      { 
        metric: "BMI", 
        first: firstBMI ? firstBMI.toFixed(1) : "N/A",
        latest: latestBMI ? latestBMI.toFixed(1) : "N/A",
        progress: null,
        isBMI: true,
        bmiCategory: latestBMICategory
      },
    ];
  };

  const growthData = getGrowthData();

  const bodyManagementItems = [
    { label: "Balance Static", field: "balance_static_rating" },
    { label: "Balance Dynamic", field: "balance_dynamic_rating" },
    { label: "Rolling", field: "rolling_rating" },
    { label: "Hanging", field: "hanging_rating" },
    { label: "Posture", field: "posture_rating" },
  ];

  const locomotorItems = [
    { label: "Running", field: "running_rating" },
    { label: "Jumping", field: "jumping_rating" },
    { label: "Hopping", field: "hopping_rating" },
    { label: "Skipping", field: "skipping_rating" },
  ];

  const objectControlItems = [
    { label: "Throwing", field: "throwing_rating" },
    { label: "Catching", field: "catching_rating" },
    { label: "Kicking", field: "kicking_rating" },
    { label: "Visual Motor Coordination", field: "visual_motor_coordination_rating" },
  ];

  const socialEmotionalItems = [
    { label: "Self-Awareness", field: "self_awareness_rating" },
    { label: "Self-Management/Regulation", field: "self_management_regulation_rating" },
    { label: "Social Awareness", field: "social_awareness_rating" },
    { label: "Relationship Skills", field: "relationship_skills_rating" },
  ];

  return (
    <Tabs defaultValue="page1" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="page1">Student Info</TabsTrigger>
        <TabsTrigger value="page2">Progress</TabsTrigger>
        <TabsTrigger value="page3">Feedback</TabsTrigger>
        <TabsTrigger value="page4">Planning</TabsTrigger>
      </TabsList>

      {/* Page 1: Student Info */}
      <TabsContent value="page1">
        <Card className="border-2">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">Student Progress Report</CardTitle>
            <p className="text-sm text-muted-foreground">{periodDates}</p>
            <p className="text-xs text-muted-foreground">Based on {periods.length} evaluations</p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col items-center gap-4">
              <Avatar className="h-24 w-24">
                <AvatarImage src={student.photo_url || ""} alt={student.student_name} />
                <AvatarFallback className="text-2xl">
                  <User className="h-12 w-12" />
                </AvatarFallback>
              </Avatar>
              <div className="text-center">
                <h2 className="text-xl font-bold">{student.student_name}</h2>
                {student.preferred_name && (
                  <p className="text-muted-foreground italic">"{student.preferred_name}"</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <span className="font-medium">Date of Birth:</span>
                <p className="text-muted-foreground">
                  {student.date_of_birth
                    ? format(new Date(student.date_of_birth), "d MMMM yyyy", { locale: idLocale })
                    : "Not recorded"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="font-medium">Attendance Rate:</span>
                <p>
                  <Badge variant={attendanceRate >= 80 ? "default" : "destructive"}>
                    {attendanceRate}%
                  </Badge>
                </p>
              </div>
              {measurement && (
                <>
                  <div className="space-y-1">
                    <span className="font-medium">Height:</span>
                    <p className="text-muted-foreground">
                      {measurement.height_cm ? `${measurement.height_cm} cm` : "Not recorded"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-medium">Weight:</span>
                    <p className="text-muted-foreground">
                      {measurement.weight_kg ? `${measurement.weight_kg} kg` : "Not recorded"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-medium">Sitting Height:</span>
                    <p className="text-muted-foreground">
                      {measurement.height_sitting_cm ? `${measurement.height_sitting_cm} cm` : "Not recorded"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-medium">Arm Length:</span>
                    <p className="text-muted-foreground">
                      {measurement.arm_length_cm ? `${measurement.arm_length_cm} cm` : "Not recorded"}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Growth Development Table */}
            {growthData && (
              <div className="space-y-3">
                <h4 className="font-semibold text-sm">Growth Development</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead>First</TableHead>
                      <TableHead>Latest</TableHead>
                      <TableHead>Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {growthData.map((row) => (
                      <TableRow key={row.metric}>
                        <TableCell className="font-medium">{row.metric}</TableCell>
                        <TableCell>{row.first}</TableCell>
                        <TableCell>{row.latest}</TableCell>
                        <TableCell>
                          {row.isBMI ? (
                            <Badge variant={row.bmiCategory === "Normal weight" ? "default" : row.bmiCategory === "Underweight" ? "secondary" : "destructive"}>
                              {row.bmiCategory}
                            </Badge>
                          ) : row.progress ? (
                            <Badge className={row.progress.isPositive ? "bg-green-500" : "bg-red-500"}>
                              {row.progress.value}
                            </Badge>
                          ) : (
                            "N/A"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="text-center text-xs text-muted-foreground pt-4 border-t">
              Page 1 of 4
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Page 2: Progress Evaluation with Start/End Period Comparison */}
      <TabsContent value="page2">
        <Card className="border-2">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">Progress Evaluation</CardTitle>
            {allPeriodSkillData.length >= 2 && (
              <div className="flex justify-center gap-8 mt-2 text-sm">
                <div className="text-center">
                  <span className="text-muted-foreground">Start Period: </span>
                  <span className="font-medium">
                    {format(new Date(allPeriodSkillData[0]?.periodStartDate), "d MMM yyyy", { locale: idLocale })}
                  </span>
                </div>
                <div className="text-center">
                  <span className="text-muted-foreground">End Period: </span>
                  <span className="font-medium">
                    {format(new Date(allPeriodSkillData[allPeriodSkillData.length - 1]?.periodStartDate), "d MMM yyyy", { locale: idLocale })}
                  </span>
                </div>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            {(() => {
              // Prefer dynamic FMS-driven categories; otherwise fall back to legacy hardcoded ones
              const dynamicCategories: ReportCategoryDef[] =
                categories && categories.length > 0
                  ? categories
                  : [
                      { key: "body_management", label: "Body Management", items: bodyManagementItems },
                      { key: "locomotor_skills", label: "Locomotor Skills", items: locomotorItems },
                      { key: "object_control", label: "Object Control", items: objectControlItems },
                      { key: "social_emotional", label: "Social & Emotional", items: socialEmotionalItems },
                    ];

              return dynamicCategories.map((cat, idx) => (
                <ComparisonAspectTable
                  key={cat.key}
                  title={`${String.fromCharCode(65 + idx)}. ${cat.label}`}
                  items={cat.items}
                  allPeriodSkillData={allPeriodSkillData}
                  categoryKey={cat.key}
                />
              ));
            })()}

            {allPeriodSkillData.length === 0 && (
              <div className="text-center text-muted-foreground py-8">
                No progress evaluation data recorded yet.
              </div>
            )}

            {/* Per-Evaluation Additional Notes */}
            {periods.some((p) => p.additional_notes?.trim()) && (
              <div className="space-y-2 pt-4 border-t">
                <h3 className="font-semibold text-base">Additional Notes per Evaluation</h3>
                <div className="space-y-2">
                  {periods
                    .filter((p) => p.additional_notes?.trim())
                    .map((p) => (
                      <div key={p.id} className="p-3 bg-muted/30 rounded-lg">
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          {p.evaluation_name || format(new Date(p.period_start_date), "d MMM yyyy", { locale: idLocale })}
                          {p.evaluator_name && <span className="ml-2 italic">· {p.evaluator_name}</span>}
                        </p>
                        <p className="text-sm whitespace-pre-wrap">{p.additional_notes}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="text-center text-xs text-muted-foreground pt-4 border-t">
              Page 2 of 4
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Page 3: Development Feedback */}
      <TabsContent value="page3">
        <Card className="border-2">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">Development Area Feedback</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="min-h-[200px] p-4 bg-muted/30 rounded-lg">
              {developmentFeedback ? (
                <p className="text-sm whitespace-pre-wrap">{developmentFeedback}</p>
              ) : (
                <p className="text-muted-foreground text-sm italic">
                  No development feedback written yet.
                </p>
              )}
            </div>

            <div className="text-center text-xs text-muted-foreground pt-4 border-t">
              Page 3 of 4
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Page 4: Future Planning */}
      <TabsContent value="page4">
        <Card className="border-2">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">Future Planning</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="min-h-[200px] p-4 bg-muted/30 rounded-lg">
              {futurePlanning ? (
                <p className="text-sm whitespace-pre-wrap">{futurePlanning}</p>
              ) : (
                <p className="text-muted-foreground text-sm italic">
                  No future planning written yet.
                </p>
              )}
            </div>

            <div className="text-center text-xs text-muted-foreground pt-4 border-t">
              Page 4 of 4
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
