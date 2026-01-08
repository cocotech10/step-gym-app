import jsPDF from "jspdf";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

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
}

interface BodyMeasurement {
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  measurement_date: string;
}

interface BodyManagement {
  balance_static_rating: number;
  balance_dynamic_rating: number;
  rolling_rating: number;
  hanging_rating: number;
  posture_rating: number;
  notes: string | null;
}

interface LocomotorSkills {
  running_rating: number;
  jumping_rating: number;
  hopping_rating: number;
  skipping_rating: number;
  notes: string | null;
}

interface ObjectControl {
  throwing_rating: number;
  catching_rating: number;
  kicking_rating: number;
  visual_motor_coordination_rating: number;
  notes: string | null;
}

interface SocialEmotional {
  self_awareness_rating: number;
  self_management_regulation_rating: number;
  social_awareness_rating: number;
  relationship_skills_rating: number;
  notes: string | null;
}

interface ReportData {
  student: Student;
  period: ProgressPeriod;
  measurement: BodyMeasurement | null;
  allMeasurements: BodyMeasurement[];
  attendanceRate: number;
  bodyManagement: BodyManagement | null;
  locomotorSkills: LocomotorSkills | null;
  objectControl: ObjectControl | null;
  socialEmotional: SocialEmotional | null;
  developmentFeedback: string;
  futurePlanning: string;
}

const STAR_LABELS = ["★", "★★", "★★★", "★★★★", "★★★★★"];

function getRatingStars(rating: number): string {
  return STAR_LABELS[Math.min(Math.max(rating - 1, 0), 4)];
}

