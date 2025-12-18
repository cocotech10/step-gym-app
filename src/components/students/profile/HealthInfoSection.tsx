import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ChevronDown, ChevronUp, Edit, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { StudentHealthInfo, StudentAllergy } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

const healthSchema = z.object({
  blood_type: z.string().optional(),
});

const allergySchema = z.object({
  allergy_name: z.string().min(1, "Required"),
  category: z.string().optional(),
  severity_level: z.enum(["mild", "moderate", "severe"]).optional(),
  symptoms: z.string().optional(),
  parent_notes: z.string().optional(),
  emergency_action_plan: z.string().optional(),
});

interface HealthInfoSectionProps {
  studentId: string;
}

export function HealthInfoSection({ studentId }: HealthInfoSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [healthInfo, setHealthInfo] = useState<StudentHealthInfo | null>(null);
  const [allergies, setAllergies] = useState<StudentAllergy[]>([]);
  const [isEditingHealth, setIsEditingHealth] = useState(false);
  const [isAddingAllergy, setIsAddingAllergy] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const healthForm = useForm({
    resolver: zodResolver(healthSchema),
    defaultValues: { blood_type: "" },
  });

  const allergyForm = useForm({
    resolver: zodResolver(allergySchema),
    defaultValues: {
      allergy_name: "",
      category: "",
      severity_level: undefined,
      symptoms: "",
      parent_notes: "",
      emergency_action_plan: "",
    },
  });

  const fetchData = async () => {
    const [healthRes, allergyRes] = await Promise.all([
      supabase.from("student_health_info").select("*").eq("student_id", studentId).maybeSingle(),
      supabase.from("student_allergies").select("*").eq("student_id", studentId).order("created_at"),
    ]);

    if (healthRes.data) {
      setHealthInfo(healthRes.data as StudentHealthInfo);
      healthForm.reset({ blood_type: healthRes.data.blood_type || "" });
    }
    if (allergyRes.data) setAllergies(allergyRes.data as StudentAllergy[]);
  };

  useEffect(() => {
    fetchData();
  }, [studentId]);

  async function onSubmitHealth(data: z.infer<typeof healthSchema>) {
    setLoading(true);
    try {
      if (healthInfo) {
        await supabase
          .from("student_health_info")
          .update({ blood_type: data.blood_type || null })
          .eq("id", healthInfo.id);
      } else {
        await supabase
          .from("student_health_info")
          .insert({ student_id: studentId, blood_type: data.blood_type || null });
      }
      toast({ title: "Health info updated" });
      setIsEditingHealth(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function onSubmitAllergy(data: z.infer<typeof allergySchema>) {
    setLoading(true);
    try {
      await supabase.from("student_allergies").insert({
        student_id: studentId,
        allergy_name: data.allergy_name,
        category: data.category || null,
        severity_level: data.severity_level || null,
        symptoms: data.symptoms || null,
        parent_notes: data.parent_notes || null,
        emergency_action_plan: data.emergency_action_plan || null,
      });
      toast({ title: "Allergy added" });
      allergyForm.reset();
      setIsAddingAllergy(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function deleteAllergy(id: string) {
    await supabase.from("student_allergies").delete().eq("id", id);
    toast({ title: "Allergy removed" });
    fetchData();
  }

  const severityColors = {
    mild: "bg-yellow-100 text-yellow-800",
    moderate: "bg-orange-100 text-orange-800",
    severe: "bg-red-100 text-red-800",
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CardHeader>
          <CollapsibleTrigger className="flex items-center gap-2 hover:text-primary w-full">
            <CardTitle className="flex-1 text-left">Health Information</CardTitle>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="space-y-6">
            {/* Blood Type */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium">Blood Type</h4>
                {!isEditingHealth && (
                  <Button variant="outline" size="sm" onClick={() => setIsEditingHealth(true)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                )}
              </div>
              {isEditingHealth ? (
                <Form {...healthForm}>
                  <form onSubmit={healthForm.handleSubmit(onSubmitHealth)} className="flex gap-2">
                    <FormField
                      control={healthForm.control}
                      name="blood_type"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select blood type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((type) => (
                                <SelectItem key={type} value={type}>{type}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                    <Button type="submit" size="sm" disabled={loading}>Save</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsEditingHealth(false)}>
                      Cancel
                    </Button>
                  </form>
                </Form>
              ) : (
                <p>{healthInfo?.blood_type || "Not specified"}</p>
              )}
            </div>

            {/* Allergies */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium">Allergies</h4>
                <Button variant="outline" size="sm" onClick={() => setIsAddingAllergy(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Allergy
                </Button>
              </div>

              {isAddingAllergy && (
                <Card className="mb-4 p-4">
                  <Form {...allergyForm}>
                    <form onSubmit={allergyForm.handleSubmit(onSubmitAllergy)} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={allergyForm.control}
                          name="allergy_name"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Allergy Name *</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={allergyForm.control}
                          name="category"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Category</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g., Food, Environmental" {...field} />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={allergyForm.control}
                          name="severity_level"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Severity Level</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select severity" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="mild">Mild</SelectItem>
                                  <SelectItem value="moderate">Moderate</SelectItem>
                                  <SelectItem value="severe">Severe</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={allergyForm.control}
                          name="symptoms"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Symptoms</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={allergyForm.control}
                        name="parent_notes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Parent Notes</FormLabel>
                            <FormControl>
                              <Textarea {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={allergyForm.control}
                        name="emergency_action_plan"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Emergency Action Plan</FormLabel>
                            <FormControl>
                              <Textarea {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <div className="flex gap-2">
                        <Button type="submit" disabled={loading}>Add Allergy</Button>
                        <Button type="button" variant="outline" onClick={() => setIsAddingAllergy(false)}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </Form>
                </Card>
              )}

              {allergies.length === 0 ? (
                <p className="text-muted-foreground">No allergies recorded</p>
              ) : (
                <div className="space-y-3">
                  {allergies.map((allergy) => (
                    <Card key={allergy.id} className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h5 className="font-medium">{allergy.allergy_name}</h5>
                            {allergy.severity_level && (
                              <Badge className={severityColors[allergy.severity_level]}>
                                {allergy.severity_level}
                              </Badge>
                            )}
                          </div>
                          {allergy.category && (
                            <p className="text-sm text-muted-foreground">Category: {allergy.category}</p>
                          )}
                          {allergy.symptoms && (
                            <p className="text-sm">Symptoms: {allergy.symptoms}</p>
                          )}
                          {allergy.parent_notes && (
                            <p className="text-sm">Notes: {allergy.parent_notes}</p>
                          )}
                          {allergy.emergency_action_plan && (
                            <p className="text-sm text-destructive">
                              Emergency Plan: {allergy.emergency_action_plan}
                            </p>
                          )}
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => deleteAllergy(allergy.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
