import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, History, FileText, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

interface ProgressPeriod {
  id: string;
  student_id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  created_at: string;
}

interface StudentProgressTabProps {
  studentId: string;
  studentName: string;
}

export function StudentProgressTab({ studentId, studentName }: StudentProgressTabProps) {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<ProgressPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);

  const fetchPeriods = async () => {
    const { data, error } = await supabase
      .from("student_progress_periods")
      .select("*")
      .eq("student_id", studentId)
      .order("period_end_date", { ascending: false });

    if (error) {
      toast.error("Failed to load progress records");
    } else {
      setPeriods(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPeriods();
  }, [studentId]);

  const handleDelete = async (periodId: string) => {
    if (!confirm("Are you sure you want to delete this progress record?")) return;

    const { error } = await supabase
      .from("student_progress_periods")
      .delete()
      .eq("id", periodId);

    if (error) {
      toast.error("Failed to delete progress record");
    } else {
      toast.success("Progress record deleted");
      fetchPeriods();
    }
  };

  const handleGenerateReport = async (period: ProgressPeriod) => {
    setGenerating(period.id);
    try {
      const { data, error } = await supabase.functions.invoke("generate-progress-report", {
        body: {
          studentId,
          studentName,
          progressPeriodId: period.id,
        },
      });

      if (error) throw error;

      if (data?.pdfBase64) {
        // Download the PDF
        const link = document.createElement("a");
        link.href = `data:application/pdf;base64,${data.pdfBase64}`;
        link.download = `Progress_Report_${studentName.replace(/\s+/g, "_")}_${period.period_start_date}_${period.period_end_date}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("Report generated and downloaded");
      } else {
        toast.error("Failed to generate PDF");
      }
    } catch (error: any) {
      console.error("Error generating report:", error);
      toast.error(error.message || "Failed to generate report");
    } finally {
      setGenerating(null);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading progress records...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => navigate(`/students/${studentId}/add-progress`)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Progress Record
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
          {periods.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No progress records yet. Add your first evaluation.
            </p>
          ) : (
            <div className="space-y-3">
              {periods.map((period) => (
                <div
                  key={period.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div>
                    <p className="font-medium">
                      {format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })} -{" "}
                      {format(new Date(period.period_end_date), "d MMMM yyyy", { locale: idLocale })}
                    </p>
                    {period.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                        {period.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleGenerateReport(period)}
                      disabled={generating === period.id}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      {generating === period.id ? "Generating..." : "Generate PDF"}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(period.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
