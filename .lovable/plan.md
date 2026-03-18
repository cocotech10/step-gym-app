

# Infinite Scroll Pagination for Progress Evaluations

## Approach
Implement infinite scroll (auto-load on scroll to bottom) with batches of 20 evaluations, using `IntersectionObserver` to detect when the user reaches the end of the list.

## Changes

### `src/pages/Progress.tsx`

1. **Add pagination state**: `page` (current offset), `hasMore` (whether more data exists), `loadingMore` (loading next batch indicator)

2. **Refactor `fetchEvaluations`** to accept `offset` and `limit` params:
   - Use `.range(offset, offset + limit - 1)` on the Supabase query
   - On initial load (`offset === 0`): replace evaluations state
   - On subsequent loads: append to existing evaluations
   - Set `hasMore = false` when returned data length < batch size
   - Fetch students for the new batch only, merge into existing `evaluationStudents` map

3. **Add sentinel element + IntersectionObserver**:
   - Place a `<div ref={sentinelRef} />` after the evaluation cards list
   - Use `useEffect` with `IntersectionObserver` to call `fetchMore()` when sentinel is visible and `hasMore && !loadingMore`
   - Show a small spinner when `loadingMore` is true

4. **Search behavior**: When search query is active, filter client-side from all loaded evaluations (current behavior). Since not all data may be loaded, add a note or keep filtering what's available. Alternatively, when searching, do a server-side search that fetches all matching results.

**Search consideration**: For search, switch to server-side filtering with `.ilike("name", `%${query}%`)` when a search query is present, fetching all matches at once (no pagination during search). When search is cleared, return to paginated mode.

5. **After delete**: Remove the deleted evaluation from local state instead of refetching everything.

### Batch size
- `PAGE_SIZE = 20`

### No new files or dependencies needed
Uses native `IntersectionObserver` API.

