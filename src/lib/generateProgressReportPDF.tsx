import jsPDF from "jspdf";
import { format } from "date-fns";

import { id as idLocale } from "date-fns/locale";
import { calculateBMIPercentile, getBMICategoryFromPercentile } from "@/lib/bmiPercentile";

// Font cache - stores base64 data for reuse across PDF generations
let fontCache: {
  regular: string | null;
  bold: string | null;
  thin: string | null;
} = {
  regular: null,
  bold: null,
  thin: null,
};

// Pre-load all resources cache
let resourcesPreloaded = false;

async function loadFontAsBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch font: ${url}`);
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function loadFontsToCache(): Promise<boolean> {
  if (fontCache.regular && fontCache.bold && fontCache.thin) {
    return true;
  }
  
  try {
    const [regularFont, boldFont, thinFont] = await Promise.all([
      loadFontAsBase64("/fonts/LTSaeada-Regular.ttf"),
      loadFontAsBase64("/fonts/LTSaeada-Bold.ttf"),
      loadFontAsBase64("/fonts/LTSaeada-Thin.ttf"),
    ]);
    
    fontCache.regular = regularFont;
    fontCache.bold = boldFont;
    fontCache.thin = thinFont;
    return true;
  } catch (error) {
    console.error("Failed to load custom fonts, falling back to helvetica:", error);
    return false;
  }
}

function applyFontsToPdf(pdf: jsPDF): boolean {
  if (!fontCache.regular || !fontCache.bold || !fontCache.thin) {
    return false;
  }
  
  pdf.addFileToVFS("LTSaeada-Regular.ttf", fontCache.regular);
  pdf.addFileToVFS("LTSaeada-Bold.ttf", fontCache.bold);
  pdf.addFileToVFS("LTSaeada-Thin.ttf", fontCache.thin);
  
  pdf.addFont("LTSaeada-Regular.ttf", "LTSaeada", "normal");
  pdf.addFont("LTSaeada-Bold.ttf", "LTSaeada", "bold");
  pdf.addFont("LTSaeada-Thin.ttf", "LTSaeada", "thin");
  
  return true;
}

interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  photo_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  room?: {
    id: string;
    name: string;
  } | null;
}

interface ProgressPeriod {
  id: string;
  period_start_date: string;
  period_end_date: string;
  additional_notes?: string | null;
  evaluation_name?: string | null;
  evaluator_name?: string | null;
}

interface BodyMeasurement {
  height_cm: number | null;
  weight_kg: number | null;
  height_sitting_cm: number | null;
  arm_length_cm: number | null;
  measurement_date: string;
}

interface ProgressSkillData {
  balance_static_rating?: number;
  balance_dynamic_rating?: number;
  rolling_rating?: number;
  hanging_rating?: number;
  posture_rating?: number;
  running_rating?: number;
  jumping_rating?: number;
  hopping_rating?: number;
  skipping_rating?: number;
  throwing_rating?: number;
  catching_rating?: number;
  kicking_rating?: number;
  visual_motor_coordination_rating?: number;
  self_awareness_rating?: number;
  self_management_regulation_rating?: number;
  social_awareness_rating?: number;
  relationship_skills_rating?: number;
  notes?: string | null;
}

interface PeriodSkillData {
  periodId: string;
  periodStartDate: string;
  periodEndDate: string;
  periodCreatedAt: string;
  evaluationName: string | null;
  evaluatorName?: string | null;
  bodyManagement: ProgressSkillData | null;
  locomotorSkills: ProgressSkillData | null;
  objectControl: ProgressSkillData | null;
  socialEmotional: ProgressSkillData | null;
  categoryData?: Record<string, ProgressSkillData | null>;
}

export interface ReportCategoryDef {
  key: string;
  label: string;
  items: { label: string; field: string }[];
}

interface ReportData {
  student: Student;
  periods: ProgressPeriod[];
  allPeriodSkillData: PeriodSkillData[];
  measurement: BodyMeasurement | null;
  allMeasurements: BodyMeasurement[];
  attendanceRate: number;
  developmentFeedback: string;
  futurePlanning: string;
  /** Optional FMS-driven category definitions; falls back to legacy hardcoded categories if omitted */
  categories?: ReportCategoryDef[];
}

// Cache for the star image
let starImageBase64: string | null = null;

// Cache for background images
let babyBgPage1Base64: string | null = null;
let babyBgPage2Base64: string | null = null;
let toddlerBgPage1Base64: string | null = null;
let toddlerBgPage2Base64: string | null = null;
let kidsBgPage1Base64: string | null = null;
let kidsBgPage2Base64: string | null = null;
let preteenBgPage1Base64: string | null = null;
let preteenBgPage2Base64: string | null = null;

async function loadStarImage(): Promise<string> {
  if (starImageBase64) return starImageBase64;
  
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        starImageBase64 = canvas.toDataURL("image/png");
        resolve(starImageBase64);
      } else {
        reject(new Error("Could not get canvas context"));
      }
    };
    img.onerror = reject;
    img.src = "/images/star-icon.png";
  });
}

const loadBgImage = (src: string, timeout = 5000): Promise<string> => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout loading image: ${src}`));
    }, timeout);
    
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearTimeout(timer);
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        reject(new Error("Could not get canvas context"));
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });
};

