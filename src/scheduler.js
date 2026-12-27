/**
 * Next-N-runs simulator with leap-year/month-end safety and timezone preview.
 */

import { DEFAULT_PREVIEW_TIMEZONES } from './constants.js';
import { parseCron } from './parser.js';

const WEEKDAY_MAP = Object.freeze({
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
});

const formatterCache = new Map();

/**
 * Validate and cache an Intl.DateTimeFormat instance for wall-clock extraction.
 * @param {string} timeZone
 * @returns {Intl.DateTimeFormat}
 */
function getPartsFormatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
      }),
    );
  }
  return formatterCache.get(timeZone);
}

/**
 * Extract date/time components in a given IANA timezone.
 * @param {Date} date
 * @param {string} timeZone
 * @returns {{ year: number, month: number, day: number, hour: number, minute: number, second: number, dayOfWeek: number }}
 */
export function getZonedParts(date, timeZone = 'UTC') {
  if (timeZone === 'UTC') {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      dayOfWeek: date.getUTCDay(),
    };
  }

  const fmt = getPartsFormatter(timeZone);
  const parts = fmt.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  let hour = Number.parseInt(map.hour, 10);
  if (hour === 24) hour = 0;

  return {
    year: Number.parseInt(map.year, 10),
    month: Number.parseInt(map.month, 10),
    day: Number.parseInt(map.day, 10),
    hour,
    minute: Number.parseInt(map.minute, 10),
    second: Number.parseInt(map.second, 10),
    dayOfWeek: WEEKDAY_MAP[map.weekday] ?? 0,
  };
}

/**
 * Format a Date nicely in a target IANA timezone.
 * @param {Date} date
 * @param {string} timeZone
 * @returns {string}
 */
export function formatInTimezone(date, timeZone = 'UTC') {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
    timeZoneName: 'short',
  });
  const parts = fmt.formatToParts(date);
  const m = {};
  for (const p of parts) {
    if (p.type !== 'literal') m[p.type] = p.value;
  }
  const hour = m.hour === '24' ? '00' : m.hour;
  return `${m.weekday} ${m.year}-${m.month}-${m.day} ${hour}:${m.minute}:${m.second} ${m.timeZoneName}`;
}

/**
 * Validate whether an IANA timezone string is supported by the runtime.
 * @param {string} timeZone
 * @returns {boolean}
 */
export function isValidTimezone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

/**
 * Check whether a year is a Gregorian leap year.
 * @param {number} year
 * @returns {boolean}
 */
export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Check whether a date matches a parsed cron's day-of-month and day-of-week rules.
 * Standard POSIX/Vixie semantics: OR when both are restricted, AND otherwise.
 * @param {object} fields
 * @param {number} day
 * @param {number} dayOfWeek
 * @returns {boolean}
 */
function matchesDay(fields, day, dayOfWeek) {
  const domMatch = fields.dayOfMonth.valueSet.has(day);
  const dowMatch = fields.dayOfWeek.valueSet.has(dayOfWeek);
  if (!fields.dayOfMonth.isWildcard && !fields.dayOfWeek.isWildcard) {
    return domMatch || dowMatch;
  }
  return domMatch && dowMatch;
}

/**
 * Compute the next N execution timestamps for a cron expression.
 * Fast-forwards across non-matching months/days/hours/minutes for instant leap-year search.
 *
 * @param {string | object} input Cron expression string or parsed cron object.
 * @param {{ count?: number, start?: Date, timeZone?: string, maxYears?: number }} [options]
 * @returns {{ runs: Date[], exhausted: boolean, timeZone: string }}
 */
export function getNextRuns(input, options = {}) {
  const parsed = typeof input === 'string' ? parseCron(input) : input;
  const count = Math.max(0, Math.min(options.count ?? 5, 500));
  const timeZone = options.timeZone ?? 'UTC';
  if (!isValidTimezone(timeZone)) {
    throw new RangeError(`Invalid IANA timezone: "${timeZone}"`);
  }

  const startDate = options.start ? new Date(options.start.getTime()) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    throw new RangeError('Start date is invalid');
  }

  if (count === 0) {
    return { runs: [], exhausted: false, timeZone };
  }

  const maxYears = options.maxYears ?? 28;
  const limitYear = getZonedParts(startDate, timeZone).year + maxYears;
  const fields = parsed.fields;

  // Advance at least 1 second (or 1 minute for 5-field cron) strictly after startDate.
  const cursor = new Date(startDate.getTime());
  cursor.setUTCMilliseconds(0);
  if (parsed.hasSeconds) {
    cursor.setUTCSeconds(cursor.getUTCSeconds() + 1);
  } else {
    cursor.setUTCSeconds(0);
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }

  const runs = [];
  const MAX_ITERATIONS = 500_000;
  let iterations = 0;
  let exhausted = false;

  while (runs.length < count) {
    if (++iterations > MAX_ITERATIONS) {
      exhausted = true;
      break;
    }

    const p = getZonedParts(cursor, timeZone);
    if (p.year > limitYear) {
      exhausted = true;
      break;
    }

    if (!fields.month.valueSet.has(p.month)) {
      if (timeZone === 'UTC') {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        // Jump ahead safely by 1 hour/day chunks while keeping DST exact
        const daysLeft = 32 - p.day;
        const jumpMs = daysLeft > 2 ? (daysLeft - 2) * 86_400_000 : 3_600_000;
        cursor.setTime(cursor.getTime() + jumpMs);
      }
      continue;
    }

    if (!matchesDay(fields, p.day, p.dayOfWeek)) {
      if (timeZone === 'UTC') {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        const minsLeft = (23 - p.hour) * 60 + (60 - p.minute);
        // Step conservatively around midnight DST shifts
        const jumpMinutes = Math.max(1, minsLeft > 90 ? minsLeft - 60 : minsLeft);
        cursor.setTime(cursor.getTime() + jumpMinutes * 60_000);
        cursor.setUTCSeconds(0, 0);
      }
      continue;
    }

    if (!fields.hour.valueSet.has(p.hour)) {
      if (timeZone === 'UTC') {
        cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
      } else {
        const stepMin = p.minute < 59 ? 60 - p.minute : 1;
        // For non-hourly-offset zones (e.g. +05:30), cap step at 15 min when close
        const jumpMin = Math.min(stepMin, 30);
        cursor.setTime(cursor.getTime() + jumpMin * 60_000);
        cursor.setUTCSeconds(0, 0);
      }
      continue;
    }

    if (!fields.minute.valueSet.has(p.minute)) {
      cursor.setTime(cursor.getTime() + 60_000);
      if (parsed.hasSeconds) {
        cursor.setUTCSeconds(0, 0);
      }
      continue;
    }

    if (parsed.hasSeconds && !fields.second.valueSet.has(p.second)) {
      cursor.setTime(cursor.getTime() + 1_000);
      continue;
    }

    runs.push(new Date(cursor.getTime()));
    if (parsed.hasSeconds) {
      cursor.setTime(cursor.getTime() + 1_000);
    } else {
      cursor.setTime(cursor.getTime() + 60_000);
    }
  }

  return { runs, exhausted, timeZone };
}

/**
 * Preview a single Date across multiple IANA timezones.
 * @param {Date} date
 * @param {string[]} [timeZones]
 * @returns {Array<{ timeZone: string, formatted: string }>}
 */
export function previewTimezones(date, timeZones = DEFAULT_PREVIEW_TIMEZONES) {
  return timeZones.map((tz) => ({
    timeZone: tz,
    formatted: formatInTimezone(date, tz),
  }));
}
