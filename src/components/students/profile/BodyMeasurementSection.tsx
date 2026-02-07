import { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Pencil, Trash2, Scale, TrendingUp, TrendingDown, ChevronDown, Ruler, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { 
  calculateBMIPercentile, 
  calculateBMI, 
  getAdultBMICategory,
  getBMICategoryStyle,
  type BMIPercentileResult 
} from "@/lib/bmiPercentile";

interface BodyMeasurement {
  id: string;
  student_id: string;
  measurement_date: string;
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  created_at: string;
  updated_at: string;
}

interface BodyMeasurementSectionProps {
  studentId: string;
  dateOfBirth?: string | null;
  gender?: string | null;
}

export function BodyMeasurementSection({ studentId, dateOfBirth, gender }: BodyMeasurementSectionProps) {
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<BodyMeasurement | null>(null);
  const [formData, setFormData] = useState({
    measurement_date: format(new Date(), "yyyy-MM-dd"),
    height_cm: "",
    weight_kg: "",
    height_sitting_cm: "",
    arm_length_cm: ""
  });

  // Use refs to prevent stale closures in callbacks
  const dateOfBirthRef = useRef(dateOfBirth);
  const genderRef = useRef(gender);

  // Keep refs in sync with props
  useEffect(() => {
    dateOfBirthRef.current = dateOfBirth;
  }, [dateOfBirth]);

  useEffect(() => {
    genderRef.current = gender;
  }, [gender]);

  // Force recalculation key when dateOfBirth or gender changes
  const recalcKey = `${dateOfBirth}-${gender}`;

  const fetchMeasurements = async () => {
    const { data, error } = await supabase
      .from("student_body_measurements")
      .select("*")
      .eq("student_id", studentId)
      .order("measurement_date", { ascending: false });
    
    if (error) {
      toast.error("Failed to load measurements");
    } else {
      setMeasurements(data as BodyMeasurement[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMeasurements();
  }, [studentId]);

  const resetForm = () => {
    setFormData({
      measurement_date: format(new Date(), "yyyy-MM-dd"),
      height_cm: "",
      weight_kg: "",
      height_sitting_cm: "",
      arm_length_cm: ""
    });
    setEditingMeasurement(null);
  };

  const openAddDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (measurement: BodyMeasurement) => {
    setEditingMeasurement(measurement);
    setFormData({
      measurement_date: measurement.measurement_date,
      height_cm: measurement.height_cm?.toString() || "",
      weight_kg: measurement.weight_kg?.toString() || "",
      height_sitting_cm: measurement.height_sitting_cm?.toString() || "",
      arm_length_cm: measurement.arm_length_cm?.toString() || ""
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      student_id: studentId,
      measurement_date: formData.measurement_date,
      height_cm: formData.height_cm ? parseFloat(formData.height_cm) : null,
      weight_kg: formData.weight_kg ? parseFloat(formData.weight_kg) : null,
      height_sitting_cm: formData.height_sitting_cm ? parseFloat(formData.height_sitting_cm) : null,
      arm_length_cm: formData.arm_length_cm ? parseFloat(formData.arm_length_cm) : null
    };

    if (editingMeasurement) {
      const { error } = await supabase
        .from("student_body_measurements")
        .update(payload)
        .eq("id", editingMeasurement.id);
      
      if (error) {
        toast.error("Failed to update measurement");
      } else {
        toast.success("Measurement updated");
        setDialogOpen(false);
        fetchMeasurements();
      }
    } else {
      const { error } = await supabase
        .from("student_body_measurements")
        .insert(payload);
      
      if (error) {
        toast.error("Failed to add measurement");
      } else {
        toast.success("Measurement added");
        setDialogOpen(false);
        fetchMeasurements();
      }
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("student_body_measurements")
      .delete()
      .eq("id", id);
    
    if (error) {
      toast.error("Failed to delete measurement");
    } else {
      toast.success("Measurement deleted");
      fetchMeasurements();
    }
  };

  // Calculate BMI preview for form - uses refs for current values
  const getPreviewBMI = useCallback(() => {
    const height = formData.height_cm ? parseFloat(formData.height_cm) : null;
    const weight = formData.weight_kg ? parseFloat(formData.weight_kg) : null;
    const currentDOB = dateOfBirthRef.current;
    const currentGender = genderRef.current;
    
    if (currentDOB && currentGender) {
      const result = calculateBMIPercentile(height, weight, currentDOB, formData.measurement_date, currentGender);
      if (result) return result;
      // Fallback to basic BMI if percentile calculation fails (age out of 2-19 range)
    }
    
    const bmi = calculateBMI(height, weight);
    return bmi ? { bmi, percentile: null, category: null } : null;
  }, [formData.height_cm, formData.weight_kg, formData.measurement_date, recalcKey]);

  // Use refs for current values to prevent stale closures
  const getLatestBMIData = useCallback((): BMIPercentileResult | { bmi: number; percentile: null; category: null } | null => {
    const sorted = [...measurements].sort((a, b) => 
      new Date(a.measurement_date).getTime() - new Date(b.measurement_date).getTime()
    );
    const latest = sorted[sorted.length - 1];
    if (!latest) return null;
    
    const currentDOB = dateOfBirthRef.current;
    const currentGender = genderRef.current;
    
    if (currentDOB && currentGender) {
      const result = calculateBMIPercentile(latest.height_cm, latest.weight_kg, currentDOB, latest.measurement_date, currentGender);
      if (result) return result;
      // Fallback to basic BMI if percentile calculation fails (age out of 2-19 range)
    }
    const bmi = calculateBMI(latest.height_cm, latest.weight_kg);
    return bmi ? { bmi, percentile: null, category: null } : null;
  }, [measurements, recalcKey]);

  // Get BMI data for a measurement - uses refs for current values
  const getMeasurementBMI = useCallback((m: BodyMeasurement): BMIPercentileResult | { bmi: number; percentile: null; category: null } | null => {
    const currentDOB = dateOfBirthRef.current;
    const currentGender = genderRef.current;
    
    if (currentDOB && currentGender) {
      const result = calculateBMIPercentile(m.height_cm, m.weight_kg, currentDOB, m.measurement_date, currentGender);
      if (result) return result;
      // Fallback to basic BMI if percentile calculation fails (age out of 2-19 range)
    }
    const bmi = calculateBMI(m.height_cm, m.weight_kg);
    return bmi ? { bmi, percentile: null, category: null } : null;
  }, [recalcKey]);

  const previewBMI = getPreviewBMI();

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="text-center text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  // Calculate progress percentages
  const calculateProgress = (key: 'height_cm' | 'weight_kg') => {
    const sorted = [...measurements].sort((a, b) => 
      new Date(a.measurement_date).getTime() - new Date(b.measurement_date).getTime()
    );
    const first = sorted[0]?.[key];
    const latest = sorted[sorted.length - 1]?.[key];
    if (!first || !latest || first === 0) return null;
    return ((latest - first) / first) * 100;
  };

  const heightProgress = calculateProgress('height_cm');
  const weightProgress = calculateProgress('weight_kg');
  const latestBMIData = getLatestBMIData();

  const ProgressBadge = ({ value }: { value: number | null }) => {
    if (value === null) return null;
    const isPositive = value >= 0;
    return (
      <div className="flex items-center justify-center gap-2 mt-2">
        <Badge 
          className={`text-xs ${isPositive ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'} text-white`}
        >
          {isPositive ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
          {isPositive ? "+" : ""}{value.toFixed(1)}%
        </Badge>
      </div>
    );
  };

  const BMICategoryBadge = ({ data }: { data: BMIPercentileResult | { bmi: number; percentile: null; category: null } | null }) => {
    if (!data) return null;
    if (data.category) {
      const style = getBMICategoryStyle(data.category);
      return (
        <div className="flex items-center justify-center gap-2 mt-2">
          <Badge variant={style.variant} className={`text-xs ${style.className || ''}`}>
            {data.category}
          </Badge>
        </div>
      );
    }
    // Fallback for adult BMI when age is out of range
    const adultCategory = getAdultBMICategory(data.bmi);
    return (
      <div className="flex items-center justify-center gap-2 mt-2">
        <Badge variant={adultCategory.variant} className="text-xs">
          {adultCategory.label}
        </Badge>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Growth Charts - shows when 2+ measurements exist */}
      {measurements.length >= 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Growth Development Chart</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Height Chart */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-center text-muted-foreground">Height (cm)</h4>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...measurements].reverse().map(m => ({
                        month: format(new Date(m.measurement_date), "MMM"),
                        value: m.height_cm,
                      }))}
                      margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="month" className="text-xs fill-muted-foreground" />
                      <YAxis className="text-xs fill-muted-foreground" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`${value} cm`, 'Height']}
                      />
                      <Bar dataKey="value" fill="#0038ff" name="Height" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ProgressBadge value={heightProgress} />
              </div>

              {/* Weight Chart */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-center text-muted-foreground">Weight (kg)</h4>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...measurements].reverse().map(m => ({
                        month: format(new Date(m.measurement_date), "MMM"),
                        value: m.weight_kg,
                      }))}
                      margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="month" className="text-xs fill-muted-foreground" />
                      <YAxis className="text-xs fill-muted-foreground" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`${value} kg`, 'Weight']}
                      />
                      <Bar dataKey="value" fill="#0038ff" name="Weight" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ProgressBadge value={weightProgress} />
              </div>

              {/* BMI Chart */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-center text-muted-foreground">BMI</h4>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...measurements].reverse().map(m => ({
                        month: format(new Date(m.measurement_date), "MMM"),
                        value: calculateBMI(m.height_cm, m.weight_kg)?.toFixed(1),
                      }))}
                      margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="month" className="text-xs fill-muted-foreground" />
                      <YAxis className="text-xs fill-muted-foreground" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [value, 'BMI']}
                      />
                      <Bar dataKey="value" fill="#0038ff" name="BMI" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <BMICategoryBadge data={latestBMIData} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Measurement Records Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <CardTitle className="text-lg md:text-xl">Measurement Records</CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openAddDialog} size="sm" className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                Add Measurement
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>
                  {editingMeasurement ? "Edit Measurement" : "Add Measurement"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="measurement_date">Measurement Date</Label>
                  <Input
                    id="measurement_date"
                    type="date"
                    value={formData.measurement_date}
                    onChange={e => setFormData({ ...formData, measurement_date: e.target.value })}
                    required
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="height_cm">Height (cm)</Label>
                    <Input
                      id="height_cm"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 120"
                      value={formData.height_cm}
                      onChange={e => setFormData({ ...formData, height_cm: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="weight_kg">Weight (kg)</Label>
                    <Input
                      id="weight_kg"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 25"
                      value={formData.weight_kg}
                      onChange={e => setFormData({ ...formData, weight_kg: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="height_sitting_cm">Height Sitting (cm)</Label>
                    <Input
                      id="height_sitting_cm"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 65"
                      value={formData.height_sitting_cm}
                      onChange={e => setFormData({ ...formData, height_sitting_cm: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="arm_length_cm">Arm Length (cm)</Label>
                    <Input
                      id="arm_length_cm"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 45"
                      value={formData.arm_length_cm}
                      onChange={e => setFormData({ ...formData, arm_length_cm: e.target.value })}
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-muted p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">BMI</span>
                    <span className="font-semibold">{previewBMI ? previewBMI.bmi.toFixed(1) : "-"}</span>
                  </div>
                  {previewBMI && previewBMI.percentile !== null && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">BMI Percentile</span>
                      <span className="font-semibold">{previewBMI.percentile.toFixed(1)}%</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">BMI Category</span>
                    {previewBMI && previewBMI.category ? (
                      <Badge variant={getBMICategoryStyle(previewBMI.category).variant} className={getBMICategoryStyle(previewBMI.category).className}>
                        {previewBMI.category}
                      </Badge>
                    ) : previewBMI ? (
                      <Badge variant={getAdultBMICategory(previewBMI.bmi).variant}>
                        {getAdultBMICategory(previewBMI.bmi).label}
                      </Badge>
                    ) : (
                      <Badge variant="outline">-</Badge>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingMeasurement ? "Update" : "Add"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {measurements.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Scale className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No measurements recorded yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {measurements.map((m) => {
                const bmiData = getMeasurementBMI(m);
                const hasBMIPercentile = bmiData && 'percentile' in bmiData && bmiData.percentile !== null;
                
                return (
                  <Collapsible key={m.id} className="border rounded-lg bg-card">
                    <div className="flex items-center justify-between p-3">
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" className="flex-1 justify-start gap-2 p-0 h-auto hover:bg-transparent">
                          <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 [&[data-state=open]>svg]:rotate-180" />
                          <span className="font-medium text-sm">
                            {format(new Date(m.measurement_date), "dd MMMM yyyy")}
                          </span>
                        </Button>
                      </CollapsibleTrigger>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(m)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(m.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <CollapsibleContent>
                      <div className="px-3 pb-3 pt-1 space-y-4">
                        {/* Section 1: Measurements */}
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <Ruler className="h-4 w-4 text-primary" />
                            <h4 className="text-sm font-semibold text-primary">Measurements</h4>
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 md:gap-x-8 gap-y-3">
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">Height (cm)</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">{m.height_cm ?? "-"}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">Weight (kg)</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">{m.weight_kg ?? "-"}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">Height Sitting (cm)</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">{m.height_sitting_cm ?? "-"}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">Arm Length (cm)</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">{m.arm_length_cm ?? "-"}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <Separator />

                        {/* Section 2: BMI */}
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <Activity className="h-4 w-4 text-primary" />
                            <h4 className="text-sm font-semibold text-primary">BMI (Body Mass Index)</h4>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 md:gap-x-8 gap-y-3">
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">BMI</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">{bmiData ? bmiData.bmi.toFixed(1) : "-"}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">BMI Percentile</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                <span className="text-xs md:text-sm">
                                  {hasBMIPercentile ? `${(bmiData as BMIPercentileResult).percentile.toFixed(1)}%` : "-"}
                                </span>
                              </div>
                            </div>
                            <div className="space-y-1 col-span-2 md:col-span-1">
                              <p className="text-xs md:text-sm font-medium text-muted-foreground">BMI Category</p>
                              <div className="h-9 md:h-10 px-2 md:px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                {hasBMIPercentile ? (
                                  <Badge 
                                    variant={getBMICategoryStyle((bmiData as BMIPercentileResult).category).variant} 
                                    className={`text-xs ${getBMICategoryStyle((bmiData as BMIPercentileResult).category).className || ''}`}
                                  >
                                    {(bmiData as BMIPercentileResult).category}
                                  </Badge>
                                ) : bmiData ? (
                                  <Badge variant={getAdultBMICategory(bmiData.bmi).variant} className="text-xs">
                                    {getAdultBMICategory(bmiData.bmi).label}
                                  </Badge>
                                ) : (
                                  <span className="text-xs md:text-sm">-</span>
                                )}
                              </div>
                            </div>
                          </div>
                          {!dateOfBirth || !gender ? (
                            <p className="text-xs text-muted-foreground mt-2">
                              Note: Add date of birth and gender in the profile to see WHO BMI percentile.
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
