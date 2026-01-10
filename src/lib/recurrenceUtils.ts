import { addDays, addWeeks, addMonths, addYears, getDay, isBefore, isEqual, format } from "date-fns";
import { RecurrenceConfig, CustomRecurrence } from "@/components/schedule/RecurrenceSelector";

const MAX_OCCURRENCES = 52; // Default max for "never" ending recurrence (1 year of weekly lessons)

export function generateRecurringDates(
  startDate: Date,
  recurrence: RecurrenceConfig
): string[] {
  const dates: string[] = [];
  
  if (recurrence.type === "none") {
    dates.push(format(startDate, "yyyy-MM-dd"));
    return dates;
  }

  const dayOfWeek = getDay(startDate);
  const weekOfMonth = Math.ceil(startDate.getDate() / 7);

  switch (recurrence.type) {
    case "daily":
      return generateDailyDates(startDate, MAX_OCCURRENCES);
    
    case "weekly":
      return generateWeeklyDates(startDate, [dayOfWeek], 1, MAX_OCCURRENCES);
    
    case "monthly":
      return generateMonthlyDates(startDate, dayOfWeek, weekOfMonth, MAX_OCCURRENCES);
    
    case "annually":
      return generateAnnualDates(startDate, 5); // 5 years ahead
    
    case "weekdays":
      return generateWeeklyDates(startDate, [1, 2, 3, 4, 5], 1, MAX_OCCURRENCES);
    
    case "custom":
      if (recurrence.custom) {
        return generateCustomDates(startDate, recurrence.custom);
      }
      break;
  }

  // Fallback: single date
  dates.push(format(startDate, "yyyy-MM-dd"));
  return dates;
}

function generateDailyDates(startDate: Date, maxOccurrences: number): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  
  for (let i = 0; i < maxOccurrences; i++) {
    dates.push(format(currentDate, "yyyy-MM-dd"));
    currentDate = addDays(currentDate, 1);
  }
  
  return dates;
}

function generateWeeklyDates(
  startDate: Date,
  weekDays: number[],
  interval: number,
  maxOccurrences: number
): string[] {
  const dates: string[] = [];
  let currentWeekStart = startDate;
  let occurrenceCount = 0;
  
  // Sort weekDays to ensure consistent ordering
  const sortedWeekDays = [...weekDays].sort((a, b) => a - b);
  
  while (occurrenceCount < maxOccurrences) {
    for (const targetDay of sortedWeekDays) {
      if (occurrenceCount >= maxOccurrences) break;
      
      // Calculate the date for this day of the week
      const currentDayOfWeek = getDay(currentWeekStart);
      let daysToAdd = targetDay - currentDayOfWeek;
      
      // For the first week, only include days on or after startDate
      if (dates.length === 0 && daysToAdd < 0) {
        continue;
      }
      
      const targetDate = addDays(currentWeekStart, daysToAdd);
      
      // Only add if on or after start date
      if (isBefore(startDate, targetDate) || isEqual(startDate, targetDate)) {
        dates.push(format(targetDate, "yyyy-MM-dd"));
        occurrenceCount++;
      }
    }
    
    // Move to next interval week
    currentWeekStart = addWeeks(currentWeekStart, interval);
  }
  
  return dates;
}

function generateMonthlyDates(
  startDate: Date,
  dayOfWeek: number,
  weekOfMonth: number,
  maxOccurrences: number
): string[] {
  const dates: string[] = [];
  let currentMonth = startDate;
  
  for (let i = 0; i < maxOccurrences; i++) {
    const targetDate = getNthDayOfMonth(currentMonth, dayOfWeek, weekOfMonth);
    if (targetDate && (isBefore(startDate, targetDate) || isEqual(startDate, targetDate))) {
      dates.push(format(targetDate, "yyyy-MM-dd"));
    } else if (i === 0) {
      // Always include the start date for the first occurrence
      dates.push(format(startDate, "yyyy-MM-dd"));
    }
    currentMonth = addMonths(currentMonth, 1);
  }
  
  return dates;
}

