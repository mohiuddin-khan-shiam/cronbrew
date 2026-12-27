import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, it } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cronbrew.js');

function runCli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
}

describe('cronbrew CLI', () => {
  it('prints help and version with exit code 0', () => {
    const help = runCli(['--help']);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Commands:/);

    const ver = runCli(['--version']);
    assert.equal(ver.status, 0);
    assert.match(ver.stdout.trim(), /^\d+\.\d+\.\d+$/);
  });

  it('explains expressions in text and JSON modes', () => {
    const res = runCli(['explain', '23 4 * * *', '--json']);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.explanation, 'At 04:23.');
    assert.equal(data.congestion.score, 0);
  });

  it('simulates next runs with fixed start timestamp and timezone', () => {
    const res = runCli([
      'next',
      '17 * * * *',
      '--count',
      '2',
      '--start',
      '2026-07-01T10:00:00Z',
      '--tz',
      'UTC',
      '--json',
    ]);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.runs.length, 2);
    assert.equal(data.runs[0].iso, '2026-07-01T10:17:00.000Z');
    assert.equal(data.runs[1].iso, '2026-07-01T11:17:00.000Z');
  });

  it('validates expressions with exit code 0 for valid and 1 for invalid', () => {
    const ok = runCli(['validate', '*/15 * * * *']);
    assert.equal(ok.status, 0);
    assert.match(ok.stdout, /VALID/);

    const bad = runCli(['validate', '99 * * * *']);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /INVALID/);
  });

  it('enforces --max-score in audit command', () => {
    const fail = runCli(['audit', '0 0 * * *', '--max-score', '20']);
    assert.equal(fail.status, 1);
    assert.match(fail.stdout, /TOP_OF_HOUR_STORM/);

    const pass = runCli(['audit', '23 4 * * *', '--max-score', '20']);
    assert.equal(pass.status, 0);
  });

  it('lists presets and returns exit code 2 on usage errors', () => {
    const presets = runCli(['presets', '--json']);
    assert.equal(presets.status, 0);
    const parsed = JSON.parse(presets.stdout);
    assert.ok(parsed.presets.length >= 6);

    const noCmd = runCli([]);
    assert.equal(noCmd.status, 2);

    const unknown = runCli(['bogus', '* * * * *']);
    assert.equal(unknown.status, 2);

    const badTz = runCli(['next', '* * * * *', '--tz', 'No/Where']);
    assert.equal(badTz.status, 2);
  });
});