export async function generateProgressReportPDF(data: ReportData) {
  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  
  const periodDates = `${format(new Date(data.period.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(data.period.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;

  // ========== PAGE 1: Student Info ==========
  let y = margin;
  
  // Header
  pdf.setFontSize(24);
  pdf.setFont("helvetica", "bold");
  pdf.text("Student Progress Report", pageWidth / 2, y, { align: "center" });
  y += 15;
  
  pdf.setFontSize(12);
  pdf.setFont("helvetica", "normal");
  pdf.text(periodDates, pageWidth / 2, y, { align: "center" });
  y += 20;

  // Student photo placeholder
  const photoSize = 50;
  const photoX = pageWidth / 2 - photoSize / 2;
  
  if (data.student.photo_url) {
    try {
      const img = await loadImage(data.student.photo_url);
      pdf.addImage(img, "JPEG", photoX, y, photoSize, photoSize);
    } catch {
      // Draw placeholder
      pdf.setDrawColor(200);
      pdf.setFillColor(240, 240, 240);
      pdf.rect(photoX, y, photoSize, photoSize, "FD");
      pdf.setFontSize(10);
      pdf.text("No Photo", pageWidth / 2, y + photoSize / 2, { align: "center" });
    }
  } else {
    pdf.setDrawColor(200);
    pdf.setFillColor(240, 240, 240);
    pdf.rect(photoX, y, photoSize, photoSize, "FD");
    pdf.setFontSize(10);
    pdf.text("No Photo", pageWidth / 2, y + photoSize / 2, { align: "center" });
  }
  y += photoSize + 15;

  // Student name
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.text(data.student.student_name, pageWidth / 2, y, { align: "center" });
  y += 8;
  
  if (data.student.preferred_name) {
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "italic");
    pdf.text(`"${data.student.preferred_name}"`, pageWidth / 2, y, { align: "center" });
    y += 8;
  }
  y += 10;

  // Info cards
  pdf.setFontSize(11);
  pdf.setFont("helvetica", "normal");
  
  const infoItems = [
    { label: "Date of Birth", value: data.student.date_of_birth ? format(new Date(data.student.date_of_birth), "d MMMM yyyy", { locale: idLocale }) : "Not recorded" },
    { label: "Attendance Rate", value: `${data.attendanceRate}%` },
  ];
  
  if (data.measurement) {
    infoItems.push(
      { label: "Height", value: data.measurement.height_cm ? `${data.measurement.height_cm} cm` : "Not recorded" },
      { label: "Weight", value: data.measurement.weight_kg ? `${data.measurement.weight_kg} kg` : "Not recorded" },
      { label: "Sitting Height", value: data.measurement.height_sitting_cm ? `${data.measurement.height_sitting_cm} cm` : "Not recorded" },
      { label: "Arm Length", value: data.measurement.arm_length_cm ? `${data.measurement.arm_length_cm} cm` : "Not recorded" },
    );
  }

  const colWidth = contentWidth / 2;
  infoItems.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = margin + col * colWidth;
    const itemY = y + row * 12;
    
    pdf.setFont("helvetica", "bold");
    pdf.text(`${item.label}:`, x, itemY);
    pdf.setFont("helvetica", "normal");
    pdf.text(item.value, x + 40, itemY);
  });
  
  y += Math.ceil(infoItems.length / 2) * 12 + 15;

  // ========== Growth Development Table ==========
  if (data.allMeasurements.length >= 2) {
    const sorted = [...data.allMeasurements].sort((a, b) => 
      new Date(a.measurement_date).getTime() - new Date(b.measurement_date).getTime()
    );
    
    const first = sorted[0];
    const latest = sorted[sorted.length - 1];
    
    const calculateProgress = (firstVal: number | null, latestVal: number | null): string => {
      if (!firstVal || !latestVal || firstVal === 0) return "N/A";
      const percent = ((latestVal - firstVal) / firstVal) * 100;
      const sign = percent >= 0 ? "+" : "";
      return `${sign}${percent.toFixed(1)}%`;
    };
    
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
    
    const firstBMI = calculateBMI(first.height_cm, first.weight_kg);
    const latestBMI = calculateBMI(latest.height_cm, latest.weight_kg);
    const latestBMICategory = getBMICategory(latestBMI);
    
    const growthData = [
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
        progress: latestBMICategory,
        isBMI: true
      },
    ];
    
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("Growth Development", margin, y);
    y += 8;
    
    // Table header
    pdf.setFillColor(240, 240, 240);
    pdf.rect(margin, y, contentWidth, 8, "F");
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    const colW = contentWidth / 4;
    pdf.text("Metric", margin + 5, y + 5.5);
    pdf.text("First", margin + colW + 5, y + 5.5);
    pdf.text("Latest", margin + colW * 2 + 5, y + 5.5);
    pdf.text("Result", margin + colW * 3 + 5, y + 5.5);
    y += 8;
    
    // Table rows
    pdf.setFont("helvetica", "normal");
    growthData.forEach((row, idx) => {
      if (idx % 2 === 1) {
        pdf.setFillColor(250, 250, 250);
        pdf.rect(margin, y, contentWidth, 8, "F");
      }
      pdf.text(row.metric, margin + 5, y + 5.5);
      pdf.text(row.first, margin + colW + 5, y + 5.5);
      pdf.text(row.latest, margin + colW * 2 + 5, y + 5.5);
      
      // Color the progress based on positive/negative or BMI category
      if (row.isBMI) {
        // For BMI, color based on category
        if (row.progress === "Normal weight") {
          pdf.setTextColor(34, 139, 34); // Green
        } else if (row.progress === "Underweight") {
          pdf.setTextColor(100, 100, 100); // Gray
        } else {
          pdf.setTextColor(220, 53, 69); // Red for Overweight/Obese
        }
      } else {
        const isPositive = row.progress.startsWith("+");
        const isNegative = row.progress.startsWith("-");
        if (isPositive) {
          pdf.setTextColor(34, 139, 34); // Green
        } else if (isNegative) {
          pdf.setTextColor(220, 53, 69); // Red
        }
      }
      pdf.text(row.progress, margin + colW * 3 + 5, y + 5.5);
      pdf.setTextColor(0, 0, 0); // Reset to black
      y += 8;
    });
    
    y += 10;
  }

  // ========== PAGE 2: Aspects Table ==========
  pdf.addPage();
  y = margin;
  
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.text("Progress Evaluation", pageWidth / 2, y, { align: "center" });
  y += 15;

  const drawAspectTable = (title: string, items: { label: string; rating: number }[], notes: string | null) => {
    // Filter out items with rating 0 (not evaluated)
    const ratedItems = items.filter((item) => item.rating > 0);
    
    // Skip this table if no items have ratings
    if (ratedItems.length === 0) {
      return;
    }
    
    // Check if we need a new page
    const tableHeight = 10 + ratedItems.length * 8 + (notes ? 15 : 0);
    if (y + tableHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
    
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text(title, margin, y);
    y += 8;
    
    // Table header
    pdf.setFillColor(240, 240, 240);
    pdf.rect(margin, y, contentWidth, 8, "F");
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.text("Sub-Aspect", margin + 5, y + 5.5);
    pdf.text("Rating", margin + contentWidth - 40, y + 5.5);
    y += 8;
    
    // Table rows
    pdf.setFont("helvetica", "normal");
    ratedItems.forEach((item, idx) => {
      if (idx % 2 === 1) {
        pdf.setFillColor(250, 250, 250);
        pdf.rect(margin, y, contentWidth, 8, "F");
      }
      pdf.text(item.label, margin + 5, y + 5.5);
      pdf.text(getRatingStars(item.rating), margin + contentWidth - 40, y + 5.5);
      y += 8;
    });
    
    if (notes) {
      y += 3;
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "italic");
      const noteLines = pdf.splitTextToSize(`Notes: ${notes}`, contentWidth - 10);
      pdf.text(noteLines, margin + 5, y);
      y += noteLines.length * 4;
    }
    
    y += 10;
  };

  // Body Management
  if (data.bodyManagement) {
    drawAspectTable("A. Body Management", [
      { label: "Balance Static", rating: data.bodyManagement.balance_static_rating },
      { label: "Balance Dynamic", rating: data.bodyManagement.balance_dynamic_rating },
      { label: "Rolling", rating: data.bodyManagement.rolling_rating },
      { label: "Hanging", rating: data.bodyManagement.hanging_rating },
      { label: "Posture", rating: data.bodyManagement.posture_rating },
    ], data.bodyManagement.notes);
  }

  // Locomotor Skills
  if (data.locomotorSkills) {
    drawAspectTable("B. Locomotor Skills", [
      { label: "Running", rating: data.locomotorSkills.running_rating },
      { label: "Jumping", rating: data.locomotorSkills.jumping_rating },
      { label: "Hopping", rating: data.locomotorSkills.hopping_rating },
      { label: "Skipping", rating: data.locomotorSkills.skipping_rating },
    ], data.locomotorSkills.notes);
  }

  // Object Control
  if (data.objectControl) {
    drawAspectTable("C. Object Control", [
      { label: "Throwing", rating: data.objectControl.throwing_rating },
      { label: "Catching", rating: data.objectControl.catching_rating },
      { label: "Kicking", rating: data.objectControl.kicking_rating },
      { label: "Visual Motor Coordination", rating: data.objectControl.visual_motor_coordination_rating },
    ], data.objectControl.notes);
  }

  // Social & Emotional
  if (data.socialEmotional) {
    drawAspectTable("D. Social & Emotional", [
      { label: "Self-Awareness", rating: data.socialEmotional.self_awareness_rating },
      { label: "Self-Management/Regulation", rating: data.socialEmotional.self_management_regulation_rating },
      { label: "Social Awareness", rating: data.socialEmotional.social_awareness_rating },
      { label: "Relationship Skills", rating: data.socialEmotional.relationship_skills_rating },
    ], data.socialEmotional.notes);
  }

  // ========== PAGE 3: Development Feedback ==========
  pdf.addPage();
  y = margin;
  
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.text("Development Area Feedback", pageWidth / 2, y, { align: "center" });
  y += 15;
  
  pdf.setFontSize(11);
  pdf.setFont("helvetica", "normal");
  const feedbackLines = pdf.splitTextToSize(data.developmentFeedback, contentWidth);
  pdf.text(feedbackLines, margin, y);

  // ========== PAGE 4: Future Planning ==========
  pdf.addPage();
  y = margin;
  
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.text("Future Planning", pageWidth / 2, y, { align: "center" });
  y += 15;
  
  pdf.setFontSize(11);
  pdf.setFont("helvetica", "normal");
  const planningLines = pdf.splitTextToSize(data.futurePlanning, contentWidth);
  pdf.text(planningLines, margin, y);

  // Add page numbers
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: "center" });
  }

  // Download
  const fileName = `Progress_Report_${data.student.student_name.replace(/\s+/g, "_")}_${format(new Date(data.period.period_start_date), "yyyy-MM-dd")}.pdf`;
  pdf.save(fileName);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
