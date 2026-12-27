/**
 * GitHub Actions, Linux crontab, and cluster congestion risk scorer.
 * Flags round-minute storms (e.g., `0 * * * *`, `0 0 * * *`) and suggests
 * deterministic non-round alternatives to flatten runner/CPU spikes.
 */

import { parseCron } from './parser.js';

const PRIME_MINUTES = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53];
const QUIET_HOURS = [3, 4, 5, 11, 14, 19, 22];

/**
 * Deterministic string hash (FNV-1a 32-bit) for stable jittered suggestions.
 * @param {string} str
 * @returns {number}
 */
function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Build a deterministic, lower-congestion replacement expression.
 * @param {object} parsed
 * @returns {string | null}
 */
function suggestAlternative(parsed) {
  const { second, minute, hour, dayOfMonth, month, dayOfWeek } = parsed.fields;
  const seed = fnv1a(parsed.normalized);

  const newMinute = minute.isWildcard
    ? `*/5`
    : minute.values.length === 1 && (minute.values[0] === 0 || minute.values[0] % 5 === 0)
      ? String(PRIME_MINUTES[seed % PRIME_MINUTES.length])
      : minute.raw;

  const newHour =
    !hour.isWildcard && hour.values.length === 1 && hour.values[0] === 0
      ? String(QUIET_HOURS[(seed >>> 4) % QUIET_HOURS.length])
      : hour.raw;

  const newDom =
    !dayOfMonth.isWildcard && dayOfMonth.values.length === 1 && dayOfMonth.values[0] === 1
      ? String(2 + (seed % 5))
      : dayOfMonth.raw;

  const parts = parsed.hasSeconds
    ? [
        second.values.length === 1 && second.values[0] === 0 ? String(7 + (seed % 47)) : second.raw,
        newMinute,
        newHour,
        newDom,
        month.raw,
        dayOfWeek.raw,
      ]
    : [newMinute, newHour, newDom, month.raw, dayOfWeek.raw];

  const candidate = parts.join(' ');
  return candidate === parsed.normalized ? null : candidate;
}

/**
 * Score a cron expression for shared-infrastructure congestion risk (0 = low, 100 = critical).
 * @param {string | object} input Cron expression string or parsed object.
 * @returns {{ expression: string, score: number, level: 'low'|'moderate'|'high'|'critical', findings: Array<{ code: string, severity: string, points: number, message: string }>, suggestion: string | null, summary: string }}
 */
export function scoreCongestion(input) {
  const parsed = typeof input === 'string' ? parseCron(input) : input;
  const { second, minute, hour, dayOfMonth, dayOfWeek } = parsed.fields;
  const findings = [];

  let score = 0;

  // Sub-minute / high-frequency checks
  if (parsed.hasSeconds && second.values.length >= 12) {
    const pts = 35;
    score += pts;
    findings.push({
      code: 'SUB_MINUTE_BURST',
      severity: 'high',
      points: pts,
      message: `Fires ${second.values.length} times per minute; risks exhausting local or API rate limits.`,
    });
  }

  if (minute.isWildcard && hour.isWildcard) {
    const pts = 45;
    score += pts;
    findings.push({
      code: 'EVERY_MINUTE',
      severity: 'high',
      points: pts,
      message: 'Every-minute cadence runs 1,440 times/day; GitHub Actions silently throttles schedules under 5 minutes.',
    });
  } else if (minute.values.length > 12 && hour.isWildcard) {
    const pts = 25;
    score += pts;
    findings.push({
      code: 'HIGH_FREQUENCY_MINUTE',
      severity: 'moderate',
      points: pts,
      message: `Runs ${minute.values.length} times every hour; consider widening the interval.`,
    });
  }

  // Round-minute storm checks
  const hasTopOfHour = minute.values.includes(0) && !minute.isWildcard;
  const allOnQuarter =
    !minute.isWildcard && minute.values.every((m) => m % 15 === 0) && minute.values.length <= 4;
  const allOnFive =
    !minute.isWildcard && minute.values.every((m) => m % 5 === 0) && minute.values.length <= 12;

  if (hasTopOfHour) {
    const pts = 30;
    score += pts;
    findings.push({
      code: 'TOP_OF_HOUR_STORM',
      severity: 'high',
      points: pts,
      message: 'Minute 0 collides with the global top-of-hour queue spike on GitHub Actions, cloud schedulers, and shared VMs.',
    });
  } else if (allOnQuarter) {
    const pts = 22;
    score += pts;
    findings.push({
      code: 'QUARTER_HOUR_SPIKE',
      severity: 'moderate',
      points: pts,
      message: 'Quarter-hour boundaries (:15, :30, :45) experience heavy scheduler contention.',
    });
  } else if (allOnFive) {
    const pts = 14;
    score += pts;
    findings.push({
      code: 'ROUND_FIVE_MINUTE',
      severity: 'moderate',
      points: pts,
      message: 'Round 5-minute multiples are heavily favored by defaults; odd/prime minutes avoid herds.',
    });
  }

  // Midnight UTC spike
  if (!hour.isWildcard && hour.values.includes(0)) {
    const pts = 25;
    score += pts;
    findings.push({
      code: 'MIDNIGHT_UTC_SPIKE',
      severity: 'high',
      points: pts,
      message: 'Hour 00:xx UTC is the busiest daily maintenance window across CI/CD providers and backup clusters.',
    });
  }

  // First-of-month spike
  if (!dayOfMonth.isWildcard && dayOfMonth.values.includes(1)) {
    const pts = 15;
    score += pts;
    findings.push({
      code: 'FIRST_OF_MONTH_SPIKE',
      severity: 'moderate',
      points: pts,
      message: 'Day 1 of the month concentrates billing, reporting, and archival jobs.',
    });
  }

  // Monday morning spike
  if (
    !dayOfWeek.isWildcard &&
    dayOfWeek.values.includes(1) &&
    !hour.isWildcard &&
    hour.values.some((h) => h === 0 || h === 8 || h === 9)
  ) {
    const pts = 10;
    score += pts;
    findings.push({
      code: 'MONDAY_PEAK',
      severity: 'low',
      points: pts,
      message: 'Monday 00:00 / 08:00–09:00 UTC aligns with global weekly CI and reporting bursts.',
    });
  }

  // Bonus credit when cleanly offset
  if (score === 0) {
    findings.push({
      code: 'WELL_JITTERED',
      severity: 'info',
      points: 0,
      message: 'Uses non-round offsets that avoid common top-of-hour and midnight UTC herds.',
    });
  }

  score = Math.min(100, score);

  let level = 'low';
  if (score >= 70) level = 'critical';
  else if (score >= 45) level = 'high';
  else if (score >= 20) level = 'moderate';

  const suggestion = score >= 14 ? suggestAlternative(parsed) : null;
  const summary =
    level === 'low'
      ? `Low congestion risk (${score}/100). Good schedule hygiene.`
      : `${level.charAt(0).toUpperCase()}${level.slice(1)} congestion risk (${score}/100) across ${findings.length} signal${findings.length === 1 ? '' : 's'}.`;

  return {
    expression: parsed.input,
    score,
    level,
    findings,
    suggestion,
    summary,
  };
}
