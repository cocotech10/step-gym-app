import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, Eye, FileText, Loader2, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ViewEditProgressDialog } from "./ViewEditProgressDialog";

interface ProgressPeriod {
  id: string;
  student_id: string;
  period_start_date: string;
  period_end_date: string;
  description: string | null;
  created_at: string;
  evaluation_name?: string | null;
}

interface StudentProgressTabProps {
  studentId: string;
  studentName: string;
}

export function StudentProgressTab({ studentId, studentName }: StudentProgressTabProps) {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<ProgressPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<ProgressPeriod | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedPeriodIds, setSelectedPeriodIds] = useState<string[]>([]);

  const fetchPeriods = async () => {
    // Fetch periods with evaluation names
    const { data: periodsData, error } = await supabase
      .from("student_progress_periods")
      .select("*")
      .eq("student_id", studentId)
      .order("period_end_date", { ascending: false });

    if (error) {
      toast.error("Failed to load records");
      setLoading(false);
      return;
    }

    // Fetch evaluation names for each period
    const periodsWithNames: ProgressPeriod[] = [];
    for (const period of periodsData || []) {
      const { data: evalData } = await supabase
        .from("progress_evaluation_students")
        .select("progress_evaluations(name)")
        .eq("progress_period_id", period.id)
        .maybeSingle();
      
      periodsWithNames.push({
        ...period,
        evaluation_name: (evalData?.progress_evaluations as { name: string } | null)?.name || null,
      });
    }

    setPeriods(periodsWithNames);
    setLoading(false);
  };

  useEffect(() => {
    fetchPeriods();
  }, [studentId]);

  const handleDelete = async (periodId: string) => {
    if (!confirm("Are you sure you want to delete this record?")) return;

    const { error } = await supabase
      .from("student_progress_periods")
      .delete()
      .eq("id", periodId);

    if (error) {
      toast.error("Failed to delete record");
    } else {
      toast.success("Record deleted");
      setSelectedPeriodIds(prev => prev.filter(id => id !== periodId));
      fetchPeriods();
    }
  };

  const handleViewEdit = (period: ProgressPeriod) => {
    setSelectedPeriod(period);
    setDialogOpen(true);
  };

  const togglePeriodSelection = (periodId: string) => {
    setSelectedPeriodIds(prev => 
      prev.includes(periodId) 
        ? prev.filter(id => id !== periodId)
        : [...prev, periodId]
    );
  };

  const handleCreateReport = () => {
    if (selectedPeriodIds.length < 2) {
      toast.error("Please select at least 2 progress evaluations to create a report");
      return;
    }
    
    // Sort selected periods by date to ensure correct order
    const sortedIds = selectedPeriodIds
      .map(id => periods.find(p => p.id === id)!)
      .sort((a, b) => new Date(a.period_start_date).getTime() - new Date(b.period_start_date).getTime())
      .map(p => p.id);
    
    navigate(`/students/${studentId}/create-report?periodIds=${sortedIds.join(",")}`);
  };

  const selectAll = () => {
    if (selectedPeriodIds.length === periods.length) {
      setSelectedPeriodIds([]);
    } else {
      setSelectedPeriodIds(periods.map(p => p.id));
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading records...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col space-y-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
          <CardTitle>Records</CardTitle>
          {periods.length >= 2 && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={selectAll}
                className="flex-shrink-0"
                title={selectedPeriodIds.length === periods.length ? "Deselect All" : "Select All"}
              >
                {selectedPeriodIds.length === periods.length ? (
                  <>
                    <Square className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Deselect All</span>
                  </>
                ) : (
                  <>
                    <CheckSquare className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Select All</span>
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={handleCreateReport}
                disabled={selectedPeriodIds.length < 2}
                className="flex-1 sm:flex-initial"
              >
                <FileText className="h-4 w-4 mr-1" />
                <span className="truncate">Create Report ({selectedPeriodIds.length})</span>
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No records yet. Add your first evaluation.
            </p>
          ) : periods.length < 2 ? (
            <div className="space-y-4">
              <p className="text-muted-foreground text-center py-2 text-sm">
                You need at least 2 progress evaluations to create a report.
              </p>
              {periods.map((period) => (
                <div
                  key={period.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    {period.evaluation_name && (
                      <p className="text-sm font-semibold text-primary">
                        {period.evaluation_name}
                      </p>
                    )}
                    <p className="font-medium text-muted-foreground">
                      {format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-4 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewEdit(period)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View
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
          ) : (
            <div className="space-y-3">
              {periods.map((period) => {
                const isSelected = selectedPeriodIds.includes(period.id);
                
                return (
                  <div
                    key={period.id}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-colors cursor-pointer ${
                      isSelected 
                        ? "bg-primary/10 border-primary" 
                        : "bg-card hover:bg-muted/50"
                    }`}
                    onClick={() => togglePeriodSelection(period.id)}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button
                        type="button"
                        className="flex-shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePeriodSelection(period.id);
                        }}
                      >
                        {isSelected ? (
                          <CheckSquare className="h-5 w-5 text-primary" />
                        ) : (
                          <Square className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                      <div className="min-w-0">
                        {period.evaluation_name && (
                          <p className="text-sm font-semibold text-primary">
                            {period.evaluation_name}
                          </p>
                        )}
                        <p className="font-medium text-muted-foreground">
                          {format(new Date(period.period_start_date), "d MMMM yyyy", { locale: idLocale })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewEdit(period);
                        }}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(period.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ViewEditProgressDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        period={selectedPeriod}
      />
    </div>
  );
}
