/**
 * Plain-English human explainer for parsed cron expressions.
 */

import { DOW_LABELS, MONTH_LABELS } from './constants.js';
import { parseCron } from './parser.js';

/**
 * Join items with English commas and "and".
 * @param {string[]} items
 * @returns {string}
 */
function formatList(items) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * Format ordinal day numbers (1 -> 1st, 2 -> 2nd, 3 -> 3rd).
 * @param {number} n
 * @returns {string}
 */
function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Pad a number to 2 digits.
 * @param {number} n
 * @returns {string}
 */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Detect whether a field is a simple wildcard step like every-15-minutes.
 * @param {{ raw: string, isWildcard: boolean }} field
 * @returns {number | null}
 */
function simpleWildcardStep(field) {
  const match = /^\*\/(\d+)$/.exec(field.raw);
  return match ? Number.parseInt(match[1], 10) : null;
}

/**
 * Describe a sorted array of consecutive values compactly if it forms a single range.
 * @param {number[]} values
 * @param {(v: number) => string} formatter
 * @returns {string}
 */
function formatValuesOrRange(values, formatter) {
  if (values.length === 1) return formatter(values[0]);
  let contiguous = true;
  for (let i = 1; i < values.length; i++) {
    if (values[i] !== values[i - 1] + 1) {
      contiguous = false;
      break;
    }
  }
  if (contiguous && values.length >= 3) {
    return `${formatter(values[0])} through ${formatter(values[values.length - 1])}`;
  }
  return formatList(values.map(formatter));
}

/**
 * Generate a clear plain-English description of a cron expression.
 * @param {string | object} input Cron expression string or parsed cron object.
 * @returns {string}
 */
export function explainCron(input) {
  const parsed = typeof input === 'string' ? parseCron(input) : input;
  const { second, minute, hour, dayOfMonth, month, dayOfWeek } = parsed.fields;

  const parts = [];
  const secStep = simpleWildcardStep(second);
  const minStep = simpleWildcardStep(minute);
  const hourStep = simpleWildcardStep(hour);

  // Time portion
  if (parsed.hasSeconds && !second.isWildcard && second.raw !== '0') {
    if (secStep && minute.isWildcard && hour.isWildcard) {
      parts.push(`Every ${secStep} seconds`);
    } else if (minute.values.length === 1 && hour.values.length === 1 && second.values.length === 1) {
      parts.push(`At ${pad2(hour.values[0])}:${pad2(minute.values[0])}:${pad2(second.values[0])}`);
    } else {
      const secDesc = secStep
        ? `every ${secStep} seconds`
        : `at second ${formatValuesOrRange(second.values, String)}`;
      const minDesc = minute.isWildcard
        ? 'every minute'
        : minStep
          ? `every ${minStep} minutes`
          : `minute ${formatValuesOrRange(minute.values, String)}`;
      const hourDesc = hour.isWildcard
        ? 'of every hour'
        : hourStep
          ? `every ${hourStep} hours`
          : `past hour ${formatValuesOrRange(hour.values, pad2)}`;
      parts.push(`${secDesc.charAt(0).toUpperCase()}${secDesc.slice(1)}, ${minDesc}, ${hourDesc}`);
    }
  } else if (parsed.hasSeconds && second.isWildcard) {
    if (minute.isWildcard && hour.isWildcard) {
      parts.push('Every second');
    } else {
      const minDesc = minute.isWildcard ? 'every minute' : `minute ${formatValuesOrRange(minute.values, String)}`;
      const hourDesc = hour.isWildcard ? 'of every hour' : `past hour ${formatValuesOrRange(hour.values, pad2)}`;
      parts.push(`Every second during ${minDesc} ${hourDesc}`);
    }
  } else if (minute.isWildcard && hour.isWildcard) {
    parts.push('Every minute');
  } else if (minStep && hour.isWildcard) {
    parts.push(`Every ${minStep} minutes`);
  } else if (minute.values.length === 1 && hour.isWildcard) {
    if (minute.values[0] === 0) {
      parts.push('At the top of every hour');
    } else {
      parts.push(`At minute ${minute.values[0]} past every hour`);
    }
  } else if (minute.values.length === 1 && hourStep) {
    parts.push(`At minute ${pad2(minute.values[0])}, every ${hourStep} hours`);
  } else if (minute.values.length === 1 && hour.values.length === 1) {
    parts.push(`At ${pad2(hour.values[0])}:${pad2(minute.values[0])}`);
  } else if (minute.values.length === 1) {
    parts.push(
      `At minute ${pad2(minute.values[0])} past hours ${formatValuesOrRange(hour.values, pad2)}`,
    );
  } else if (hour.values.length === 1) {
    const minDesc = minStep
      ? `Every ${minStep} minutes`
      : `At minutes ${formatValuesOrRange(minute.values, String)}`;
    parts.push(`${minDesc} past hour ${pad2(hour.values[0])}`);
  } else if (hour.isWildcard) {
    parts.push(`At minutes ${formatValuesOrRange(minute.values, String)} of every hour`);
  } else {
    const minDesc = minStep
      ? `Every ${minStep} minutes`
      : `At minutes ${formatValuesOrRange(minute.values, String)}`;
    parts.push(`${minDesc} during hours ${formatValuesOrRange(hour.values, pad2)}`);
  }

  // Day / weekday portion
  const hasDom = !dayOfMonth.isWildcard;
  const hasDow = !dayOfWeek.isWildcard;

  if (hasDom && hasDow) {
    const domDesc = `on the ${formatValuesOrRange(dayOfMonth.values, ordinal)} day of the month`;
    const dowDesc = `on ${formatValuesOrRange(dayOfWeek.values, (d) => DOW_LABELS[d])}`;
    parts.push(`${domDesc} or ${dowDesc}`);
  } else if (hasDom) {
    parts.push(`on the ${formatValuesOrRange(dayOfMonth.values, ordinal)}`);
  } else if (hasDow) {
    const isWeekdays =
      dayOfWeek.values.length === 5 &&
      dayOfWeek.values.every((v, idx) => v === idx + 1);
    const isWeekends =
      dayOfWeek.values.length === 2 &&
      dayOfWeek.values[0] === 0 &&
      dayOfWeek.values[1] === 6;
    if (isWeekdays) {
      parts.push('on weekdays (Monday through Friday)');
    } else if (isWeekends) {
      parts.push('on weekends (Saturday and Sunday)');
    } else {
      parts.push(`on ${formatValuesOrRange(dayOfWeek.values, (d) => DOW_LABELS[d])}`);
    }
  }

  // Month portion
  if (!month.isWildcard) {
    parts.push(`in ${formatValuesOrRange(month.values, (m) => MONTH_LABELS[m])}`);
  }

  return `${parts.join(' ')}.`;
}
