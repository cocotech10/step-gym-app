import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface ProgressReport {
  id: string;
  student_id: string;
  report_title: string;
  report_content: string;
  generated_at: string;
}

export default function ProgressReports() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ProgressReport[]>([]);
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      // Fetch student name
      const { data: student } = await supabase
        .from("students")
        .select("student_name")
        .eq("id", id)
        .single();

      if (student) {
        setStudentName(student.student_name);
      }

      // Fetch reports
      const { data, error } = await supabase
        .from("student_progress_reports")
        .select("*")
        .eq("student_id", id)
        .order("generated_at", { ascending: false });

      if (error) {
        toast.error("Failed to load reports");
      } else {
        setReports(data || []);
      }
      setLoading(false);
    };

    fetchData();
  }, [id]);

  const handleDownloadPDF = (report: ProgressReport) => {
    // Create a printable HTML content
    const content = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${report.report_title}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              max-width: 800px;
              margin: 0 auto;
              padding: 40px;
              line-height: 1.6;
            }
            h1 {
              color: #333;
              border-bottom: 2px solid #333;
              padding-bottom: 10px;
            }
            .meta {
              color: #666;
              margin-bottom: 30px;
            }
            .content {
              white-space: pre-wrap;
            }
          </style>
        </head>
        <body>
          <h1>${report.report_title}</h1>
          <p class="meta">Generated on: ${format(new Date(report.generated_at), "MMMM d, yyyy 'at' h:mm a")}</p>
          <div class="content">${report.report_content}</div>
        </body>
      </html>
    `;

    // Open print dialog
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.onload = () => {
        printWindow.print();
      };
    } else {
      toast.error("Please allow popups to download PDF");
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading reports...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/students/${id}`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Progress Reports</h1>
            <p className="text-muted-foreground">{studentName}</p>
          </div>
        </div>

        {reports.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No progress reports generated yet.</p>
              <p className="text-sm">
                Go back to the Progress tab and click "Generate Report" to create one.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <Card key={report.id}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-lg">{report.report_title}</CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownloadPDF(report)}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </Button>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    Generated on {format(new Date(report.generated_at), "MMMM d, yyyy 'at' h:mm a")}
                  </p>
                  <div className="bg-muted/50 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <p className="text-sm whitespace-pre-wrap">{report.report_content}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
