#!/usr/bin/env node
/**
 * cronbrew CLI — zero-dependency cron expression validator, explainer,
 * next-run simulator, congestion auditor, and preset browser.
 */

import {
  DEFAULT_PREVIEW_TIMEZONES,
  PRESETS,
  VERSION,
  explainCron,
  formatInTimezone,
  getNextRuns,
  isValidTimezone,
  parseCron,
  previewTimezones,
  scoreCongestion,
  validateCron,
} from '../src/index.js';

const HELP = `cronbrew v${VERSION} — Zero-dependency cron studio & congestion auditor

Usage:
  cronbrew <command> [expression] [options]

Commands:
  explain  <expr>   Parse and explain a 5- or 6-field cron expression (or @alias)
  next     <expr>   Simulate upcoming execution times across timezones
  validate <expr>   Validate syntax and calendar reachability (exit 1 if invalid)
  audit    <expr>   Score GitHub Actions / Linux / cluster congestion risk
  presets           List curated low-congestion cron presets

Options:
  -n, --count <num>       Number of runs for "next" (default: 5, max: 500)
  -t, --tz <iana>         IANA timezone for "next" (default: UTC)
  -s, --start <iso>       Reference start timestamp in ISO-8601 format
  -m, --max-score <num>   Exit 1 in "audit" if congestion score exceeds <num>
      --json              Emit machine-readable JSON output
  -v, --version           Print version
  -h, --help              Show this help message
`;

/**
 * Parse CLI argv into command, positional args, and options.
 * @param {string[]} argv
 */
