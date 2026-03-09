

# Fix: Progress Report Not Showing Skill Data

## Problem
The report page (`CreateProgressReport.tsx`) fetches skill data from the **old legacy tables** (`student_progress_body_management`, `student_progress_locomotor_skills`, `student_progress_object_control`, `student_progress_social_emotional`), but evaluations are now saved to the **new generic table** (`student_progress_ratings`). This means the queries return empty/null results, so the Start Period and End Period columns show no data.

## Solution
Update the data fetching in `CreateProgressReport.tsx` to query from `student_progress_ratings` and `student_progress_category_notes`, then map the results back into the `ProgressSkillData` format that `ReportPreview` and `generateProgressReportPDF` expect.

## Changes

### 1. `src/pages/CreateProgressReport.tsx` — Replace skill data fetching logic

Replace the loop that queries 4 old tables per period with:
1. Query `student_progress_ratings` for each period (all ratings in one call)
2. Query `student_progress_category_notes` for each period (notes)
3. Map the flat `{ category_key, sub_aspect_key, rating }` rows into the `ProgressSkillData` structure expected by the report components

**Mapping logic:**
- `category_key: "body_management"` → `bodyManagement` field
- `sub_aspect_key: "balance_static"` → `balance_static_rating` property
- Pattern: `sub_aspect_key + "_rating"` = property name in `ProgressSkillData`

For notes: map `category_key` to the correct category's `notes` field.

### 2. Fallback for legacy data
Keep a fallback: if `student_progress_ratings` returns no data for a period, try the old tables. This ensures backward compatibility for evaluations created before the migration.

### Files to modify
- `src/pages/CreateProgressReport.tsx` — skill data fetching section (lines ~170-195)

No changes needed to `ReportPreview.tsx` or `generateProgressReportPDF.tsx` since the data shape stays the same.

