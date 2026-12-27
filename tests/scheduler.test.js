import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatInTimezone,
  getNextRuns,
  isLeapYear,
  isValidTimezone,
  previewTimezones,
} from '../src/index.js';

describe('scheduler & timezones', () => {
  it('identifies Gregorian leap years accurately', () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2026), false);
    assert.equal(isLeapYear(2028), true);
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(1900), false);
    assert.equal(isLeapYear(2100), false);
    assert.equal(isLeapYear(2400), true);
  });

  it('computes upcoming runs across leap years and skips non-leap century year 2100', () => {
    const res = getNextRuns('11 6 29 FEB *', {
      count: 2,
      start: new Date('2096-03-01T00:00:00Z'),
      timeZone: 'UTC',
    });
    assert.equal(res.exhausted, false);
    assert.deepEqual(
      res.runs.map((d) => d.toISOString()),
      ['2104-02-29T06:11:00.000Z', '2108-02-29T06:11:00.000Z'],
    );
  });

  it('skips months without 31 days', () => {
    const res = getNextRuns('0 0 31 * *', {
      count: 4,
      start: new Date('2026-01-31T00:00:00Z'),
      timeZone: 'UTC',
    });
    assert.deepEqual(
      res.runs.map((d) => d.toISOString()),
      [
        '2026-03-31T00:00:00.000Z',
        '2026-05-31T00:00:00.000Z',
        '2026-07-31T00:00:00.000Z',
        '2026-08-31T00:00:00.000Z',
      ],
    );
  });

  it('terminates gracefully for impossible Feb 31 schedule', () => {
    const res = getNextRuns('0 0 31 2 *', {
      count: 3,
      start: new Date('2026-01-01T00:00:00Z'),
      maxYears: 5,
    });
    assert.equal(res.runs.length, 0);
    assert.equal(res.exhausted, true);
  });

  it('applies OR semantics when both DOM and DOW are restricted', () => {
    // Feb 2026: Feb 1 is Sunday, Feb 2 is Monday.
    const res = getNextRuns('0 9 1 * MON', {
      count: 2,
      start: new Date('2026-01-31T23:59:00Z'),
      timeZone: 'UTC',
    });
    assert.deepEqual(
      res.runs.map((d) => d.toISOString()),
      ['2026-02-01T09:00:00.000Z', '2026-02-02T09:00:00.000Z'],
    );
  });

  it('supports 6-field second-precision schedules', () => {
    const res = getNextRuns('*/20 * * * * *', {
      count: 3,
      start: new Date('2026-05-01T10:00:05Z'),
      timeZone: 'UTC',
    });
    assert.deepEqual(
      res.runs.map((d) => d.toISOString()),
      [
        '2026-05-01T10:00:20.000Z',
        '2026-05-01T10:00:40.000Z',
        '2026-05-01T10:01:00.000Z',
      ],
    );
  });

  it('supports IANA timezone scheduling and multi-timezone previews', () => {
    assert.equal(isValidTimezone('UTC'), true);
    assert.equal(isValidTimezone('Asia/Dhaka'), true);
    assert.equal(isValidTimezone('Mars/Olympus'), false);

    // Asia/Dhaka is UTC+6 (no DST): 10:15 Dhaka == 04:15 UTC
    const res = getNextRuns('15 10 * * *', {
      count: 1,
      start: new Date('2026-06-01T00:00:00Z'),
      timeZone: 'Asia/Dhaka',
    });
    assert.equal(res.runs[0].toISOString(), '2026-06-01T04:15:00.000Z');
    assert.match(formatInTimezone(res.runs[0], 'Asia/Dhaka'), /2026-06-01 10:15:00/);

    const previews = previewTimezones(res.runs[0], ['UTC', 'Asia/Dhaka']);
    assert.equal(previews.length, 2);
    assert.match(previews[0].formatted, /04:15:00/);
    assert.match(previews[1].formatted, /10:15:00/);
  });

  it('throws on invalid timezone or invalid start date', () => {
    assert.throws(() => getNextRuns('0 * * * *', { timeZone: 'Invalid/Zone' }), RangeError);
    assert.throws(() => getNextRuns('0 * * * *', { start: new Date('not-a-date') }), RangeError);
  });
});
