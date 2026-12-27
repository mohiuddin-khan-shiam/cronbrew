import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CronParseError, parseCron, validateCron } from '../src/index.js';

describe('parseCron & validateCron', () => {
  it('parses standard 5-field expressions', () => {
    const parsed = parseCron('15 9 * * 1-5');
    assert.equal(parsed.fieldCount, 5);
    assert.equal(parsed.hasSeconds, false);
    assert.deepEqual(parsed.fields.second.values, [0]);
    assert.deepEqual(parsed.fields.minute.values, [15]);
    assert.deepEqual(parsed.fields.hour.values, [9]);
    assert.equal(parsed.fields.dayOfMonth.isWildcard, true);
    assert.equal(parsed.fields.month.isWildcard, true);
    assert.deepEqual(parsed.fields.dayOfWeek.values, [1, 2, 3, 4, 5]);
  });

  it('parses 6-field expressions with seconds', () => {
    const parsed = parseCron('*/15 0 12 * * *');
    assert.equal(parsed.fieldCount, 6);
    assert.equal(parsed.hasSeconds, true);
    assert.deepEqual(parsed.fields.second.values, [0, 15, 30, 45]);
    assert.deepEqual(parsed.fields.minute.values, [0]);
    assert.deepEqual(parsed.fields.hour.values, [12]);
  });

  it('handles lists, ranges, and steps together', () => {
    const parsed = parseCron('0-20/5,45 5/10 1,15 JAN-MAR MON,WED,FRI');
    assert.deepEqual(parsed.fields.minute.values, [0, 5, 10, 15, 20, 45]);
    assert.deepEqual(parsed.fields.hour.values, [5, 15]);
    assert.deepEqual(parsed.fields.dayOfMonth.values, [1, 15]);
    assert.deepEqual(parsed.fields.month.values, [1, 2, 3]);
    assert.deepEqual(parsed.fields.dayOfWeek.values, [1, 3, 5]);
  });

  it('supports case-insensitive month and weekday names', () => {
    const parsed = parseCron('0 8 * feb,dec mon-fri');
    assert.deepEqual(parsed.fields.month.values, [2, 12]);
    assert.deepEqual(parsed.fields.dayOfWeek.values, [1, 2, 3, 4, 5]);
  });

  it('normalizes day-of-week 7 to 0 (Sunday)', () => {
    const single = parseCron('0 0 * * 7');
    assert.deepEqual(single.fields.dayOfWeek.values, [0]);

    const range = parseCron('0 0 * * 5-7');
    assert.deepEqual(range.fields.dayOfWeek.values, [0, 5, 6]);
  });

  it('expands standard @aliases', () => {
    assert.equal(parseCron('@daily').normalized, '0 0 * * *');
    assert.equal(parseCron('@midnight').normalized, '0 0 * * *');
    assert.equal(parseCron('@hourly').normalized, '0 * * * *');
    assert.equal(parseCron('@weekly').normalized, '0 0 * * 0');
    assert.equal(parseCron('@monthly').normalized, '0 0 1 * *');
    assert.equal(parseCron('@yearly').normalized, '0 0 1 1 *');
    assert.equal(parseCron('@annually').normalized, '0 0 1 1 *');
    assert.equal(parseCron('@DAILY').aliasUsed, '@daily');
  });

  it('warns on impossible calendar dates and leap day', () => {
    const impossible = validateCron('0 0 31 2 *');
    assert.equal(impossible.valid, true);
    assert.ok(impossible.warnings.some((w) => w.includes('can never occur')));

    const leap = validateCron('11 6 29 2 *');
    assert.equal(leap.valid, true);
    assert.ok(leap.warnings.some((w) => w.includes('leap years')));
  });

  it('warns when both DOM and DOW are restricted (OR semantics)', () => {
    const res = validateCron('0 9 15 * MON');
    assert.equal(res.valid, true);
    assert.ok(res.warnings.some((w) => w.includes('OR semantics')));
  });

  it('rejects invalid expressions cleanly', () => {
    const badInputs = [
      '',
      '   ',
      '0 0 * *',
      '0 0 0 0 * * *',
      '60 * * * *',
      '0 24 * * *',
      '0 0 0 * *',
      '0 0 32 * *',
      '0 0 * 13 *',
      '0 0 * * 8',
      '*/0 * * * *',
      '10-5 * * * *',
      '0 0 * FUNDAY *',
      '0 0 * * 1/2/3',
      '0, * * * *',
      '1-2-3 * * * *',
      '0 abc * * *',
    ];
    for (const expr of badInputs) {
      assert.throws(() => parseCron(expr), CronParseError, `Expected error for "${expr}"`);
      const validated = validateCron(expr);
      assert.equal(validated.valid, false, `Expected invalid for "${expr}"`);
      assert.ok(validated.error && validated.error.length > 0);
    }
  });

  it('rejects non-string input', () => {
    assert.equal(validateCron(null).valid, false);
    assert.equal(validateCron(123).valid, false);
  });
});
