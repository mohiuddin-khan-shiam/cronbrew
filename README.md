# cronbrew

Zero-dependency browser cron expression studio, Node.js ES Module parser, plain-English explainer, next-N-runs simulator, and GitHub Actions/Linux/cluster congestion auditor.

## Features

- **5- and 6-field cron parser & validator** (`minute hour dom mon dow` or `second minute hour dom mon dow`) with `@hourly`, `@daily`, `@midnight`, `@weekly`, `@monthly`, `@yearly`, and `@annually` aliases.
- **Full syntax support:** wildcards (`*`), lists (`,`), ranges (`-`), steps (`*/15`, `0-20/5`, `5/10`), case-insensitive month/weekday names (`JAN`–`DEC`, `SUN`–`SAT`), and Sunday normalization (`7` → `0`).
- **Plain-English explainer:** converts expressions into readable sentences and highlights POSIX/Vixie OR semantics when both day-of-month and day-of-week are restricted.
- **Timezone-aware next-N-runs simulator:** uses built-in `Intl.DateTimeFormat`, accurately skips non-leap century years (e.g., `2100`), handles short months (`0 0 31 * *`), and terminates cleanly on impossible dates (`0 0 31 2 *`).
- **Congestion storm scorer:** flags `0 * * * *`, `0 0 * * *`, quarter-hour spikes, every-minute cadences, first-of-month bursts, and Monday morning peaks — and suggests deterministic non-round alternatives.
- **Shared browser UI & CLI:** `public/app.js` imports directly from `../src/index.js` with zero duplicated logic.

## Quick Start

Requires Node.js `>=20` with zero runtime `npm install` needed.

```bash
# Run the test suite
node --test tests/*.test.js

# Syntax check all ES modules
npm run check

# CLI examples
node ./bin/cronbrew.js explain "23 4 * * *"
node ./bin/cronbrew.js validate "0 9 * * MON-FRI"
node ./bin/cronbrew.js next "17 * * * *" --count 5 --tz Asia/Dhaka
node ./bin/cronbrew.js audit "0 0 * * *" --max-score 20
node ./bin/cronbrew.js presets
```

Add `--json` to any CLI command for machine-readable output.

### CLI Exit Codes

| Code | Meaning |
| ---- | ------- |
| `0` | Success / valid expression / audit score within `--max-score` |
| `1` | Invalid expression or audit score exceeded `--max-score` |
| `2` | Usage error (missing command, unknown flag, invalid timezone/timestamp) |

### Running the Web Studio Locally

Because `public/app.js` imports `../src/index.js` as a native ES module, serve the repository root over HTTP and open `/public/`:

```bash
python3 -m http.server 8080
# Open http://localhost:8080/public/
```

## Library API

```js
import {
  parseCron,
  validateCron,
  explainCron,
  getNextRuns,
  previewTimezones,
  scoreCongestion,
  PRESETS,
} from './src/index.js';

const parsed = parseCron('11 6 29 FEB *');
console.log(explainCron(parsed));
console.log(getNextRuns(parsed, { count: 2, start: new Date('2096-03-01T00:00:00Z') }).runs);
console.log(scoreCongestion('0 0 * * *'));
```

## Standard Cron Semantics Note

When **both** day-of-month and day-of-week are restricted (neither is `*`), standard POSIX/Vixie cron triggers when **either** field matches (OR logic). `cronbrew` follows this standard behavior and emits a warning so schedules never surprise you.

## License

MIT © 2026 S. M. Mohiuddin Khan Shiam. See [LICENSE](LICENSE).
