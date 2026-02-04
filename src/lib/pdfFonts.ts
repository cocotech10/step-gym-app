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

  // Register Regular
  pdf.addFileToVFS("LTSaeada-Regular.otf", fontCache.regular);
  pdf.addFont("LTSaeada-Regular.otf", "LTSaeada", "normal");

  // Register Bold
  pdf.addFileToVFS("LTSaeada-Bold.otf", fontCache.bold);
  pdf.addFont("LTSaeada-Bold.otf", "LTSaeada", "bold");

  // Register Thin
  pdf.addFileToVFS("LTSaeada-Thin.otf", fontCache.thin);
  pdf.addFont("LTSaeada-Thin.otf", "LTSaeada", "thin");
}

export function setFont(pdf: jsPDF, style: "normal" | "bold" | "thin" = "normal"): void {
  try {
    pdf.setFont("LTSaeada", style);
  } catch {
    // Fallback to helvetica if custom font fails
    const helveticaStyle = style === "thin" ? "normal" : style;
    pdf.setFont("helvetica", helveticaStyle);
  }
}
