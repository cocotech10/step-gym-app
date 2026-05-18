export interface WeekInfo {
  num: number;
  start: Date;
  end: Date;
}

const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/**
 * Returns the weeks (Mon-Sat) of a given month/year. A week is included
 * whenever any of its days falls inside the month. Weeks are numbered 1..N.
 */
export function getWeeksOfMonth(month: number, year: number): WeekInfo[] {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const dow = firstDay.getDay(); // 0=Sun..6=Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  const start = new Date(year, month - 1, 1 + offsetToMon);
  const weeks: WeekInfo[] = [];
  const cursor = new Date(start);
  let n = 1;
  while (cursor <= lastDay) {
    const end = new Date(cursor);
    end.setDate(end.getDate() + 5);
    weeks.push({ num: n, start: new Date(cursor), end });
    cursor.setDate(cursor.getDate() + 7);
    n++;
    if (n > 6) break;
  }
  return weeks;
}

export function formatWeekRange(w: WeekInfo): string {
  const a = `${MONTH_SHORT[w.start.getMonth()]} ${w.start.getDate()}`;
  const b = w.end.getMonth() === w.start.getMonth()
    ? `${w.end.getDate()}`
    : `${MONTH_SHORT[w.end.getMonth()]} ${w.end.getDate()}`;
  return `${a}–${b}`;
}

/**
 * Returns the week number (1..N) that contains today, or 1 if today is not in the month.
 */
export function getCurrentWeekOfMonth(month: number, year: number): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weeks = getWeeksOfMonth(month, year);
  for (const w of weeks) {
    const end = new Date(w.end);
    end.setHours(23, 59, 59, 999);
    if (today >= w.start && today <= end) return w.num;
  }
  return 1;
}
