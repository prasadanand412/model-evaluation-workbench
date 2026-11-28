# Architecture

The static page bundles UI and browser-side dependencies. Planned processing flows from File → Papa Parse string records → mapping and validation → typed run → exact-ID alignment → thresholding and grouping → selectable rows and CSV export.

The import adapter owns encoding, quoting, row diagnostics and mapping; parsing must preserve ID strings. The engine accepts validated data and cutoffs only, returns unmatched sets and conflicts separately, and computes deterministic counts and memberships. React owns current runs, thresholds and selection. Summaries, inspector rows and export all derive from the same selection. Export locally serializes rows with run names, labels, scores, predictions, group and cutoffs.

The bootstrap starts in src/app. Introduce src/features, src/components, src/engine, src/types, src/lib and src/styles when the first real file needs each boundary. Avoid placeholder directories. Keep imported values in browser memory. GitHub Pages can serve the static build using relative asset paths; deployment is a future release task.
