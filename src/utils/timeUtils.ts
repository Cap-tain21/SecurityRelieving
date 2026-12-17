/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Utility functions for Indian Standard Time (IST, UTC+05:30)
 * Ensures consistent date and 12-hour time formatting across devices.
 */

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns current Date object in IST
 */
export function getNowIST(): Date {
  return new Date();
}

/**
 * Formats a date into Indian date format: DD-MM-YYYY
 * e.g., 16-12-2025
 */
export function formatISTDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const year = parts.find((p) => p.type === 'year')?.value || '2025';

  return `${day}-${month}-${year}`;
}

/**
 * Formats a date into 12-hour time format with AM/PM
 * e.g., 10:24:36 PM
 */
export function formatISTTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Formats combined display string matching the reference UI:
 * "16-12-2025 • 10:24:36 PM"
 */
export function formatISTDateTimeDisplay(date: Date = new Date()): {
  dateStr: string;
  timeStr: string;
  combined: string;
} {
  const dateStr = formatISTDate(date);
  const timeStr = formatISTTime(date);
  return {
    dateStr,
    timeStr,
    combined: `${dateStr} • ${timeStr}`,
  };
}

/**
 * Calculates duty duration between two ISO timestamps.
 * Handles shifts crossing midnight seamlessly.
 */
export function calculateDutyDuration(
  inIso: string,
  outIso: string = new Date().toISOString(),
): {
  minutes: number;
  hours: number;
  remainingMinutes: number;
  formatted: string;
  decimalHours: number;
} {
  const inTime = new Date(inIso).getTime();
  const outTime = new Date(outIso).getTime();

  let diffMs = outTime - inTime;
  if (diffMs < 0) {
    diffMs = 0;
  }

  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  const formatted =
    hours === 0 && remainingMinutes === 0
      ? '< 1 min'
      : hours === 0
        ? `${remainingMinutes} min${remainingMinutes !== 1 ? 's' : ''}`
        : `${hours} hr${hours !== 1 ? 's' : ''} ${remainingMinutes} min${remainingMinutes !== 1 ? 's' : ''}`;

  const decimalHours = parseFloat((minutes / 60).toFixed(2));

  return {
    minutes,
    hours,
    remainingMinutes,
    formatted,
    decimalHours,
  };
}

/**
 * Parse DD-MM-YYYY string to Date for comparison/sorting
 */
export function parseISTDate(ddMmYyyy: string): Date {
  const [d, m, y] = ddMmYyyy.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Formats DD-MM-YYYY or ISO timestamp to "17 Dec 2026"
 */
export function formatPrettyISTDate(dateInput: Date | string): string {
  let dateObj: Date;
  if (typeof dateInput === 'string') {
    if (/^\d{2}-\d{2}-\d{4}$/.test(dateInput)) {
      const [d, m, y] = dateInput.split('-').map(Number);
      dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    } else {
      dateObj = new Date(dateInput);
    }
  } else {
    dateObj = dateInput;
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

/**
 * Formats ISO string or hh:mm:ss AM/PM to "10:25 AM"
 */
export function formatShortISTTime(timeOrIso: string): string {
  // If already formatted like "10:24:36 PM", strip seconds
  const formattedMatch = timeOrIso.match(/^(\d{1,2}:\d{2}):\d{2}\s*(AM|PM)$/i);
  if (formattedMatch) {
    return `${formattedMatch[1]} ${formattedMatch[2].toUpperCase()}`;
  }
  const parsed = new Date(timeOrIso);
  if (!isNaN(parsed.getTime())) {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(parsed);
  }
  return timeOrIso;
}

