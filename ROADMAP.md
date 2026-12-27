# Roadmap

Planned improvements for future releases (subject to community feedback):

- **Quartz / AWS EventBridge dialect toggle** (`?`, `L`, `W`, `#` modifiers with explicit compatibility warnings).
- **Bulk audit mode** (`cronbrew audit-workflows .github/workflows/`) to scan YAML `schedule:` blocks for congestion spikes and suggest per-file jitter.
- **Shareable URL hash state** in the web studio so teams can link directly to an expression + timezone view.
- **Visual 24-hour / 7-day execution timeline heatmap** inside `public/`.
- **Optional ESLint verification** when run with dev dependencies in CI.
