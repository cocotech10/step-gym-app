import jsPDF from "jspdf";

// Font cache to avoid re-loading
let fontsLoaded = false;
let fontCache: {
  regular: string | null;
  bold: string | null;
  thin: string | null;
} = {
  regular: null,
  bold: null,
  thin: null,
};

async function loadFontAsBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch font: ${url} (${response.status})`);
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

export async function loadCustomFonts(): Promise<void> {
  if (fontsLoaded) return;

  try {
    const [regular, bold, thin] = await Promise.all([
      loadFontAsBase64("/fonts/LTSaeada-Regular.otf"),
      loadFontAsBase64("/fonts/LTSaeada-Bold.otf"),
      loadFontAsBase64("/fonts/LTSaeada-Thin.otf"),
    ]);

    fontCache = { regular, bold, thin };
    fontsLoaded = true;
  } catch (error) {
    console.error("Failed to load custom fonts:", error);
    throw error;
  }
}

export function registerFontsWithPDF(pdf: jsPDF): void {
  if (!fontsLoaded || !fontCache.regular || !fontCache.bold || !fontCache.thin) {
    console.warn("Fonts not loaded, using default fonts");
    return;
  }

  try {
    // Use Identity-H encoding to avoid garbled glyph mapping.
    // Register Regular (weight 400)
    pdf.addFileToVFS("LTSaeada-Regular.otf", fontCache.regular);
    pdf.addFont("LTSaeada-Regular.otf", "LTSaeada", "normal", 400, "Identity-H");

    // Register Bold (weight 700)
    pdf.addFileToVFS("LTSaeada-Bold.otf", fontCache.bold);
    pdf.addFont("LTSaeada-Bold.otf", "LTSaeada", "normal", 700, "Identity-H");

    // Register Thin (weight 200)
    pdf.addFileToVFS("LTSaeada-Thin.otf", fontCache.thin);
    pdf.addFont("LTSaeada-Thin.otf", "LTSaeada", "normal", 200, "Identity-H");
  } catch (e) {
    console.warn("Custom font registration failed; falling back to default fonts.", e);
  }
}

export function setFont(pdf: jsPDF, style: "normal" | "bold" | "thin" = "normal"): void {
  try {
    if (style === "bold") {
      pdf.setFont("LTSaeada", "normal", 700);
      return;
    }
    if (style === "thin") {
      pdf.setFont("LTSaeada", "normal", 200);
      return;
    }
    pdf.setFont("LTSaeada", "normal", 400);
  } catch {
    // Fallback to helvetica if custom font fails
    pdf.setFont("helvetica", style === "bold" ? "bold" : "normal");
  }
}
