

# Plan: Implement LT Saeada Custom Fonts in Progress Report PDF

## Overview

This plan adds the LT Saeada custom font family to the progress report PDF while preserving all existing layout, spacing, and visual elements. The font files (Regular, Bold, Thin) will be converted to base64 and registered with jsPDF.

## Changes Summary

| File | Action |
|------|--------|
| `src/lib/fonts/LTSaeadaFonts.ts` | Create new file with base64-encoded fonts |
| `src/lib/generateProgressReportPDF.tsx` | Update to register and use custom fonts |

## Implementation Details

### Step 1: Create Font Module

Create a new file `src/lib/fonts/LTSaeadaFonts.ts` that exports the three font variants as base64 strings:

```text
src/lib/fonts/LTSaeadaFonts.ts
├── LTSaeadaRegular (base64 string)
├── LTSaeadaBold (base64 string)  
└── LTSaeadaThin (base64 string)
```

The font files will be converted from the uploaded `.otf` files to base64 format.

### Step 2: Register Fonts in PDF Generator

At the start of `generateProgressReportPDF()`, add font registration:

```text
1. Import font base64 strings
2. Add fonts to jsPDF virtual file system:
   - pdf.addFileToVFS("LTSaeada-Regular.otf", LTSaeadaRegular)
   - pdf.addFileToVFS("LTSaeada-Bold.otf", LTSaeadaBold)
   - pdf.addFileToVFS("LTSaeada-Thin.otf", LTSaeadaThin)
3. Register fonts with jsPDF:
   - pdf.addFont("LTSaeada-Regular.otf", "LTSaeada", "normal")
   - pdf.addFont("LTSaeada-Bold.otf", "LTSaeada", "bold")
   - pdf.addFont("LTSaeada-Thin.otf", "LTSaeada", "light")
```

### Step 3: Replace All Font Calls

Update all `pdf.setFont()` calls from `"helvetica"` to `"LTSaeada"`:

| Original | New |
|----------|-----|
| `pdf.setFont("helvetica", "bold")` | `pdf.setFont("LTSaeada", "bold")` |
| `pdf.setFont("helvetica", "normal")` | `pdf.setFont("LTSaeada", "normal")` |
| `pdf.setFont("helvetica", "italic")` | `pdf.setFont("LTSaeada", "light")` |

**Locations to update (17 occurrences):**
- Line 140: Header title (bold)
- Line 145: Period dates (normal)
- Line 166, 173: Photo placeholder text
- Line 179: Student name (bold)
- Line 185: Preferred name (italic -> light)
- Line 193, 216, 218: Info items (bold/normal)
- Line 283, 291, 300: Growth table (bold/normal)
- Line 341, 353, 379, 388, 398: Progress tables (bold/normal)
- Line 456, 461, 473, 478: Feedback sections (bold/normal)
- Line 487: Page numbers (normal)

## What Stays the Same

- All font sizes remain unchanged
- All text positions and alignments preserved
- All spacing and margins unchanged
- Star icon images continue to work as-is
- Table layouts remain identical
- Page structure and flow unchanged
- PDF upload to Supabase storage unchanged

## Technical Notes

- Uses `Identity-H` encoding for proper Unicode character support
- Font registration happens once at PDF creation before any text rendering
- The `"italic"` style maps to LTSaeada-Thin since the font family doesn't have a true italic variant