async function loadBabyBackgrounds(): Promise<{ page1: string; page2: string } | null> {
  try {
    if (babyBgPage1Base64 && babyBgPage2Base64) {
      return { page1: babyBgPage1Base64, page2: babyBgPage2Base64 };
    }
    
    const [page1, page2] = await Promise.all([
      loadBgImage("/images/baby-bg-page1.png"),
      loadBgImage("/images/baby-bg-page2.png"),
    ]);
    
    babyBgPage1Base64 = page1;
    babyBgPage2Base64 = page2;
    
    return { page1, page2 };
  } catch (error) {
    console.error("Failed to load baby backgrounds:", error);
    return null;
  }
}

async function loadToddlerBackgrounds(): Promise<{ page1: string; page2: string } | null> {
  try {
    if (toddlerBgPage1Base64 && toddlerBgPage2Base64) {
      return { page1: toddlerBgPage1Base64, page2: toddlerBgPage2Base64 };
    }
    
    const [page1, page2] = await Promise.all([
      loadBgImage("/images/toddler-bg-page1.png"),
      loadBgImage("/images/toddler-bg-page2.png"),
    ]);
    
    toddlerBgPage1Base64 = page1;
    toddlerBgPage2Base64 = page2;
    
    return { page1, page2 };
  } catch (error) {
    console.error("Failed to load toddler backgrounds:", error);
    return null;
  }
}

async function loadKidsBackgrounds(): Promise<{ page1: string; page2: string } | null> {
  try {
    if (kidsBgPage1Base64 && kidsBgPage2Base64) {
      return { page1: kidsBgPage1Base64, page2: kidsBgPage2Base64 };
    }
    
    const [page1, page2] = await Promise.all([
      loadBgImage("/images/kids-bg-page1.png"),
      loadBgImage("/images/kids-bg-page2.png"),
    ]);
    
    kidsBgPage1Base64 = page1;
    kidsBgPage2Base64 = page2;
    
    return { page1, page2 };
  } catch (error) {
    console.error("Failed to load kids backgrounds:", error);
    return null;
  }
}

async function loadPreteenBackgrounds(): Promise<{ page1: string; page2: string } | null> {
  try {
    if (preteenBgPage1Base64 && preteenBgPage2Base64) {
      return { page1: preteenBgPage1Base64, page2: preteenBgPage2Base64 };
    }
    
    const [page1, page2] = await Promise.all([
      loadBgImage("/images/preteen-bg-page1.png"),
      loadBgImage("/images/preteen-bg-page2.png"),
    ]);
    
    preteenBgPage1Base64 = page1;
    preteenBgPage2Base64 = page2;
    
    return { page1, page2 };
  } catch (error) {
    console.error("Failed to load preteen backgrounds:", error);
    return null;
  }
}

type RoomCategory = "baby" | "toddler" | "kids" | "preteen" | "private" | null;