function getNthDayOfMonth(date: Date, dayOfWeek: number, week: number): Date | null {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  // Start from the first day of the month
  let firstDayOfMonth = new Date(year, month, 1);
  let firstTargetDay = firstDayOfMonth;
  
  // Find the first occurrence of the target day
  while (getDay(firstTargetDay) !== dayOfWeek) {
    firstTargetDay = addDays(firstTargetDay, 1);
  }
  
  // Add weeks to get to the nth occurrence
  const targetDate = addWeeks(firstTargetDay, week - 1);
  
  // Check if still in the same month
  if (targetDate.getMonth() !== month) {
    return null;
  }
  
  return targetDate;
}

function generateAnnualDates(startDate: Date, years: number): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  
  for (let i = 0; i < years; i++) {
    dates.push(format(currentDate, "yyyy-MM-dd"));
    currentDate = addYears(currentDate, 1);
  }
  
  return dates;
}

function generateCustomDates(startDate: Date, custom: CustomRecurrence): string[] {
  const dates: string[] = [];
  let maxOccurrences = MAX_OCCURRENCES;
  let endDate: Date | undefined;

  // Determine end condition
  if (custom.endType === "after" && custom.occurrences) {
    maxOccurrences = custom.occurrences;
  } else if (custom.endType === "on" && custom.endDate) {
    endDate = custom.endDate;
    maxOccurrences = 365; // Safety limit
  }

  switch (custom.frequency) {
    case "day":
      return generateCustomDailyDates(startDate, custom.interval, maxOccurrences, endDate);
    
    case "week":
      return generateCustomWeeklyDates(startDate, custom.weekDays, custom.interval, maxOccurrences, endDate);
    
    case "month":
      return generateCustomMonthlyDates(startDate, custom.interval, maxOccurrences, endDate);
    
    case "year":
      return generateCustomYearlyDates(startDate, custom.interval, maxOccurrences, endDate);
  }

  return dates;
}

function generateCustomDailyDates(
  startDate: Date,
  interval: number,
  maxOccurrences: number,
  endDate?: Date
): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  let count = 0;

  while (count < maxOccurrences) {
    if (endDate && isBefore(endDate, currentDate)) break;
    
    dates.push(format(currentDate, "yyyy-MM-dd"));
    currentDate = addDays(currentDate, interval);
    count++;
  }

  return dates;
}

function generateCustomWeeklyDates(
  startDate: Date,
  weekDays: number[],
  interval: number,
  maxOccurrences: number,
  endDate?: Date
): string[] {
  const dates: string[] = [];
  
  if (weekDays.length === 0) {
    weekDays = [getDay(startDate)];
  }

  const sortedWeekDays = [...weekDays].sort((a, b) => a - b);
  let currentWeekStart = startDate;
  let count = 0;
  let weekCount = 0;

  while (count < maxOccurrences) {
    for (const targetDay of sortedWeekDays) {
      if (count >= maxOccurrences) break;
      
      const currentDayOfWeek = getDay(currentWeekStart);
      let daysToAdd = targetDay - currentDayOfWeek;
      
      // For weeks after the first, we need to handle negative days
      if (weekCount > 0 && daysToAdd < 0) {
        daysToAdd += 7;
      }
      
      const targetDate = addDays(currentWeekStart, daysToAdd);
      
      // Check end conditions
      if (endDate && isBefore(endDate, targetDate)) return dates;
      
      // Only add if on or after start date
      if (isBefore(startDate, targetDate) || isEqual(startDate, targetDate)) {
        dates.push(format(targetDate, "yyyy-MM-dd"));
        count++;
      }
    }
    
    currentWeekStart = addWeeks(currentWeekStart, interval);
    weekCount++;
  }

  return dates;
}

function generateCustomMonthlyDates(
  startDate: Date,
  interval: number,
  maxOccurrences: number,
  endDate?: Date
): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  let count = 0;

  while (count < maxOccurrences) {
    if (endDate && isBefore(endDate, currentDate)) break;
    
    dates.push(format(currentDate, "yyyy-MM-dd"));
    currentDate = addMonths(currentDate, interval);
    count++;
  }

  return dates;
}

function generateCustomYearlyDates(
  startDate: Date,
  interval: number,
  maxOccurrences: number,
  endDate?: Date
): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  let count = 0;

  while (count < maxOccurrences) {
    if (endDate && isBefore(endDate, currentDate)) break;
    
    dates.push(format(currentDate, "yyyy-MM-dd"));
    currentDate = addYears(currentDate, interval);
    count++;
  }

  return dates;
}
