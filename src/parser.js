/**
 * Zero-dependency 5-field and 6-field cron expression parser and validator.
 */

import { ALIASES, FIELD_DEFS } from './constants.js';

export class CronParseError extends Error {
  /**
   * @param {string} message
   * @param {string} [field]
   * @param {string} [token]
   */
  constructor(message, field = 'expression', token = '') {
    super(message);
    this.name = 'CronParseError';
    this.field = field;
    this.token = token;
  }
}

/**
 * Parse a single numeric or named value within a cron field.
 * @param {string} raw
 * @param {{name: string, min: number, max: number, names: Record<string, number> | null, wrapSevenToZero?: boolean}} def
 * @returns {number}
 */
function parseAtom(raw, def) {
  const token = raw.trim().toUpperCase();
  if (!token) {
    throw new CronParseError(`Empty value in field "${def.name}"`, def.name, raw);
  }
  if (/^\d+$/.test(token)) {
    const num = Number.parseInt(token, 10);
    if (num < def.min || num > def.max) {
      throw new CronParseError(
        `Value ${num} out of range [${def.min}-${def.max}] for field "${def.name}"`,
        def.name,
        raw,
      );
    }
    return num;
  }
  if (def.names && Object.hasOwn(def.names, token)) {
    return def.names[token];
  }
  throw new CronParseError(`Invalid token "${raw}" in field "${def.name}"`, def.name, raw);
}

/**
 * Normalize a value (wrapping DOW 7 -> 0).
 * @param {number} value
 * @param {{wrapSevenToZero?: boolean}} def
 * @returns {number}
 */
function normalizeValue(value, def) {
  if (def.wrapSevenToZero && value === 7) return 0;
  return value;
}

/**
 * Parse a single cron field token (supports *, lists, ranges, steps, named months/weekdays).
 * @param {string} rawField
 * @param {{name: string, min: number, max: number, names: Record<string, number> | null, wrapSevenToZero?: boolean}} def
 * @returns {{ name: string, raw: string, isWildcard: boolean, values: number[], valueSet: Set<number>, hasStep: boolean, steps: number[] }}
 */
export function parseField(rawField, def) {
  const raw = rawField.trim();
  if (!raw) {
    throw new CronParseError(`Field "${def.name}" cannot be empty`, def.name, rawField);
  }

  const values = new Set();
  const steps = [];
  const parts = raw.split(',');

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) {
      throw new CronParseError(`Empty list element in "${raw}" for field "${def.name}"`, def.name, raw);
    }

    const slashSegments = trimmed.split('/');
    if (slashSegments.length > 2) {
      throw new CronParseError(`Invalid step syntax "${trimmed}" in field "${def.name}"`, def.name, trimmed);
    }

    const [rangePart, stepPart] = slashSegments;
    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart)) {
        throw new CronParseError(`Invalid step "${stepPart}" in field "${def.name}"`, def.name, trimmed);
      }
      step = Number.parseInt(stepPart, 10);
      if (step < 1 || step > def.max - def.min + 1) {
        throw new CronParseError(
          `Step ${step} out of range [1-${def.max - def.min + 1}] in field "${def.name}"`,
          def.name,
          trimmed,
        );
      }
      steps.push(step);
    }

    let start;
    let end;

    if (rangePart === '*') {
      start = def.min;
      end = def.wrapSevenToZero ? 6 : def.max;
    } else if (rangePart.includes('-')) {
      const dashSegments = rangePart.split('-');
      if (dashSegments.length !== 2) {
        throw new CronParseError(`Invalid range "${rangePart}" in field "${def.name}"`, def.name, rangePart);
      }
      start = parseAtom(dashSegments[0], def);
      end = parseAtom(dashSegments[1], def);
      if (start > end) {
        throw new CronParseError(
          `Range start (${start}) exceeds end (${end}) in "${rangePart}" for field "${def.name}"`,
          def.name,
          rangePart,
        );
      }
    } else {
      start = parseAtom(rangePart, def);
      end = stepPart !== undefined ? (def.wrapSevenToZero ? 6 : def.max) : start;
      if (def.wrapSevenToZero && start === 7 && stepPart === undefined) {
        start = 0;
        end = 0;
      } else if (def.wrapSevenToZero && start > end) {
        end = start;
      }
    }

    for (let v = start; v <= end; v += step) {
      values.add(normalizeValue(v, def));
    }
  }

  const sorted = Array.from(values).sort((a, b) => a - b);
  const fullCount = def.wrapSevenToZero ? 7 : def.max - def.min + 1;
  const isWildcard = raw === '*' || (sorted.length === fullCount && steps.length === 0);

  return {
    name: def.name,
    raw,
    isWildcard,
    values: sorted,
    valueSet: values,
    hasStep: steps.length > 0,
    steps,
  };
}

