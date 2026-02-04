import jsPDF from "jspdf";

// Font file paths
const FONT_PATHS = {
  regular: "/fonts/LTSaeada-Regular.otf",
  bold: "/fonts/LTSaeada-Bold.otf",
  thin: "/fonts/LTSaeada-Thin.otf",
};

// Cache for loaded fonts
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
      const base64 = reader.result as string;
      // Remove the data URL prefix to get just the base64 string
      const base64Data = base64.split(",")[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function registerLTSaeadaFonts(pdf: jsPDF): Promise<void> {
  // Load fonts if not cached
  if (!fontsLoaded) {
    const [regular, bold, thin] = await Promise.all([
      loadFontAsBase64(FONT_PATHS.regular),
      loadFontAsBase64(FONT_PATHS.bold),
      loadFontAsBase64(FONT_PATHS.thin),
    ]);
    
    fontCache = { regular, bold, thin };
    fontsLoaded = true;
  }

  // Add fonts to jsPDF virtual file system
  if (fontCache.regular) {
    pdf.addFileToVFS("LTSaeada-Regular.otf", fontCache.regular);
  }
  if (fontCache.bold) {
    pdf.addFileToVFS("LTSaeada-Bold.otf", fontCache.bold);
  }
  if (fontCache.thin) {
    pdf.addFileToVFS("LTSaeada-Thin.otf", fontCache.thin);
  }

  // Register fonts with jsPDF
  pdf.addFont("LTSaeada-Regular.otf", "LTSaeada", "normal");
  pdf.addFont("LTSaeada-Bold.otf", "LTSaeada", "bold");
  pdf.addFont("LTSaeada-Thin.otf", "LTSaeada", "light");
}
