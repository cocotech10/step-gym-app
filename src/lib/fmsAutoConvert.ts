export interface StarThreshold {
  star: number;
  min: number | null;
  max: number | null;
}

export function parseStarThresholds(raw: unknown): StarThreshold[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const star = Number((item as StarThreshold).star);
      if (star < 1 || star > 5) return null;
      const minRaw = (item as StarThreshold).min;
      const maxRaw = (item as StarThreshold).max;
      const min = minRaw === null || minRaw === undefined ? null : Number(minRaw);
      const max = maxRaw === null || maxRaw === undefined ? null : Number(maxRaw);
      if (min !== null && Number.isNaN(min)) return null;
      if (max !== null && Number.isNaN(max)) return null;
      return { star, min, max } satisfies StarThreshold;
    })
    .filter((t): t is StarThreshold => t !== null)
    .sort((a, b) => a.star - b.star);
}

/** Convert a numeric score to a 1–5 star rating using configured thresholds. Returns 0 if no match. */
export function convertScoreToStars(score: number, thresholds: StarThreshold[]): number {
  if (Number.isNaN(score) || !thresholds.length) return 0;

  let matched = 0;
  for (const t of thresholds) {
    const { star, min, max } = t;
    if (min === null && max === null) continue;

    const lo = min ?? max!;
    const hi = max ?? min!;

    if (score >= lo && score <= hi) {
      matched = Math.max(matched, star);
    }
  }
  return matched;
}

export function formatThresholdRange(threshold: StarThreshold, unit: string): string {
  const { min, max } = threshold;
  if (min === null && max === null) return "—";
  if (min !== null && max !== null && min === max) {
    return `${min} ${unit}`.trim();
  }
  if (min !== null && max !== null) {
    return `${min} – ${max} ${unit}`.trim();
  }
  const value = min ?? max;
  return `${value} ${unit}`.trim();
}
