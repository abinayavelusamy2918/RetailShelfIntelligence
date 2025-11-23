/**
 * Timezone utilities for Singapore Time (SGT, UTC+8)
 */

/**
 * Format a date/time string to Singapore timezone
 * @param {string|Date} dateTime - ISO string or Date object
 * @param {object} options - Intl.DateTimeFormat options
 * @returns {string} Formatted date/time string in SGT
 */
export function formatSGT(dateTime, options = {}) {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;

  const defaultOptions = {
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
 * @param {string|Date} dateTime - ISO string or Date object
 * @returns {string} Date string in YYYY-MM-DD format
 */
export function formatDateSGT(dateTime) {
  const date = typeof dateTime === 'string' ? new Date(dateTime) : dateTime;
  return new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date).split('/').reverse().join('-');
}

/**
 * Format a time to Singapore time only (HH:mm:ss)
 * @param {string|Date} dateTime - ISO string or Date object
 * @returns {string} Time string in HH:mm:ss format
 */
export function formatTimeSGT(dateTime) {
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
 * @param {string|Date} dateTime - ISO string or Date object
 * @returns {string} Formatted string like "15 Jan 2025, 14:30"
 */
export function formatDateTimeSGT(dateTime) {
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
 * @returns {Date} Current date/time
 */
export function nowSGT() {
  return new Date();
}

/**
 * Convert date to Singapore timezone ISO string
 * @param {Date} date - Date object
 * @returns {string} ISO string in SGT
 */
export function toSGTISO(date = new Date()) {
  const sgtDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Singapore' }));
  return sgtDate.toISOString();
}
