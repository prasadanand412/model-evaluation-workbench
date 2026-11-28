# Working in this repository

Read [the authoritative specification](docs/specification.html), [scope](docs/product-scope.md), and the relevant contract or test plan before editing. The bootstrap exposes a placeholder only. Implement features only under a subsequent task. Never invent requirements, silently expand scope, or introduce a backend or database without explicit approval.

Use React and accessible HTML for presentation, Vite for static assets, Papa Parse for CSV, Vitest for unit checks, and Playwright for browser flows. Keep calculations deterministic in plain TypeScript. Keep file access, CSV serialization and UI state outside the engine. Use strict types, narrow unknown inputs, and avoid implicit numeric conversion of identifiers. Use PascalCase for components, camelCase for functions, and named domain concepts for counts and denominators.

Never send imported values to external services, analytics, URLs or logs. Report invalid rows, unmatched IDs and conflicting labels. Preserve keyboard operation, visible focus, text labels and clear empty states. Add tests for every meaningful engine change. Use synthetic fixtures only.

Keep diffs scoped. Inspect Git status before changes; do not overwrite unrelated work. Do not commit, push, publish, change licensing or change public contracts without authorization. Update affected docs and tests together. Done means relevant checks ran, behavior matches the specification, and the report states any failures or outstanding decisions. Never claim an unverified feature works.
