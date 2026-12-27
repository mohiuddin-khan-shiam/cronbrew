import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PRESETS, scoreCongestion, validateCron } from '../src/index.js';

describe('congestion scorer & presets', () => {
  it('flags midnight UTC round-minute storm and suggests a jittered alternative', () => {
    const report = scoreCongestion('0 0 * * *');
    assert.ok(report.score >= 55);
    assert.ok(report.level === 'high' || report.level === 'critical');
    assert.ok(report.findings.some((f) => f.code === 'TOP_OF_HOUR_STORM'));
    assert.ok(report.findings.some((f) => f.code === 'MIDNIGHT_UTC_SPIKE'));
    assert.ok(report.suggestion);
    const suggestedAudit = scoreCongestion(report.suggestion);
    assert.ok(suggestedAudit.score < report.score);
  });

  it('flags top-of-hour, quarter-hour, every-minute, first-of-month, and Monday peaks', () => {
    assert.ok(scoreCongestion('0 * * * *').findings.some((f) => f.code === 'TOP_OF_HOUR_STORM'));
    assert.ok(scoreCongestion('15,45 * * * *').findings.some((f) => f.code === 'QUARTER_HOUR_SPIKE'));
    assert.ok(scoreCongestion('* * * * *').findings.some((f) => f.code === 'EVERY_MINUTE'));
    assert.ok(scoreCongestion('23 4 1 * *').findings.some((f) => f.code === 'FIRST_OF_MONTH_SPIKE'));
    assert.ok(scoreCongestion('17 9 * * MON').findings.some((f) => f.code === 'MONDAY_PEAK'));
  });

  it('flags sub-minute 6-field bursts', () => {
    const report = scoreCongestion('*/2 * * * * *');
    assert.ok(report.findings.some((f) => f.code === 'SUB_MINUTE_BURST'));
  });

  it('rewards well-jittered off-peak schedules with zero risk score', () => {
    const report = scoreCongestion('23 4 * * *');
    assert.equal(report.score, 0);
    assert.equal(report.level, 'low');
    assert.equal(report.suggestion, null);
    assert.ok(report.findings.some((f) => f.code === 'WELL_JITTERED'));
  });

  it('returns deterministic suggestions across repeated calls', () => {
    assert.equal(scoreCongestion('0 0 * * *').suggestion, scoreCongestion('0 0 * * *').suggestion);
  });

  it('ships only valid presets with unique ids', () => {
    const ids = new Set();
    for (const preset of PRESETS) {
      assert.ok(!ids.has(preset.id), `Duplicate preset id: ${preset.id}`);
      ids.add(preset.id);
      const res = validateCron(preset.expression);
      assert.equal(res.valid, true, `Preset "${preset.id}" is invalid: ${res.error}`);
    }
  });
});
