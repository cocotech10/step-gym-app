export interface ScheduleEntry {
  staff_id: string;
  staff_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: string;
}

export interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  sort_order: number;
}

export const RATIO_CONFIG: Record<string, { min: number; max: number } | null> = {
  TODDLER: { min: 2, max: 3 },
  KIDS: { min: 4, max: 4 },
  PRETEEN: { min: 4, max: 4 },
  BABY: null,
  PRIVATE: null,
};

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function checkConsecutiveHours(
  staffId: string,
  dayOfWeek: number,
  selectedSlotStart: string,
  selectedSlotEnd: string,
  allEntries: ScheduleEntry[],
  _timeSlots: TimeSlot[],
  _currentCellStaffIds: string[],
  _classCategory: string
): boolean {
  const staffDayEntries = allEntries.filter(
    (e) => e.staff_id === staffId && e.day_of_week === dayOfWeek
  );

  const workingSlots = new Set<string>();
  staffDayEntries.forEach((e) => workingSlots.add(`${e.start_time}-${e.end_time}`));
  workingSlots.add(`${selectedSlotStart}-${selectedSlotEnd}`);

  const ranges = Array.from(workingSlots)
    .map((s) => {
      const [start, end] = s.split("-");
      return { start: timeToMinutes(start), end: timeToMinutes(end) };
    })
    .sort((a, b) => a.start - b.start);

  const merged: { start: number; end: number }[] = [];
  for (const r of ranges) {
    if (merged.length > 0 && r.start <= merged[merged.length - 1].end) {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  return merged.some((r) => r.end - r.start > 120);
}
