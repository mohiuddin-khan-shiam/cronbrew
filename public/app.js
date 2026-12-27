/**
 * Browser UI controller for cronbrew Studio.
 * Imports the real shared ESM modules directly from ../src/index.js.
 */

import {
  DEFAULT_PREVIEW_TIMEZONES,
  PRESETS,
  explainCron,
  formatInTimezone,
  getNextRuns,
  parseCron,
  previewTimezones,
  scoreCongestion,
} from '../src/index.js';

const cronInput = document.getElementById('cron-input');
const tzSelect = document.getElementById('tz-select');
const countInput = document.getElementById('count-input');
const statusBadge = document.getElementById('status-badge');
const explanationBox = document.getElementById('explanation-box');
const warningsBox = document.getElementById('warnings-box');
const errorBox = document.getElementById('error-box');
const scorePill = document.getElementById('score-pill');
const meterWrap = document.getElementById('meter-wrap');
const meterFill = document.getElementById('meter-fill');
const congestionSummary = document.getElementById('congestion-summary');
const findingsList = document.getElementById('findings-list');
const suggestionBox = document.getElementById('suggestion-box');
const suggestionExpr = document.getElementById('suggestion-expr');
const applySuggestionBtn = document.getElementById('apply-suggestion');
const runsList = document.getElementById('runs-list');
const tzPreviewList = document.getElementById('tz-preview-list');
const tzPreviewWrap = document.getElementById('tz-preview-wrap');
const fieldGrid = document.getElementById('field-grid');
const presetsGrid = document.getElementById('presets-grid');
const copyBtn = document.getElementById('copy-btn');
const themeToggle = document.getElementById('theme-toggle');

let currentSuggestion = null;

function badgeClass(level) {
  if (level === 'critical') return 'badge badge-crit';
  if (level === 'high') return 'badge badge-high';
  if (level === 'moderate') return 'badge badge-warn';
  return 'badge badge-ok';
}

function meterColor(level) {
  if (level === 'critical') return 'var(--crit)';
  if (level === 'high') return 'var(--high)';
  if (level === 'moderate') return 'var(--warn)';
  return 'var(--ok)';
}

function renderFields(parsed) {
  fieldGrid.replaceChildren();
  const order = parsed.hasSeconds
    ? ['second', 'minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek']
    : ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'];

  for (const key of order) {
    const f = parsed.fields[key];
    const card = document.createElement('div');
    card.className = 'field-card';

    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = key;

    const raw = document.createElement('div');
    raw.className = 'raw';
    raw.textContent = f.raw;

    const vals = document.createElement('div');
    vals.className = 'vals';
    vals.textContent = f.isWildcard
      ? 'all values'
      : f.values.length > 10
        ? `${f.values.slice(0, 8).join(', ')} … (${f.values.length})`
        : f.values.join(', ');

    card.append(name, raw, vals);
    fieldGrid.append(card);
  }
}

function renderPresets() {
  presetsGrid.replaceChildren();
  for (const preset of PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';

    const code = document.createElement('code');
    code.textContent = preset.expression;

    const title = document.createElement('strong');
    title.textContent = preset.name;

    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = `${preset.category} · ${preset.note}`;

    btn.append(code, title, meta);
    btn.addEventListener('click', () => {
      cronInput.value = preset.expression;
      update();
    });
    presetsGrid.append(btn);
  }
}

function update() {
  const expr = cronInput.value;
  const tz = tzSelect.value;
  const count = Math.max(1, Math.min(25, Number.parseInt(countInput.value, 10) || 6));

  let parsed;
  try {
    parsed = parseCron(expr);
  } catch (err) {
    statusBadge.className = 'badge badge-crit';
    statusBadge.textContent = 'Invalid';
    errorBox.hidden = false;
    errorBox.textContent = err instanceof Error ? err.message : String(err);
    warningsBox.hidden = true;
    explanationBox.textContent = 'Enter a valid 5-field or 6-field cron expression.';
    runsList.replaceChildren();
    tzPreviewList.replaceChildren();
    tzPreviewWrap.hidden = true;
    fieldGrid.replaceChildren();
    findingsList.replaceChildren();
    suggestionBox.hidden = true;
    return;
  }

  errorBox.hidden = true;
  statusBadge.className = 'badge badge-ok';
  statusBadge.textContent = `Valid ${parsed.fieldCount}-field`;
  explanationBox.textContent = explainCron(parsed);

  if (parsed.warnings.length > 0) {
    warningsBox.hidden = false;
    warningsBox.textContent = parsed.warnings.join(' ');
  } else {
    warningsBox.hidden = true;
  }

  const audit = scoreCongestion(parsed);
  scorePill.className = badgeClass(audit.level);
  scorePill.textContent = `${audit.score} / 100 · ${audit.level}`;
  meterWrap.setAttribute('aria-valuenow', String(audit.score));
  meterFill.style.width = `${audit.score}%`;
  meterFill.style.background = meterColor(audit.level);
  congestionSummary.textContent = audit.summary;

  findingsList.replaceChildren();
  for (const f of audit.findings) {
    const li = document.createElement('li');
    li.textContent = `${f.code}: ${f.message}`;
    findingsList.append(li);
  }

  currentSuggestion = audit.suggestion;
  if (currentSuggestion) {
    suggestionBox.hidden = false;
    suggestionExpr.textContent = currentSuggestion;
  } else {
    suggestionBox.hidden = true;
  }

  const sim = getNextRuns(parsed, { count, timeZone: tz });
  runsList.replaceChildren();
  for (const d of sim.runs) {
    const li = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = formatInTimezone(d, tz);
    li.append(code);
    runsList.append(li);
  }
  if (sim.runs.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No upcoming run found within the search horizon.';
    runsList.append(li);
  }

  if (sim.runs[0]) {
    tzPreviewWrap.hidden = false;
    tzPreviewList.replaceChildren();
    for (const item of previewTimezones(sim.runs[0], DEFAULT_PREVIEW_TIMEZONES)) {
      const li = document.createElement('li');
      const zone = document.createElement('span');
      zone.textContent = item.timeZone;
      const val = document.createElement('code');
      val.textContent = item.formatted;
      li.append(zone, val);
      tzPreviewList.append(li);
    }
  } else {
    tzPreviewWrap.hidden = true;
  }

  renderFields(parsed);
}

cronInput.addEventListener('input', update);
tzSelect.addEventListener('change', update);
countInput.addEventListener('input', update);

applySuggestionBtn.addEventListener('click', () => {
  if (currentSuggestion) {
    cronInput.value = currentSuggestion;
    update();
  }
});

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cronInput.value);
    copyBtn.textContent = 'Copied';
    setTimeout(() => {
      copyBtn.textContent = 'Copy';
    }, 1200);
  } catch {
    copyBtn.textContent = 'Select & copy';
  }
});

themeToggle.addEventListener('click', () => {
  const root = document.documentElement;
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  themeToggle.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
});

renderPresets();
update();