function parseArgs(argv) {
  const options = {
    count: 5,
    tz: 'UTC',
    start: undefined,
    maxScore: undefined,
    json: false,
    help: false,
    version: false,
  };
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-v' || arg === '--version') {
      options.version = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '-n' || arg === '--count') {
      const val = argv[++i];
      if (val === undefined || !/^\d+$/.test(val)) {
        throw new UsageError('Option --count requires a non-negative integer');
      }
      options.count = Number.parseInt(val, 10);
    } else if (arg === '-t' || arg === '--tz') {
      const val = argv[++i];
      if (!val || !isValidTimezone(val)) {
        throw new UsageError(`Option --tz requires a valid IANA timezone (got "${val ?? ''}")`);
      }
      options.tz = val;
    } else if (arg === '-s' || arg === '--start') {
      const val = argv[++i];
      const dt = val ? new Date(val) : new Date(NaN);
      if (Number.isNaN(dt.getTime())) {
        throw new UsageError(`Option --start requires a valid ISO-8601 timestamp (got "${val ?? ''}")`);
      }
      options.start = dt;
    } else if (arg === '-m' || arg === '--max-score') {
      const val = argv[++i];
      if (val === undefined || !/^\d+$/.test(val)) {
        throw new UsageError('Option --max-score requires an integer between 0 and 100');
      }
      options.maxScore = Number.parseInt(val, 10);
    } else if (arg === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    } else if (arg.startsWith('-') && positionals.length === 0) {
      throw new UsageError(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  return { command: positionals[0], rest: positionals.slice(1), options };
}

class UsageError extends Error {}

function printJson(payload) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function main() {
  let parsedArgs;
  try {
    parsedArgs = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exitCode = 2;
    return;
  }

  const { command, rest, options } = parsedArgs;

  if (options.version) {
    process.stdout.write(`${options.json ? JSON.stringify({ version: VERSION }) : VERSION}\n`);
    return;
  }

  if (options.help || !command) {
    process.stdout.write(HELP);
    process.exitCode = options.help ? 0 : 2;
    return;
  }

  if (command === 'presets') {
    if (options.json) {
      printJson({ presets: PRESETS });
      return;
    }
    for (const p of PRESETS) {
      const audit = scoreCongestion(p.expression);
      process.stdout.write(
        `${p.expression.padEnd(18)} [${audit.level.toUpperCase().padEnd(8)} ${String(audit.score).padStart(3)}]  ${p.name}\n  ${p.note}\n`,
      );
    }
    return;
  }

  const expr = rest.join(' ').trim();
  if (!expr) {
    process.stderr.write(`Error: Command "${command}" requires a cron expression.\n`);
    process.exitCode = 2;
    return;
  }

  if (command === 'validate') {
    const res = validateCron(expr);
    if (options.json) {
      printJson({
        expression: expr,
        valid: res.valid,
        fieldCount: res.parsed?.fieldCount ?? null,
        normalized: res.parsed?.normalized ?? null,
        error: res.error ?? null,
        warnings: res.warnings,
      });
    } else if (res.valid) {
      process.stdout.write(`VALID (${res.parsed.fieldCount}-field): ${res.parsed.normalized}\n`);
      for (const w of res.warnings) {
        process.stdout.write(`  Warning: ${w}\n`);
      }
    } else {
      process.stderr.write(`INVALID: ${res.error}\n`);
    }
    process.exitCode = res.valid ? 0 : 1;
    return;
  }

  let parsed;
  try {
    parsed = parseCron(expr);
  } catch (err) {
    if (options.json) {
      printJson({ expression: expr, valid: false, error: err.message });
    } else {
      process.stderr.write(`Error: ${err.message}\n`);
    }
    process.exitCode = 1;
    return;
  }

  if (command === 'explain') {
    const explanation = explainCron(parsed);
    const congestion = scoreCongestion(parsed);
    if (options.json) {
      printJson({
        expression: parsed.input,
        normalized: parsed.normalized,
        fieldCount: parsed.fieldCount,
        explanation,
        warnings: parsed.warnings,
        congestion: {
          score: congestion.score,
          level: congestion.level,
          suggestion: congestion.suggestion,
        },
      });
      return;
    }
    process.stdout.write(`Expression : ${parsed.input}\n`);
    if (parsed.aliasUsed) {
      process.stdout.write(`Expanded   : ${parsed.normalized}\n`);
    }
    process.stdout.write(`Meaning    : ${explanation}\n`);
    process.stdout.write(`Congestion : ${congestion.score}/100 (${congestion.level})\n`);
    for (const w of parsed.warnings) {
      process.stdout.write(`Warning    : ${w}\n`);
    }
    if (congestion.suggestion) {
      process.stdout.write(`Suggestion : ${congestion.suggestion}\n`);
    }
    return;
  }

  if (command === 'next') {
    const sim = getNextRuns(parsed, {
      count: options.count,
      start: options.start,
      timeZone: options.tz,
    });
    if (options.json) {
      printJson({
        expression: parsed.input,
        normalized: parsed.normalized,
        timeZone: sim.timeZone,
        exhausted: sim.exhausted,
        runs: sim.runs.map((d) => ({
          iso: d.toISOString(),
          formatted: formatInTimezone(d, sim.timeZone),
        })),
        nextRunTimezones: sim.runs[0] ? previewTimezones(sim.runs[0], DEFAULT_PREVIEW_TIMEZONES) : [],
      });
      return;
    }
    process.stdout.write(`Next ${sim.runs.length} run(s) for "${parsed.input}" in ${sim.timeZone}:\n`);
    for (const d of sim.runs) {
      process.stdout.write(`  - ${formatInTimezone(d, sim.timeZone)}  (${d.toISOString()})\n`);
    }
    if (sim.exhausted) {
      process.stdout.write('Note: search horizon reached before finding all requested runs.\n');
    }
    return;
  }

  if (command === 'audit') {
    const report = scoreCongestion(parsed);
    const exceeded = options.maxScore !== undefined && report.score > options.maxScore;
    if (options.json) {
      printJson({
        ...report,
        warnings: parsed.warnings,
        maxScore: options.maxScore ?? null,
        passed: !exceeded,
      });
    } else {
      process.stdout.write(`Expression : ${parsed.input}\n`);
      process.stdout.write(`Score      : ${report.score}/100 (${report.level.toUpperCase()})\n`);
      process.stdout.write(`Summary    : ${report.summary}\n`);
      for (const f of report.findings) {
        process.stdout.write(`  [${f.severity.toUpperCase()}] ${f.code}: ${f.message}\n`);
      }
      if (report.suggestion) {
        process.stdout.write(`Suggested  : ${report.suggestion}\n`);
      }
    }
    process.exitCode = exceeded ? 1 : 0;
    return;
  }

  process.stderr.write(`Error: Unknown command "${command}". Run "cronbrew --help" for usage.\n`);
  process.exitCode = 2;
}

main();
