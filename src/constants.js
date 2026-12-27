/**
 * Shared constants, aliases, and field specifications for cronbrew.
 * Zero external dependencies; compatible with Node.js ESM and modern browsers.
 */

export const VERSION = '1.0.0';

export const MONTH_NAMES = Object.freeze({
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
});

export const MONTH_LABELS = Object.freeze([
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);

export const DOW_NAMES = Object.freeze({
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
});

export const DOW_LABELS = Object.freeze([
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

export const ALIASES = Object.freeze({
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
});

export const FIELD_DEFS = Object.freeze({
  second: Object.freeze({ name: 'second', min: 0, max: 59, names: null }),
  minute: Object.freeze({ name: 'minute', min: 0, max: 59, names: null }),
  hour: Object.freeze({ name: 'hour', min: 0, max: 23, names: null }),
  dayOfMonth: Object.freeze({ name: 'dayOfMonth', min: 1, max: 31, names: null }),
  month: Object.freeze({ name: 'month', min: 1, max: 12, names: MONTH_NAMES }),
  dayOfWeek: Object.freeze({ name: 'dayOfWeek', min: 0, max: 7, names: DOW_NAMES, wrapSevenToZero: true }),
});

export const DEFAULT_PREVIEW_TIMEZONES = Object.freeze([
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Dhaka',
  'Asia/Tokyo',
]);
