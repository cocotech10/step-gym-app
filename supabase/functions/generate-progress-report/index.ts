import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsPDF } from "https://esm.sh/jspdf@2.5.1";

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

      if (existingReport && existingReport.progress_period_id) {
        // Generate PDF from existing report data
        const pdfBase64 = await generatePDF(
          supabase,
          studentId,
          studentName,
          existingReport.progress_period_id,
          existingReport.report_content
        );

        return new Response(
          JSON.stringify({ success: true, pdfBase64 }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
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
    const pdfBase64 = generatePDFContent(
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
  aiContent: string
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
  
  // Create PDF document
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  
  // ===== PAGE 1: Student Information =====
  // Header
  doc.setFillColor(37, 99, 235); // Blue
  doc.rect(0, 0, pageWidth, 40, "F");
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text("LAPORAN PERKEMBANGAN SISWA", pageWidth / 2, 20, { align: "center" });
  doc.setFontSize(12);
  doc.text("Student Progress Report", pageWidth / 2, 30, { align: "center" });
  
  // Student info card
  doc.setTextColor(30, 64, 175);
  doc.setFontSize(24);
  doc.text(studentName, pageWidth / 2, 65, { align: "center" });
  
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(11);
  doc.text(
    `Periode: ${formatDate(periodData?.period_start_date)} - ${formatDate(periodData?.period_end_date)}`,
    pageWidth / 2,
    75,
    { align: "center" }
  );
  
  // Info boxes
  let boxY = 95;
  const boxWidth = (contentWidth - 10) / 2;
  const boxHeight = 35;
  
  // Draw info boxes
  const infoBoxes = [
    { label: "Tinggi Badan", value: bodyMeasurement?.height_cm || "-", unit: "cm" },
    { label: "Berat Badan", value: bodyMeasurement?.weight_kg || "-", unit: "kg" },
    { label: "BMI", value: bodyMeasurement?.height_cm && bodyMeasurement?.weight_kg 
      ? (bodyMeasurement.weight_kg / Math.pow(bodyMeasurement.height_cm / 100, 2)).toFixed(1) 
      : "-", unit: "kg/m²" },
    { label: "Tingkat Kehadiran", value: attendanceRate.toString(), unit: "%" },
  ];
  
  infoBoxes.forEach((box, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = margin + col * (boxWidth + 10);
    const y = boxY + row * (boxHeight + 10);
    
    // Box background
    doc.setFillColor(240, 249, 255);
    doc.roundedRect(x, y, boxWidth, boxHeight, 3, 3, "F");
    
    // Label
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.text(box.label.toUpperCase(), x + boxWidth / 2, y + 10, { align: "center" });
    
    // Value
    doc.setTextColor(30, 64, 175);
    doc.setFontSize(18);
    doc.text(box.value.toString(), x + boxWidth / 2, y + 23, { align: "center" });
    
    // Unit
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(10);
    doc.text(box.unit, x + boxWidth / 2, y + 31, { align: "center" });
  });
  
  // ===== PAGE 2: Aspects Table =====
  doc.addPage();
  
  // Section title
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 25, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("Evaluasi Aspek Perkembangan", pageWidth / 2, 16, { align: "center" });
  
  // Table
  let tableY = 40;
  const colWidths = [50, 85, 35];
  
  // Table header
  doc.setFillColor(30, 64, 175);
  doc.rect(margin, tableY, contentWidth, 10, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text("Aspek", margin + 2, tableY + 7);
  doc.text("Sub-Aspek", margin + colWidths[0] + 2, tableY + 7);
  doc.text("Status", margin + colWidths[0] + colWidths[1] + 2, tableY + 7);
  
  tableY += 10;
  
  // Table body
  ASPECTS_ORDER.forEach((aspect, aspectIndex) => {
    const data = evaluationsByAspect[aspect];
    const allSubAspects = [
      ...data.achieved.map(s => ({ name: s, achieved: true })),
      ...data.notAchieved.map(s => ({ name: s, achieved: false }))
    ];
    
    if (allSubAspects.length === 0) return;
    
    const aspectRowHeight = allSubAspects.length * 8;
    
    // Aspect name cell
    doc.setFillColor(224, 242, 254);
    doc.rect(margin, tableY, colWidths[0], aspectRowHeight, "F");
    doc.setTextColor(30, 64, 175);
    doc.setFontSize(9);
    
    // Center aspect name vertically
    const aspectLines = doc.splitTextToSize(aspect, colWidths[0] - 4);
    const aspectTextY = tableY + (aspectRowHeight / 2) - ((aspectLines.length * 4) / 2) + 3;
    aspectLines.forEach((line: string, i: number) => {
      doc.text(line, margin + 2, aspectTextY + (i * 4));
    });
    
    // Sub-aspects
    allSubAspects.forEach((sub, subIndex) => {
      const rowY = tableY + subIndex * 8;
      const bgColor = subIndex % 2 === 0 ? [248, 250, 252] : [255, 255, 255];
      
      // Sub-aspect cell
      doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
      doc.rect(margin + colWidths[0], rowY, colWidths[1], 8, "F");
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(8);
      const subText = doc.splitTextToSize(sub.name, colWidths[1] - 4);
      doc.text(subText[0], margin + colWidths[0] + 2, rowY + 5);
      
      // Status cell
      doc.rect(margin + colWidths[0] + colWidths[1], rowY, colWidths[2], 8, "F");
      if (sub.achieved) {
        doc.setTextColor(22, 163, 74); // Green
        doc.text("✓ Sudah Bisa", margin + colWidths[0] + colWidths[1] + 2, rowY + 5);
      } else {
        doc.setTextColor(220, 38, 38); // Red
        doc.text("✗ Belum Bisa", margin + colWidths[0] + colWidths[1] + 2, rowY + 5);
      }
      
      // Row border
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, rowY + 8, margin + contentWidth, rowY + 8);
    });
    
    tableY += aspectRowHeight;
  });
  
  // ===== PAGE 3: Development Feedback =====
  doc.addPage();
  
  // Section title
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 25, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("Umpan Balik Area Perkembangan", pageWidth / 2, 16, { align: "center" });
  
  // Content
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(10);
  const feedbackText = sections.feedback || "Tidak ada data.";
  const feedbackLines = doc.splitTextToSize(feedbackText, contentWidth);
  
  let feedbackY = 40;
  feedbackLines.forEach((line: string) => {
    if (feedbackY > pageHeight - margin) {
      doc.addPage();
      feedbackY = margin;
    }
    doc.text(line, margin, feedbackY);
    feedbackY += 5;
  });
  
  // ===== PAGE 4: Future Planning =====
  doc.addPage();
  
  // Section title
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 25, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("Perencanaan Pengembangan", pageWidth / 2, 16, { align: "center" });
  
  // Content
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(10);
  const planningText = sections.planning || "Tidak ada data.";
  const planningLines = doc.splitTextToSize(planningText, contentWidth);
  
  let planningY = 40;
  planningLines.forEach((line: string) => {
    if (planningY > pageHeight - margin) {
      doc.addPage();
      planningY = margin;
    }
    doc.text(line, margin, planningY);
    planningY += 5;
  });
  
  // Get base64
  const pdfOutput = doc.output("datauristring");
  // Extract just the base64 part (remove "data:application/pdf;filename=generated.pdf;base64,")
  const base64 = pdfOutput.split(",")[1];
  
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
