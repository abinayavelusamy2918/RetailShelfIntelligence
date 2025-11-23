/**
 * Timezone utilities for Singapore Time (SGT, UTC+8)
 */

/**
 * Format a date/time string to Singapore timezone
 * @param dateTime - ISO string or Date object
 * @param options - Intl.DateTimeFormat options
 * @returns Formatted date/time string in SGT
 */
export function formatSGT(dateTime: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    ...options
  };

  return new Intl.DateTimeFormat('en-SG', defaultOptions).format(date);
}

/**
 * Format a date to Singapore date only (YYYY-MM-DD)
 * @param dateTime - ISO string or Date object
 * @returns Date string in YYYY-MM-DD format
 */
export function formatDateSGT(dateTime: string | Date): string {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;
  const parts = new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

/**
 * Format a time to Singapore time only (HH:mm:ss)
 * @param dateTime - ISO string or Date object
 * @returns Time string in HH:mm:ss format
 */
export function formatTimeSGT(dateTime: string | Date): string {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;
  return new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(date);
}

/**
 * Format a date/time to human-readable format in SGT
 * @param dateTime - ISO string or Date object
 * @returns Formatted string like "15 Jan 2025, 14:30"
 */
export function formatDateTimeSGT(dateTime: string | Date): string {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;
  return new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

/**
 * Get current date/time in Singapore timezone
 * @returns Current date/time
 */
export function nowSGT(): Date {
  return new Date();
}

/**
 * Convert date to Singapore timezone ISO string
 * @param date - Date object
 * @returns ISO string in SGT
 */
export function toSGTISO(date: Date = new Date()): string {
  // Convert to SGT and return ISO string
  const sgtDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Singapore' }));
  return sgtDate.toISOString();
}

/**
 * Format date for display in mobile app (short format)
 * @param dateTime - ISO string or Date object
 * @returns Formatted string like "15 Jan, 14:30"
 */
export function formatShortDateTimeSGT(dateTime: string | Date): string {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;
  return new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}
