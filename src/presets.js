/**
 * Curated real-world cron presets highlighting jittered, production-friendly schedules.
 */

export const PRESETS = Object.freeze([
  Object.freeze({
    id: 'nightly-audit',
    name: 'Nightly Dependency Audit (Jittered)',
    category: 'CI/CD',
    expression: '23 4 * * *',
    note: 'Off-peak, prime-minute daily UTC schedule that avoids 00:00 storms.',
  }),
  Object.freeze({
    id: 'weekly-health',
    name: 'Weekly Repo Hygiene Check',
    category: 'GitHub Actions',
    expression: '37 5 * * 2',
    note: 'Tuesday early morning UTC instead of Monday midnight.',
  }),
  Object.freeze({
    id: 'hourly-metrics',
    name: 'Hourly Metrics Rollup (Offset)',
    category: 'Operations',
    expression: '17 * * * *',
    note: 'Avoids top-of-hour (:00) contention across shared runners.',
  }),
  Object.freeze({
    id: 'weekday-standup',
    name: 'Weekday Morning Digest',
    category: 'Team',
    expression: '43 8 * * MON-FRI',
    note: 'Named weekday range running before 09:00 UTC.',
  }),
  Object.freeze({
    id: 'quarter-hour-poll',
    name: 'Offset 15-Minute Sync',
    category: 'Operations',
    expression: '3,18,33,48 * * * *',
    note: 'Same 15-minute cadence shifted 3 minutes off quarter-hour spikes.',
  }),
  Object.freeze({
    id: 'monthly-report',
    name: 'Monthly Billing Archive (Day 2)',
    category: 'Finance',
    expression: '19 3 2 * *',
    note: 'Runs on the 2nd to avoid first-of-month spikes and DST edges.',
  }),
  Object.freeze({
    id: 'leap-day',
    name: 'Leap Day Sanity Check',
    category: 'Edge Case',
    expression: '11 6 29 FEB *',
    note: 'Triggers only on February 29 during Gregorian leap years.',
  }),
  Object.freeze({
    id: 'anti-pattern-midnight',
    name: 'Midnight UTC Storm (Anti-Pattern)',
    category: 'Audit Demo',
    expression: '0 0 * * *',
    note: 'Classic thundering-herd example; use `cronbrew audit` to see why.',
  }),
]);
