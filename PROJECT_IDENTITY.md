# Project Identity — `cronbrew`

- **Name:** `cronbrew`
- **Language:** JavaScript (ES Modules, zero runtime dependencies)
- **Category:** Developer Tools / Scheduling / CI Hygiene
- **License:** MIT (`2026 S. M. Mohiuddin Khan Shiam`)
- **Primary Maintainer:** S. M. Mohiuddin Khan Shiam
- **Core Capabilities:**
  - 5-field and 6-field cron parser & validator with `@alias` support
  - Plain-English expression explainer
  - Leap-year & month-end safe next-N-runs simulator with IANA timezone previews
  - GitHub Actions / Linux / cluster congestion scorer flagging round-minute storms
  - Zero-dependency CLI (`bin/cronbrew.js`) and responsive browser studio (`public/`) powered by the exact same `src/` modules
- **Test Framework:** Built-in `node:test` + `node:assert/strict` (runs offline, zero installs)
- **Supported Runtime:** Node.js `>=20.0.0` (verified on Node v24.22.1)
