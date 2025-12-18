import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText, History, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface ProgressRecord {
  id: string;
  student_id: string;
  observation_date: string;
  description: string;
  created_at: string;
}

interface StudentProgressTabProps {
  studentId: string;
  studentName: string;
}

export function StudentProgressTab({ studentId, studentName }: StudentProgressTabProps) {
  const navigate = useNavigate();
  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [newRecord, setNewRecord] = useState({
    observation_date: format(new Date(), "yyyy-MM-dd"),
    description: "",
  });

  const fetchRecords = async () => {
    const { data, error } = await supabase
      .from("student_progress_records")
      .select("*")
      .eq("student_id", studentId)
      .order("observation_date", { ascending: false });

    if (error) {
      toast.error("Failed to load progress records");
    } else {
      setRecords(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, [studentId]);

  const handleAddRecord = async () => {
    if (!newRecord.observation_date || !newRecord.description.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    const { error } = await supabase.from("student_progress_records").insert({
      student_id: studentId,
      observation_date: newRecord.observation_date,
      description: newRecord.description.trim(),
    });

    if (error) {
      toast.error("Failed to add progress record");
    } else {
      toast.success("Progress record added");
      setNewRecord({
        observation_date: format(new Date(), "yyyy-MM-dd"),
        description: "",
      });
      setDialogOpen(false);
      fetchRecords();
    }
  };

  const handleGenerateReport = async () => {
    if (records.length === 0) {
      toast.error("No progress records to generate report from");
      return;
    }

    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-progress-report", {
        body: {
          studentId,
          studentName,
          records: records.map((r) => ({
            date: r.observation_date,
            description: r.description,
          })),
        },
      });

      if (error) throw error;

      toast.success("Progress report generated successfully");
      navigate(`/students/${studentId}/progress-reports`);
    } catch (error: any) {
      console.error("Error generating report:", error);
      toast.error(error.message || "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading progress records...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Progress Record
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Progress Record</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="observation_date">Observation Date</Label>
                <Input
                  id="observation_date"
                  type="date"
                  value={newRecord.observation_date}
                  onChange={(e) =>
                    setNewRecord({ ...newRecord, observation_date: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Enter observation details..."
                  value={newRecord.description}
                  onChange={(e) =>
                    setNewRecord({ ...newRecord, description: e.target.value })
                  }
                  rows={5}
                />
              </div>
              <Button onClick={handleAddRecord} className="w-full">
                Save Record
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Button variant="secondary" onClick={handleGenerateReport} disabled={generating}>
          <FileText className="h-4 w-4 mr-2" />
          {generating ? "Generating..." : "Generate Report"}
        </Button>

        <Button
          variant="outline"
          onClick={() => navigate(`/students/${studentId}/progress-reports`)}
        >
          <History className="h-4 w-4 mr-2" />
          Report History
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Progress Records</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No progress records yet. Add your first observation.
            </p>
          ) : (
            <div className="space-y-2">
              {records.map((record) => (
                <Collapsible key={record.id}>
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors">
                    <span className="font-medium">
                      {format(new Date(record.observation_date), "MMMM d, yyyy")}
                    </span>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-3 py-2 border-l-2 border-muted ml-3 mt-1">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {record.description}
                    </p>
                  </CollapsibleContent>
                </Collapsible>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