// Determine room category from room name
function getRoomCategory(roomName: string | null | undefined): RoomCategory {
  if (!roomName) return null;
  const upper = roomName.toUpperCase();
  if (upper.startsWith("BABY ")) return "baby";
  if (upper.startsWith("TODDLER ")) return "toddler";
  if (upper.startsWith("KIDS ")) return "kids";
  if (upper.startsWith("PRETEEN ")) return "preteen";
  if (upper.startsWith("PRIVATE ")) return "private";
  return null;
}

// Pre-load static resources (fonts, star image, and specific background based on category)
async function preloadAllResources(category?: RoomCategory): Promise<void> {
  try {
    const baseLoads: Promise<unknown>[] = [
      loadFontsToCache(),
      loadStarImage(),
    ];
    
    // Only load the specific background images needed
    // PRIVATE reuses the Baby template/background
    if (category === "baby" || category === "private") {
      baseLoads.push(loadBabyBackgrounds().catch(() => null));
    } else if (category === "toddler") {
      baseLoads.push(loadToddlerBackgrounds().catch(() => null));
    } else if (category === "kids") {
      baseLoads.push(loadKidsBackgrounds().catch(() => null));
    } else if (category === "preteen") {
      baseLoads.push(loadPreteenBackgrounds().catch(() => null));
    }
    
    await Promise.all(baseLoads);
    resourcesPreloaded = true;
  } catch (error) {
    console.error("Failed to preload some resources:", error);
  }
}

// Export for eager preloading from page components
export async function preloadResourcesForStudent(roomName: string | null | undefined): Promise<void> {
  const category = getRoomCategory(roomName);
  await preloadAllResources(category);
}

// Photo cache for same-session reuse
const photoCache: Record<string, string> = {};

// Fast image loader with timeout and caching
async function loadImage(url: string, timeout = 2000): Promise<string> {
  // Check cache first
  if (photoCache[url]) {
    return photoCache[url];
  }
  
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Image load timeout"));
    }, timeout);
    
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearTimeout(timer);
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        photoCache[url] = dataUrl; // Cache for reuse
        resolve(dataUrl);
      } else {
        reject(new Error("Could not get canvas context"));
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Image load failed"));
    };
    img.src = url;
  });
}

function drawStarRating(pdf: jsPDF, rating: number, x: number, y: number, starBase64: string): void {
  if (rating === 0) {
    pdf.setFontSize(10);
    pdf.text("-", x, y);
    return;
  }
  
  const starCount = Math.min(Math.max(rating, 1), 5);
  const starSize = 3.5;
  const spacing = 0.5;
  
  for (let i = 0; i < starCount; i++) {
    pdf.addImage(starBase64, "PNG", x + i * (starSize + spacing), y - starSize + 0.5, starSize, starSize);
  }
}

function getFieldValue(data: ProgressSkillData | null, fieldName: string): number {
  if (!data) return 0;
  return (data as Record<string, number | string | null | undefined>)[fieldName] as number || 0;
}

