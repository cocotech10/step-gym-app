export interface ScheduleEntry {
  staff_id: string;
  staff_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: string | null;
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
  _staffId: string,
  _dayOfWeek: number,
  _selectedSlotStart: string,
  _selectedSlotEnd: string,
  _allEntries: ScheduleEntry[],
  _timeSlots: TimeSlot[],
  _currentCellStaffIds: string[],
  _classCategory: string | null
): boolean {
  return false;
}

