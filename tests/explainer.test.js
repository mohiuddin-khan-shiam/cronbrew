import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { explainCron } from '../src/index.js';

describe('explainCron', () => {
  it('explains common 5-field expressions clearly', () => {
    assert.equal(explainCron('* * * * *'), 'Every minute.');
    assert.equal(explainCron('*/15 * * * *'), 'Every 15 minutes.');
    assert.equal(explainCron('0 * * * *'), 'At the top of every hour.');
    assert.equal(explainCron('23 4 * * *'), 'At 04:23.');
    assert.match(explainCron('43 8 * * MON-FRI'), /08:43.*weekdays/i);
    assert.match(explainCron('0 10 * * SAT,SUN'), /weekends/i);
    assert.match(explainCron('19 3 2 * *'), /03:19.*2nd/);
    assert.match(explainCron('11 6 29 FEB *'), /06:11.*29th.*February/);
  });

  it('explains OR semantics when both DOM and DOW are set', () => {
    const text = explainCron('0 9 13 * FRI');
    assert.match(text, /13th day of the month or on Friday/);
  });

  it('explains 6-field second-level expressions', () => {
    assert.equal(explainCron('*/10 * * * * *'), 'Every 10 seconds.');
    assert.equal(explainCron('30 15 8 * * *'), 'At 08:15:30.');
    assert.equal(explainCron('* * * * * *'), 'Every second.');
  });
});
