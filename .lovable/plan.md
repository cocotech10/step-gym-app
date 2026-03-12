

# Fix: Slow Loading on Progress Evaluations Page

## Problem
The page makes **N+1 queries** — one query to fetch all evaluations, then a **separate query per evaluation** to fetch its students. With many evaluations, this creates dozens of sequential network requests.

## Solution
Replace the N+1 loop with a **single query** that fetches all evaluation-students at once, then group them client-side by `progress_evaluation_id`.

## Changes

### `src/pages/Progress.tsx` — Replace `fetchEvaluations` logic

**Before** (lines 67-85): Loop through each evaluation and make individual query.

**After**: 
1. Fetch all evaluations in one query (already done)
2. Fetch **all** `progress_evaluation_students` in a single query using `.in("progress_evaluation_id", evaluationIds)` with the joined student data
3. Group results by `progress_evaluation_id` client-side into the `studentsMap`

```typescript
// Single query for ALL evaluation students
const evaluationIds = data.map(e => e.id);
const { data: allStudents } = await supabase
  .from("progress_evaluation_students")
  .select(`
    id,
    student_id,
    progress_evaluation_id,
    student:students(id, student_name, preferred_name, photo_url)
  `)
  .in("progress_evaluation_id", evaluationIds);

// Group by evaluation
const studentsMap: Record<string, EvaluationStudent[]> = {};
for (const s of (allStudents || [])) {
  const evalId = s.progress_evaluation_id;
  if (!studentsMap[evalId]) studentsMap[evalId] = [];
  studentsMap[evalId].push(s);
}
```

This reduces N+1 queries to exactly **2 queries** total, regardless of how many evaluations exist.

**Note**: If there are more than 1000 evaluation-student records, we may need to batch the `.in()` filter, but this is unlikely to be an issue for typical usage.

