# Changelog

All notable changes to `cronbrew` will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-27

### Added
- Zero-dependency 5-field and 6-field cron parser and validator (`src/parser.js`) supporting lists, ranges, steps, month/weekday names, Sunday `7 -> 0` normalization, and `@alias` macros.
- Plain-English expression explainer (`src/explainer.js`) including POSIX/Vixie DOM/DOW OR-semantics messaging.
- Timezone-aware next-N-runs simulator (`src/scheduler.js`) with leap-year/century handling and multi-timezone previews.
- Congestion risk scorer (`src/congestion.js`) detecting round-minute, midnight UTC, quarter-hour, every-minute, first-of-month, Monday peak, and sub-minute bursts with deterministic jittered suggestions.
- Curated production presets (`src/presets.js`).
- CLI (`bin/cronbrew.js`) supporting `explain`, `next`, `validate`, `audit`, and `presets` with `--json` output and documented exit codes.
- Responsive dark/light browser Studio (`public/`) sharing the exact same `src/` ES modules.
- Built-in `node:test` suite (`tests/`) covering parser, explainer, scheduler, congestion scorer, presets, and CLI exit codes.