/**
 * Days per month for checking clearly impossible month/day combinations.
 */
const MAX_DAYS_PER_MONTH = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Compute structural warnings for a parsed cron schedule.
 * @param {object} fields
 * @returns {string[]}
 */
function collectWarnings(fields) {
  const warnings = [];
  const { dayOfMonth, month, dayOfWeek } = fields;

  if (!dayOfMonth.isWildcard && !month.isWildcard) {
    const possible = month.values.some((m) =>
      dayOfMonth.values.some((d) => d <= MAX_DAYS_PER_MONTH[m]),
    );
    if (!possible) {
      warnings.push(
        `Calendar combination day-of-month (${dayOfMonth.raw}) in month (${month.raw}) can never occur.`,
      );
    } else if (
      month.values.length === 1 &&
      month.values[0] === 2 &&
      dayOfMonth.values.length === 1 &&
      dayOfMonth.values[0] === 29
    ) {
      warnings.push('February 29 only occurs during leap years (roughly once every 4 years).');
    }
  }

  if (!dayOfMonth.isWildcard && !dayOfWeek.isWildcard) {
    warnings.push(
      'Both day-of-month and day-of-week are restricted; standard cron triggers when EITHER matches (OR semantics).',
    );
  }

  return warnings;
}

/**
 * Parse a 5-field or 6-field cron expression (or @alias).
 * @param {string} expression
 * @returns {object}
 */
export function parseCron(expression) {
  if (typeof expression !== 'string') {
    throw new CronParseError('Cron expression must be a string');
  }

  const trimmed = expression.trim();
  if (!trimmed) {
    throw new CronParseError('Cron expression cannot be empty');
  }

  const aliasKey = trimmed.toLowerCase();
  const aliasUsed = Object.hasOwn(ALIASES, aliasKey) ? aliasKey : null;
  const expanded = aliasUsed ? ALIASES[aliasKey] : trimmed;

  const tokens = expanded.split(/\s+/);
  if (tokens.length !== 5 && tokens.length !== 6) {
    throw new CronParseError(
      `Expected 5 fields (min hour dom mon dow) or 6 fields (sec min hour dom mon dow), got ${tokens.length}`,
      'expression',
      trimmed,
    );
  }

  const hasSeconds = tokens.length === 6;
  let offset = 0;
  const second = hasSeconds
    ? parseField(tokens[offset++], FIELD_DEFS.second)
    : parseField('0', FIELD_DEFS.second);

  const minute = parseField(tokens[offset++], FIELD_DEFS.minute);
  const hour = parseField(tokens[offset++], FIELD_DEFS.hour);
  const dayOfMonth = parseField(tokens[offset++], FIELD_DEFS.dayOfMonth);
  const month = parseField(tokens[offset++], FIELD_DEFS.month);
  const dayOfWeek = parseField(tokens[offset++], FIELD_DEFS.dayOfWeek);

  const fields = { second, minute, hour, dayOfMonth, month, dayOfWeek };
  const warnings = collectWarnings(fields);

  return {
    input: trimmed,
    normalized: expanded,
    aliasUsed,
    fieldCount: tokens.length,
    hasSeconds,
    fields,
    warnings,
  };
}

/**
 * Validate a cron expression without throwing.
 * @param {string} expression
 * @returns {{ valid: boolean, error?: string, field?: string, warnings: string[], parsed?: object }}
 */
export function validateCron(expression) {
  try {
    const parsed = parseCron(expression);
    return {
      valid: true,
      warnings: parsed.warnings,
      parsed,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      field: err instanceof CronParseError ? err.field : 'expression',
      warnings: [],
    };
  }
}
