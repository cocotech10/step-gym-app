import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Define aspects structure for reference
const ASPECTS_ORDER = [
  "Body Management",
  "Locomotor Skills",
  "Object Control",
  "Social & Emotional",
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const openAIApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openAIApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { studentId, studentName, progressPeriodId, reportId } = await req.json();

    console.log(`Generating progress report for student: ${studentName}`);

    // If reportId is provided, we're re-downloading an existing report
    if (reportId) {
      const { data: existingReport } = await supabase
        .from("student_progress_reports")
        .select("*, progress_period_id")
        .eq("id", reportId)
        .single();

      if (existingReport) {
        if (existingReport.progress_period_id) {
          // Generate PDF from existing report data with full aspects table
          const pdfBase64 = await generatePDF(
            supabase,
            studentId,
            studentName,
            existingReport.progress_period_id,
            existingReport.report_content,
            openAIApiKey
          );

          return new Response(
            JSON.stringify({ success: true, pdfBase64 }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        } else {
          // Legacy report without progress_period_id - generate simple PDF from content
          const pdfBase64 = generateLegacyPDF(studentName, existingReport);
          return new Response(
            JSON.stringify({ success: true, pdfBase64 }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    if (!studentId || !studentName || !progressPeriodId) {
      throw new Error("Missing required fields: studentId, studentName, and progressPeriodId");
    }

    // Fetch progress period data
    const { data: periodData, error: periodError } = await supabase
      .from("student_progress_periods")
      .select("*")
      .eq("id", progressPeriodId)
      .single();

    if (periodError || !periodData) {
      throw new Error("Progress period not found");
    }

    // Fetch evaluations for this period
    const { data: evaluations, error: evalError } = await supabase
      .from("student_progress_evaluations")
      .select("*")
      .eq("progress_period_id", progressPeriodId);

    if (evalError) {
      throw new Error("Failed to fetch evaluations");
    }

    // Fetch student data
    const { data: student } = await supabase
      .from("students")
      .select("*, room:rooms(*)")
      .eq("id", studentId)
      .single();

    // Fetch latest body measurement
    const { data: bodyMeasurement } = await supabase
      .from("student_body_measurements")
      .select("*")
      .eq("student_id", studentId)
      .order("measurement_date", { ascending: false })
      .limit(1)
      .single();

    // Calculate attendance rate
    const { data: attendanceRecords } = await supabase
      .from("attendance_records")
      .select("status")
      .eq("student_id", studentId);

    let attendanceRate = 0;
    if (attendanceRecords && attendanceRecords.length > 0) {
      const presentCount = attendanceRecords.filter(
        (r) => r.status === "present" || r.status === "late"
      ).length;
      attendanceRate = Math.round((presentCount / attendanceRecords.length) * 100);
    }

    // Format evaluations for AI prompt
    const evaluationsByAspect: Record<string, { achieved: string[]; notAchieved: string[] }> = {};
    
    ASPECTS_ORDER.forEach((aspect) => {
      evaluationsByAspect[aspect] = { achieved: [], notAchieved: [] };
    });

    evaluations?.forEach((e) => {
      if (!evaluationsByAspect[e.aspect]) {
        evaluationsByAspect[e.aspect] = { achieved: [], notAchieved: [] };
      }
      if (e.is_achieved) {
        evaluationsByAspect[e.aspect].achieved.push(e.sub_aspect);
      } else {
        evaluationsByAspect[e.aspect].notAchieved.push(e.sub_aspect);
      }
    });

    const evaluationText = ASPECTS_ORDER.map((aspect) => {
      const data = evaluationsByAspect[aspect];
      return `${aspect}:
- Sudah Bisa: ${data.achieved.length > 0 ? data.achieved.join(", ") : "Tidak ada"}
- Belum Bisa: ${data.notAchieved.length > 0 ? data.notAchieved.join(", ") : "Tidak ada"}`;
    }).join("\n\n");

    // Generate AI content for feedback and future planning
    const prompt = `Kamu adalah spesialis laporan perkembangan pendidikan anak usia dini. Berdasarkan data evaluasi berikut untuk siswa bernama ${studentName}, buatlah dua bagian:

1. DEVELOPMENT AREA FEEDBACK (Umpan Balik Area Perkembangan)
Berikan analisis mendalam untuk setiap aspek perkembangan berdasarkan evaluasi yang diberikan. Jelaskan kekuatan dan area yang perlu dikembangkan.

2. FUTURE PLANNING (Perencanaan Masa Depan)
Berikan rekomendasi konkret dan aktivitas yang dapat dilakukan untuk mengembangkan kemampuan yang belum tercapai.

Data Evaluasi:
${evaluationText}

${periodData.description ? `Catatan Tambahan dari Guru: ${periodData.description}` : ""}

Format output dalam bahasa Indonesia yang baik dan benar. Gunakan nada yang hangat, profesional, dan mendorong. Jangan gunakan markdown formatting seperti ** atau ##.`;

    console.log("Calling OpenAI API...");

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Kamu adalah ahli dalam perkembangan anak dan pendidikan, dengan spesialisasi dalam membuat laporan perkembangan yang detail dan mendalam untuk siswa PAUD/TK. Selalu gunakan bahasa Indonesia yang baik dan benar. Jangan gunakan markdown formatting.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 3000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const aiData = await response.json();
    const aiContent = aiData.choices[0].message.content;

    console.log("AI content generated successfully");

    // Save report to database
    const reportTitle = `Laporan Perkembangan - ${periodData.period_start_date} s/d ${periodData.period_end_date}`;

    const { data: savedReport, error: saveError } = await supabase
      .from("student_progress_reports")
      .insert({
        student_id: studentId,
        report_title: reportTitle,
        report_content: aiContent,
        progress_period_id: progressPeriodId,
      })
      .select()
      .single();

    if (saveError) {
      console.error("Error saving report:", saveError);
      throw new Error("Failed to save report to database");
    }

    console.log(`Report saved with id: ${savedReport.id}`);

    // Generate PDF
    const pdfBase64 = await generatePDFContent(
      student,
      studentName,
      periodData,
      bodyMeasurement,
      attendanceRate,
      evaluationsByAspect,
      aiContent
    );

    return new Response(
      JSON.stringify({
        success: true,
        report: savedReport,
        pdfBase64,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-progress-report function:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

async function generatePDF(
  supabase: any,
  studentId: string,
  studentName: string,
  progressPeriodId: string,
  aiContent: string,
  openAIApiKey: string
): Promise<string> {
  // Fetch all necessary data
  const { data: periodData } = await supabase
    .from("student_progress_periods")
    .select("*")
    .eq("id", progressPeriodId)
    .single();

  const { data: evaluations } = await supabase
    .from("student_progress_evaluations")
    .select("*")
    .eq("progress_period_id", progressPeriodId);

  const { data: student } = await supabase
    .from("students")
    .select("*, room:rooms(*)")
    .eq("id", studentId)
    .single();

  const { data: bodyMeasurement } = await supabase
    .from("student_body_measurements")
    .select("*")
    .eq("student_id", studentId)
    .order("measurement_date", { ascending: false })
    .limit(1)
    .single();

  const { data: attendanceRecords } = await supabase
    .from("attendance_records")
    .select("status")
    .eq("student_id", studentId);

  let attendanceRate = 0;
  if (attendanceRecords && attendanceRecords.length > 0) {
    const presentCount = attendanceRecords.filter(
      (r: any) => r.status === "present" || r.status === "late"
    ).length;
    attendanceRate = Math.round((presentCount / attendanceRecords.length) * 100);
  }

  const evaluationsByAspect: Record<string, { achieved: string[]; notAchieved: string[] }> = {};
  ASPECTS_ORDER.forEach((aspect) => {
    evaluationsByAspect[aspect] = { achieved: [], notAchieved: [] };
  });

  evaluations?.forEach((e: any) => {
    if (!evaluationsByAspect[e.aspect]) {
      evaluationsByAspect[e.aspect] = { achieved: [], notAchieved: [] };
    }
    if (e.is_achieved) {
      evaluationsByAspect[e.aspect].achieved.push(e.sub_aspect);
    } else {
      evaluationsByAspect[e.aspect].notAchieved.push(e.sub_aspect);
    }
  });

  return generatePDFContent(
    student,
    studentName,
    periodData,
    bodyMeasurement,
    attendanceRate,
    evaluationsByAspect,
    aiContent
  );
}

function generatePDFContent(
  student: any,
  studentName: string,
  periodData: any,
  bodyMeasurement: any,
  attendanceRate: number,
  evaluationsByAspect: Record<string, { achieved: string[]; notAchieved: string[] }>,
  aiContent: string
): string {
  // Parse AI content into sections
  const sections = parseAIContent(aiContent);

  // Generate HTML for PDF
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Laporan Perkembangan - ${studentName}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    * { box-sizing: border-box; }
    body { 
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
      line-height: 1.6; 
      color: #333;
      margin: 0;
      padding: 0;
    }
    .page { 
      page-break-after: always; 
      min-height: 250mm;
      padding: 20px;
    }
    .page:last-child { page-break-after: avoid; }
    
    /* Page 1 - Student Info */
    .header { text-align: center; margin-bottom: 30px; }
    .header h1 { color: #2563eb; margin-bottom: 5px; font-size: 24px; }
    .header p { color: #666; margin: 0; }
    
    .student-card {
      background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
      border-radius: 16px;
      padding: 30px;
      margin: 20px 0;
    }
    .student-photo {
      width: 120px;
      height: 120px;
      border-radius: 50%;
      background: #ddd;
      margin: 0 auto 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 48px;
      color: #666;
      overflow: hidden;
    }
    .student-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .student-name { 
      text-align: center; 
      font-size: 28px; 
      font-weight: bold; 
      color: #1e40af;
      margin-bottom: 5px;
    }
    .student-period {
      text-align: center;
      color: #64748b;
      margin-bottom: 30px;
    }
    
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
      margin-top: 30px;
    }
    .info-box {
      background: white;
      border-radius: 12px;
      padding: 20px;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }
    .info-box-label { color: #64748b; font-size: 12px; text-transform: uppercase; margin-bottom: 8px; }
    .info-box-value { font-size: 24px; font-weight: bold; color: #1e40af; }
    .info-box-unit { font-size: 14px; color: #64748b; }
    
    /* Page 2 - Aspects Table */
    .section-title { 
      color: #1e40af; 
      font-size: 20px; 
      border-bottom: 3px solid #2563eb; 
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    
    .aspect-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .aspect-table th {
      background: #1e40af;
      color: white;
      padding: 12px;
      text-align: left;
      font-size: 14px;
    }
    .aspect-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 13px;
    }
    .aspect-table tr:nth-child(even) { background: #f8fafc; }
    .aspect-header {
      background: #e0f2fe !important;
      font-weight: bold;
      color: #1e40af;
    }
    .status-yes { color: #16a34a; font-weight: bold; }
    .status-no { color: #dc2626; font-weight: bold; }
    
    /* Page 3 & 4 - Content */
    .content-section {
      background: #f8fafc;
      border-radius: 12px;
      padding: 25px;
      margin-bottom: 20px;
    }
    .content-section h3 {
      color: #1e40af;
      margin-top: 0;
      margin-bottom: 15px;
    }
    .content-section p {
      margin: 0 0 15px 0;
      text-align: justify;
    }
  </style>
</head>
<body>
  <!-- Page 1: Student Information -->
  <div class="page">
    <div class="header">
      <h1>LAPORAN PERKEMBANGAN SISWA</h1>
      <p>Student Progress Report</p>
    </div>
    
    <div class="student-card">
      <div class="student-photo">
        ${student?.photo_url ? `<img src="${student.photo_url}" alt="${studentName}">` : studentName.charAt(0).toUpperCase()}
      </div>
      <div class="student-name">${studentName}</div>
      <div class="student-period">
        Periode: ${formatDate(periodData?.period_start_date)} - ${formatDate(periodData?.period_end_date)}
      </div>
      
      <div class="info-grid">
        <div class="info-box">
          <div class="info-box-label">Tinggi Badan</div>
          <div class="info-box-value">${bodyMeasurement?.height_cm || '-'}</div>
          <div class="info-box-unit">cm</div>
        </div>
        <div class="info-box">
          <div class="info-box-label">Berat Badan</div>
          <div class="info-box-value">${bodyMeasurement?.weight_kg || '-'}</div>
          <div class="info-box-unit">kg</div>
        </div>
        <div class="info-box">
          <div class="info-box-label">BMI</div>
          <div class="info-box-value">${bodyMeasurement?.height_cm && bodyMeasurement?.weight_kg ? (bodyMeasurement.weight_kg / Math.pow(bodyMeasurement.height_cm / 100, 2)).toFixed(1) : '-'}</div>
          <div class="info-box-unit">kg/m²</div>
        </div>
        <div class="info-box">
          <div class="info-box-label">Tingkat Kehadiran</div>
          <div class="info-box-value">${attendanceRate}</div>
          <div class="info-box-unit">%</div>
        </div>
      </div>
    </div>
  </div>
  
  <!-- Page 2: Aspects & Sub-Aspects Table -->
  <div class="page">
    <h2 class="section-title">Evaluasi Aspek Perkembangan</h2>
    
    <table class="aspect-table">
      <thead>
        <tr>
          <th style="width: 30%">Aspek</th>
          <th style="width: 45%">Sub-Aspek</th>
          <th style="width: 25%">Status</th>
        </tr>
      </thead>
      <tbody>
        ${generateAspectRows(evaluationsByAspect)}
      </tbody>
    </table>
  </div>
  
  <!-- Page 3: Development Area Feedback -->
  <div class="page">
    <h2 class="section-title">Umpan Balik Area Perkembangan</h2>
    
    <div class="content-section">
      ${formatContentSection(sections.feedback)}
    </div>
  </div>
  
  <!-- Page 4: Future Planning -->
  <div class="page">
    <h2 class="section-title">Perencanaan Pengembangan</h2>
    
    <div class="content-section">
      ${formatContentSection(sections.planning)}
    </div>
  </div>
</body>
</html>`;

  // Convert HTML to base64
  const encoder = new TextEncoder();
  const htmlBytes = encoder.encode(html);
  const base64 = btoa(String.fromCharCode(...htmlBytes));

  return base64;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function generateAspectRows(evaluationsByAspect: Record<string, { achieved: string[]; notAchieved: string[] }>): string {
  let rows = "";
  
  ASPECTS_ORDER.forEach((aspect) => {
    const data = evaluationsByAspect[aspect];
    const allSubAspects = [...data.achieved.map(s => ({ name: s, achieved: true })), ...data.notAchieved.map(s => ({ name: s, achieved: false }))];
    
    if (allSubAspects.length === 0) return;
    
    allSubAspects.forEach((sub, index) => {
      rows += `<tr>
        ${index === 0 ? `<td class="aspect-header" rowspan="${allSubAspects.length}">${aspect}</td>` : ""}
        <td>${sub.name}</td>
        <td class="${sub.achieved ? 'status-yes' : 'status-no'}">${sub.achieved ? '✓ Sudah Bisa' : '✗ Belum Bisa'}</td>
      </tr>`;
    });
  });
  
  return rows;
}

function parseAIContent(content: string): { feedback: string; planning: string } {
  const lowerContent = content.toLowerCase();
  
  // Try to find section markers
  const feedbackMarkers = ["development area feedback", "umpan balik area perkembangan", "feedback", "umpan balik", "1."];
  const planningMarkers = ["future planning", "perencanaan masa depan", "perencanaan", "planning", "2."];
  
  let feedbackStart = 0;
  let planningStart = content.length;
  
  // Find feedback section
  for (const marker of feedbackMarkers) {
    const idx = lowerContent.indexOf(marker);
    if (idx !== -1) {
      feedbackStart = idx;
      break;
    }
  }
  
  // Find planning section
  for (const marker of planningMarkers) {
    const idx = lowerContent.indexOf(marker, feedbackStart + 10);
    if (idx !== -1) {
      planningStart = idx;
      break;
    }
  }
  
  let feedback = content.substring(feedbackStart, planningStart).trim();
  let planning = content.substring(planningStart).trim();
  
  // Clean up section headers
  feedback = feedback.replace(/^(1\.|development area feedback|umpan balik area perkembangan|feedback|umpan balik)[:\s]*/i, "").trim();
  planning = planning.replace(/^(2\.|future planning|perencanaan masa depan|perencanaan|planning)[:\s]*/i, "").trim();
  
  return { feedback: feedback || content, planning: planning || "" };
}

function formatContentSection(content: string): string {
  if (!content) return "<p>Tidak ada data.</p>";
  
  // Split by paragraphs and format
  const paragraphs = content.split(/\n\n+/).filter(p => p.trim());
  return paragraphs.map(p => `<p>${p.trim().replace(/\n/g, "<br>")}</p>`).join("");
}

// Generate PDF for legacy reports without progress_period_id
function generateLegacyPDF(studentName: string, report: any): string {
  const formattedContent = report.report_content
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${report.report_title}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { 
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
      line-height: 1.8; 
      color: #333;
      padding: 40px;
      max-width: 800px;
      margin: 0 auto;
    }
    h1 { 
      color: #1e40af; 
      border-bottom: 3px solid #2563eb; 
      padding-bottom: 15px;
      font-size: 24px;
    }
    .meta { 
      color: #64748b; 
      margin-bottom: 30px;
      font-size: 14px;
    }
    .content { 
      font-size: 14px;
    }
    .content p {
      margin: 0 0 15px 0;
      text-align: justify;
    }
    strong {
      color: #1e40af;
    }
  </style>
</head>
<body>
  <h1>${report.report_title}</h1>
  <p class="meta">Dibuat untuk: ${studentName}</p>
  <div class="content">
    <p>${formattedContent}</p>
  </div>
</body>
</html>`;

  const encoder = new TextEncoder();
  const htmlBytes = encoder.encode(html);
  const base64 = btoa(String.fromCharCode(...htmlBytes));
  return base64;
}
