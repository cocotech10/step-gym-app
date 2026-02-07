
# Plan: Optimize Progress Report PDF Generation Speed

## Overview
The current report generation takes about a minute due to multiple bottlenecks. This plan will reduce generation time to approximately 5-15 seconds by implementing smarter resource loading and parallel operations.

---

## Performance Improvements

### 1. Load Only Required Background Images
Currently, all 8 background images (Baby, Toddler, Kids, Preteen - 2 each) are loaded upfront, even though only 2 are needed based on the student's room category.

**Change**: Pass the room category to `preloadAllResources()` and only load the specific backgrounds needed.

### 2. Eager Preloading on Page Load
Instead of waiting until the "Generate PDF" button is clicked, start preloading fonts, star icon, and the student-specific backgrounds as soon as the CreateProgressReport page loads.

**Change**: Add a `useEffect` hook that calls a new `preloadResourcesForStudent()` function when the student data is available.

### 3. Parallel Data Fetching
The current code fetches evaluation names in a sequential loop. This should be parallelized.

**Change**: Use `Promise.all()` for fetching evaluation names for all periods simultaneously.

### 4. Upload PDF in Background (Non-blocking)
The Supabase storage upload blocks the UI completion. The local download should happen immediately, and the upload can continue in the background.

**Change**: Trigger the local download first, then upload asynchronously without waiting.

### 5. Optimize Student Photo Loading
Add a smaller timeout and use a cached version if available.

**Change**: Reduce timeout from 3 seconds to 2 seconds, and use URL caching if the same photo was recently loaded.

---

## Technical Details

### File: `src/lib/generateProgressReportPDF.tsx`

1. **Modify `preloadAllResources()`** to accept an optional `roomCategory` parameter:
   - Only load the specific 2 background images for that category
   - Always load fonts and star icon

2. **Export a new function `preloadResourcesForStudent()`**:
   - Accepts `roomName: string | null`
   - Determines category and calls preload with the right parameter
   - Can be called early from the page component

3. **Modify `generateProgressReportPDF()`**:
   - Download PDF immediately with `pdf.save()`
   - Return a promise that resolves right after download
   - Run Supabase upload in the background (fire-and-forget with error logging)

### File: `src/pages/CreateProgressReport.tsx`

1. **Add eager preloading**:
   - Import `preloadResourcesForStudent` from the PDF library
   - Call it in a `useEffect` when `student` is loaded

2. **Parallelize evaluation name fetching**:
   - Replace the sequential `for` loop with `Promise.all()`

---

## Expected Results

| Step | Before | After |
|------|--------|-------|
| Background images | Load 8 images (~4 MB) | Load 2 images (~1 MB) |
| Resource loading | On generate click | On page load |
| Evaluation names | Sequential fetches | Parallel fetches |
| Storage upload | Blocks completion | Background (non-blocking) |
| **Total time** | ~60 seconds | ~5-15 seconds |

---

## Files to Modify
- `src/lib/generateProgressReportPDF.tsx`
- `src/pages/CreateProgressReport.tsx`
