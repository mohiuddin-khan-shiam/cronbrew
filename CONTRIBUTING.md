# Contributing to cronbrew

Thank you for contributing! `cronbrew` stays intentionally lightweight with zero mandatory runtime dependencies.

## Development Workflow

1. Fork the repository and create a branch from `main`.
2. Make focused changes inside `src/`, `bin/`, `public/`, or `tests/`.
3. Keep `public/app.js` importing directly from `../src/index.js` — do not duplicate parser or scoring logic.
4. Run verification before opening a pull request:
   ```bash
   npm run check
   node --test tests/*.test.js
   ```
5. Update `CHANGELOG.md` under `Unreleased` for user-visible changes.

## Standards

- Pure ES Modules (`"type": "module"`), Node.js `>=20`.
- Clear JSDoc comments for public functions and errors.
- Tests must be deterministic (pass an explicit `start` timestamp to `getNextRuns`).
- Never introduce runtime dependencies for functionality covered by modern Node/browser APIs.
