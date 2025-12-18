import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

// Helper function to render markdown-like content to HTML
const renderMarkdown = (content: string): string => {
  return content
    // Headers
    .replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Horizontal rule
    .replace(/^---$/gm, '<hr class="my-4 border-border">')
    // Line breaks
    .replace(/\n/g, '<br>');
};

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
    const formattedContent = renderMarkdown(report.report_content);
    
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
              line-height: 1.8;
            }
            h1 {
              color: #333;
              border-bottom: 2px solid #333;
              padding-bottom: 10px;
              font-size: 24px;
            }
            h2 {
              color: #444;
              font-size: 20px;
              margin-top: 24px;
            }
            h3 {
              color: #555;
              font-size: 16px;
              margin-top: 16px;
            }
            .meta {
              color: #666;
              margin-bottom: 30px;
            }
            .content {
              font-size: 14px;
            }
            hr {
              border: none;
              border-top: 1px solid #ddd;
              margin: 16px 0;
            }
          </style>
        </head>
        <body>
          <h1>${report.report_title}</h1>
          <p class="meta">Dibuat pada: ${format(new Date(report.generated_at), "d MMMM yyyy 'pukul' HH:mm", { locale: idLocale })}</p>
          <div class="content">${formattedContent}</div>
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

  const handleDeleteReport = async (reportId: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus laporan ini?")) return;

    const { error } = await supabase
      .from("student_progress_reports")
      .delete()
      .eq("id", reportId);

    if (error) {
      toast.error("Gagal menghapus laporan");
    } else {
      setReports(reports.filter((r) => r.id !== reportId));
      toast.success("Laporan berhasil dihapus");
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
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadPDF(report)}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download PDF
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteReport(report.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    Dibuat pada {format(new Date(report.generated_at), "d MMMM yyyy 'pukul' HH:mm", { locale: idLocale })}
                  </p>
                  <div 
                    className="bg-muted/50 rounded-lg p-4 max-h-64 overflow-y-auto prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(report.report_content) }}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