export async function generateProgressReportPDF(data: ReportData): Promise<void> {
  // Pre-load resources for this specific student's room category
  const category = getRoomCategory(data.student.room?.name);
  await preloadAllResources(category);
  
  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;
  const topMargin = 55; // Extra top margin to push content lower
  const contentWidth = pageWidth - margin * 2;
  
  // Apply fonts to PDF (already cached from preload)
  const fontsLoaded = applyFontsToPdf(pdf);
  const fontFamily = fontsLoaded ? "LTSaeada" : "helvetica";
  
  // Get star image from cache
  const starBase64 = starImageBase64 || await loadStarImage();
  
  // Get background from cache (already preloaded)
  const roomName = data.student.room?.name || "";
  const isBabyCategory = roomName.startsWith("BABY ");
  const isPrivateCategory = roomName.startsWith("PRIVATE ");
  const isToddlerCategory = roomName.startsWith("TODDLER ");
  const isKidsCategory = roomName.startsWith("KIDS ");
  const isPreteenCategory = roomName.startsWith("PRETEEN ");
  let categoryBackgrounds: { page1: string; page2: string } | null = null;
  
  // PRIVATE reuses the Baby template/background
  if (isBabyCategory || isPrivateCategory) {
    categoryBackgrounds = babyBgPage1Base64 && babyBgPage2Base64 
      ? { page1: babyBgPage1Base64, page2: babyBgPage2Base64 }
      : null;
  } else if (isToddlerCategory) {
    categoryBackgrounds = toddlerBgPage1Base64 && toddlerBgPage2Base64
      ? { page1: toddlerBgPage1Base64, page2: toddlerBgPage2Base64 }
      : null;
  } else if (isKidsCategory) {
    categoryBackgrounds = kidsBgPage1Base64 && kidsBgPage2Base64
      ? { page1: kidsBgPage1Base64, page2: kidsBgPage2Base64 }
      : null;
  } else if (isPreteenCategory) {
    categoryBackgrounds = preteenBgPage1Base64 && preteenBgPage2Base64
      ? { page1: preteenBgPage1Base64, page2: preteenBgPage2Base64 }
      : null;
  }
  
  // Helper function to add background to current page
  const addBackground = (pageNum: number) => {
    if (!categoryBackgrounds) return;
    
    const bgImage = pageNum === 1 ? categoryBackgrounds.page1 : categoryBackgrounds.page2;
    pdf.addImage(bgImage, "PNG", 0, 0, pageWidth, pageHeight);
  };
  
  const firstPeriod = data.periods[0];
  const lastPeriod = data.periods[data.periods.length - 1];
  const periodDates = `${format(new Date(firstPeriod.period_start_date), "d MMMM yyyy", { locale: idLocale })} - ${format(new Date(lastPeriod.period_end_date), "d MMMM yyyy", { locale: idLocale })}`;

  // ========== PAGE 1: Student Info ==========
  addBackground(1);
  let y = topMargin;
  
  // Header
  pdf.setFontSize(24);
  pdf.setFont(fontFamily, "bold");
  pdf.text("Student Progress Report", pageWidth / 2, y, { align: "center" });
  y += 15;
  
  pdf.setFontSize(12);
  pdf.setFont(fontFamily, "normal");
  pdf.text(periodDates, pageWidth / 2, y, { align: "center" });
  y += 6;
  pdf.setFontSize(10);
  pdf.text(`Based on ${data.periods.length} evaluations`, pageWidth / 2, y, { align: "center" });
  y += 15;

  // Student photo placeholder
  const photoSize = 50;
  const photoX = pageWidth / 2 - photoSize / 2;
  
  if (data.student.photo_url) {
    try {
      const imgBase64 = await loadImage(data.student.photo_url);
      pdf.addImage(imgBase64, "JPEG", photoX, y, photoSize, photoSize);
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
  pdf.setFont(fontFamily, "bold");
  pdf.text(data.student.student_name, pageWidth / 2, y, { align: "center" });
  y += 8;
  
  if (data.student.preferred_name) {
    pdf.setFontSize(12);
    pdf.setFont(fontFamily, "normal");
    pdf.text(`"${data.student.preferred_name}"`, pageWidth / 2, y, { align: "center" });
    y += 8;
  }
  y += 10;

  // Info cards
  pdf.setFontSize(11);
  pdf.setFont(fontFamily, "normal");
  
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
  const rightOffset = 15; // Shift all info items to the right
  infoItems.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = margin + rightOffset + col * colWidth;
    const itemY = y + row * 12;
    
    pdf.setFont(fontFamily, "bold");
    pdf.text(`${item.label}:`, x, itemY);
    pdf.setFont(fontFamily, "normal");
    pdf.text(item.value, x + 40, itemY);
  });
  
  y += Math.ceil(infoItems.length / 2) * 12 + 6;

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
    
    const firstBMI = calculateBMI(first.height_cm, first.weight_kg);
    const latestBMI = calculateBMI(latest.height_cm, latest.weight_kg);
    
    // Calculate BMI percentile for latest measurement
    const latestBMIPercentileData = calculateBMIPercentile(
      latest.height_cm,
      latest.weight_kg,
      data.student.date_of_birth,
      latest.measurement_date,
      data.student.gender
    );
    
    // Format BMI result: "0.7th (Underweight)" or just category if no percentile
    const formatBMIResult = (): string => {
      if (latestBMIPercentileData && latestBMIPercentileData.percentile !== null) {
        const percentileStr = latestBMIPercentileData.percentile.toFixed(1).replace('.', ',');
        return `${percentileStr}th (${latestBMIPercentileData.category})`;
      }
      // Fallback to adult BMI category if no percentile available
      if (latestBMI === null) return "N/A";
      if (latestBMI < 18.5) return "Underweight";
      if (latestBMI < 25) return "Normal weight";
      if (latestBMI < 30) return "Overweight";
      return "Obese";
    };
    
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
        progress: formatBMIResult(),
        isBMI: true
      },
    ];
    
    const tableLeft = margin + rightOffset; // Align with info section
    const tableWidth = contentWidth - rightOffset * 2; // Apply same offset to right side
    
    pdf.setFontSize(14);
    pdf.setFont(fontFamily, "bold");
    pdf.text("Growth Development", tableLeft, y);
    y += 5;
    
    // Table header
    pdf.setFontSize(10);
    pdf.setFont(fontFamily, "bold");
    const colW = tableWidth / 4;
    pdf.text("Metric", tableLeft + 5, y + 5.5);
    pdf.text("First", tableLeft + colW + 5, y + 5.5);
    pdf.text("Latest", tableLeft + colW * 2 + 5, y + 5.5);
    pdf.text("Result", tableLeft + colW * 3 + 5, y + 5.5);
    y += 8;
    
    // Draw line below header
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.5);
    pdf.line(tableLeft, y, tableLeft + tableWidth, y);
    
    // Table rows
    pdf.setFont(fontFamily, "normal");
    growthData.forEach((row) => {
      pdf.text(row.metric, tableLeft + 5, y + 5.5);
      pdf.text(row.first, tableLeft + colW + 5, y + 5.5);
      pdf.text(row.latest, tableLeft + colW * 2 + 5, y + 5.5);
      
      // Color the progress based on positive/negative or BMI category
      if (row.isBMI) {
        if (row.progress.includes("Healthy Weight") || row.progress === "Normal weight") {
          pdf.setTextColor(34, 139, 34);
        } else if (row.progress.includes("Underweight") || row.progress === "Underweight") {
          pdf.setTextColor(100, 100, 100);
        } else {
          pdf.setTextColor(220, 53, 69);
        }
      } else {
        const isPositive = row.progress.startsWith("+");
        const isNegative = row.progress.startsWith("-");
        if (isPositive) {
          pdf.setTextColor(34, 139, 34);
        } else if (isNegative) {
          pdf.setTextColor(220, 53, 69);
        }
      }
      pdf.text(row.progress, tableLeft + colW * 3 + 5, y + 5.5);
      pdf.setTextColor(0, 0, 0);
      y += 8;
      
      // Draw line below each row
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.2);
      pdf.line(tableLeft, y, tableLeft + tableWidth, y);
    });
    
    y += 10;
  }

  // ========== PAGE 2: Aspects Table with Start/End Period Comparison ==========
  pdf.addPage();
  addBackground(2);
  y = topMargin;
  
  pdf.setFontSize(18);
  pdf.setFont(fontFamily, "bold");
  pdf.text("Progress Evaluation", pageWidth / 2, y, { align: "center" });
  y += 10;
  
  // Show dates at the top once
  const firstSkillData = data.allPeriodSkillData[0];
  const lastSkillData = data.allPeriodSkillData[data.allPeriodSkillData.length - 1];
  
  const startDateLabel = format(new Date(firstSkillData?.periodStartDate), "d MMM yyyy", { locale: idLocale });
  const endDateLabel = format(new Date(lastSkillData?.periodStartDate), "d MMM yyyy", { locale: idLocale });
  
  pdf.setFontSize(10);
  pdf.setFont(fontFamily, "normal");
  pdf.text(`Start Period: ${startDateLabel}`, pageWidth / 4, y, { align: "center" });
  pdf.text(`End Period: ${endDateLabel}`, (pageWidth / 4) * 3, y, { align: "center" });
  y += 12;

  const LEGACY_CATEGORY_KEY_MAP: Record<string, "bodyManagement" | "locomotorSkills" | "objectControl" | "socialEmotional"> = {
    body_management: "bodyManagement",
    locomotor_skills: "locomotorSkills",
    object_control: "objectControl",
    social_emotional: "socialEmotional",
  };

  const getCategoryDataForKey = (period: PeriodSkillData | undefined, categoryKey: string): ProgressSkillData | null => {
    if (!period) return null;
    if (period.categoryData && period.categoryData[categoryKey] !== undefined) {
      return period.categoryData[categoryKey];
    }
    const legacy = LEGACY_CATEGORY_KEY_MAP[categoryKey];
    if (legacy) return period[legacy];
    return null;
  };

  const drawComparisonTable = (
    title: string,
    items: { label: string; field: string }[],
    categoryKey: string
  ) => {
    // Filter items that have at least one rating
    const ratedItems = items.filter(item => {
      const startRating = getFieldValue(getCategoryDataForKey(firstSkillData, categoryKey), item.field);
      const endRating = getFieldValue(getCategoryDataForKey(lastSkillData, categoryKey), item.field);
      return startRating > 0 || endRating > 0;
    });

    if (ratedItems.length === 0) return;

    // Check if we need a new page
    const tableHeight = 14 + ratedItems.length * 8;
    if (y + tableHeight > pageHeight - margin) {
      pdf.addPage();
      addBackground(pdf.getNumberOfPages());
      y = topMargin;
    }
    
    pdf.setFontSize(12);
    pdf.setFont(fontFamily, "bold");
    pdf.text(title, margin, y);
    y += 6;
    
    // Table header
    pdf.setFillColor(240, 240, 240);
    pdf.rect(margin, y, contentWidth, 8, "F");
    pdf.setFontSize(9);
    pdf.setFont(fontFamily, "bold");
    const col1W = contentWidth * 0.4;
    const col2W = contentWidth * 0.3;
    const col3W = contentWidth * 0.3;
    pdf.text("Sub-Aspect", margin + 5, y + 5.5);
    pdf.text("Start Period", margin + col1W + 5, y + 5.5);
    pdf.text("End Period", margin + col1W + col2W + 5, y + 5.5);
    y += 8;
    
    // Table rows (no period labels row)
    pdf.setFont(fontFamily, "normal");
    pdf.setFontSize(10);
    ratedItems.forEach((item, idx) => {
      if (idx % 2 === 1) {
        pdf.setFillColor(250, 250, 250);
        pdf.rect(margin, y, contentWidth, 8, "F");
      }
      
      const startRating = getFieldValue(getCategoryDataForKey(firstSkillData, categoryKey), item.field);
      const endRating = getFieldValue(getCategoryDataForKey(lastSkillData, categoryKey), item.field);
      
      pdf.text(item.label, margin + 5, y + 5.5);
      drawStarRating(pdf, startRating, margin + col1W + 5, y + 5.5, starBase64);
      drawStarRating(pdf, endRating, margin + col1W + col2W + 5, y + 5.5, starBase64);
      y += 8;
    });
    
    y += 8;
  };

  // Use FMS-driven categories if provided; otherwise fall back to legacy hardcoded categories
  const reportCategories: ReportCategoryDef[] =
    data.categories && data.categories.length > 0
      ? data.categories
      : [
          {
            key: "body_management",
            label: "Body Management",
            items: [
              { label: "Balance Static", field: "balance_static_rating" },
              { label: "Balance Dynamic", field: "balance_dynamic_rating" },
              { label: "Rolling", field: "rolling_rating" },
              { label: "Hanging", field: "hanging_rating" },
              { label: "Posture", field: "posture_rating" },
            ],
          },
          {
            key: "locomotor_skills",
            label: "Locomotor Skills",
            items: [
              { label: "Running", field: "running_rating" },
              { label: "Jumping", field: "jumping_rating" },
              { label: "Hopping", field: "hopping_rating" },
              { label: "Skipping", field: "skipping_rating" },
            ],
          },
          {
            key: "object_control",
            label: "Object Control",
            items: [
              { label: "Throwing", field: "throwing_rating" },
              { label: "Catching", field: "catching_rating" },
              { label: "Kicking", field: "kicking_rating" },
              { label: "Visual Motor Coordination", field: "visual_motor_coordination_rating" },
            ],
          },
          {
            key: "social_emotional",
            label: "Social & Emotional",
            items: [
              { label: "Self-Awareness", field: "self_awareness_rating" },
              { label: "Self-Management/Regulation", field: "self_management_regulation_rating" },
              { label: "Social Awareness", field: "social_awareness_rating" },
              { label: "Relationship Skills", field: "relationship_skills_rating" },
            ],
          },
        ];

  reportCategories.forEach((cat, idx) => {
    drawComparisonTable(`${String.fromCharCode(65 + idx)}. ${cat.label}`, cat.items, cat.key);
  });

  // ========== Per-Evaluation Additional Notes ==========
  const periodsWithNotes = data.periods.filter((p) => p.additional_notes && p.additional_notes.trim());
  if (periodsWithNotes.length > 0) {
    pdf.addPage();
    addBackground(pdf.getNumberOfPages());
    y = topMargin;

    const notesMarginEarly = margin + rightOffset;
    const notesWidthEarly = contentWidth - rightOffset * 2;

    pdf.setFontSize(18);
    pdf.setFont(fontFamily, "bold");
    pdf.text("Additional Notes per Evaluation", pageWidth / 2, y, { align: "center" });
    y += 12;

    for (const p of periodsWithNotes) {
      if (y > pageHeight - 40) {
        pdf.addPage();
        addBackground(pdf.getNumberOfPages());
        y = topMargin;
      }
      pdf.setFontSize(11);
      pdf.setFont(fontFamily, "bold");
      const heading = p.evaluation_name || format(new Date(p.period_start_date), "d MMMM yyyy");
      const headingText = p.evaluator_name ? `${heading}  ·  ${p.evaluator_name}` : heading;
      pdf.text(headingText, notesMarginEarly, y);
      y += 6;

      pdf.setFontSize(10);
      pdf.setFont(fontFamily, "normal");
      const noteLines = pdf.splitTextToSize(p.additional_notes!, notesWidthEarly);
      pdf.text(noteLines, notesMarginEarly, y);
      y += noteLines.length * 5 + 6;
    }
  }

  // ========== PAGE 3: Development Feedback & Future Planning ==========
  pdf.addPage();
  addBackground(3);
  y = topMargin;
  
  // Center the notes content with symmetric margins
  const notesMargin = margin + rightOffset;
  const notesWidth = contentWidth - rightOffset * 2;
  
  pdf.setFontSize(18);
  pdf.setFont(fontFamily, "bold");
  pdf.text("Development Area Feedback", pageWidth / 2, y, { align: "center" });
  y += 12;
  
  pdf.setFontSize(11);
  pdf.setFont(fontFamily, "normal");
  const feedbackLines = pdf.splitTextToSize(data.developmentFeedback, notesWidth);
  pdf.text(feedbackLines, notesMargin, y);
  y += feedbackLines.length * 5 + 5;
  
  // Check if we need a new page for Future Planning
  if (y > pageHeight - 60) {
    pdf.addPage();
    addBackground(pdf.getNumberOfPages());
    y = topMargin;
  }
  
  pdf.setFontSize(18);
  pdf.setFont(fontFamily, "bold");
  pdf.text("Future Planning", pageWidth / 2, y, { align: "center" });
  y += 12;
  
  pdf.setFontSize(11);
  pdf.setFont(fontFamily, "normal");
  const planningLines = pdf.splitTextToSize(data.futurePlanning, notesWidth);
  pdf.text(planningLines, notesMargin, y);


  // Generate file name and download locally
  const timestamp = Date.now();
  const fileName = `Progress_Report_${data.student.student_name.replace(/\s+/g, "_")}_${format(new Date(firstPeriod.period_start_date), "yyyy-MM-dd")}_${timestamp}.pdf`;

  pdf.save(fileName);
}
