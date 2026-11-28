# Testing strategy

The bootstrap unit check protects the supplied fixture files against drift. The browser smoke test checks only the placeholder. Future product changes need the following acceptance coverage.

- Parser: UTF-8, quoted fields, mapped headers, empty files, duplicates, leading zeros, single-class runs, invalid labels, nonfinite and out-of-range scores. Check row diagnostics.
- Engine: threshold ties including 0 and 1, all four confusion counts, zero-denominator conventions, group membership and cutoff changes. Test shuffled IDs, partial overlap, no overlap and conflicting labels.
- Integration: changing a cutoff must update summaries, inspector and exported rows together. Export must include settings and match the selected count, including empty groups.
- Playwright: demo → errors → inspect; local file → mapping → validation; second run → unmatched rows → group export. Verify keyboard-only controls, focus, text labels and error announcements.
- Privacy: use unique synthetic markers; assert that imports, selections and exports do not send values to a network endpoint, URL or telemetry. Measure supported file sizes before promising capacity.

At 0.50 both fixture runs score 18/20. A has TP=2, FP=0, FN=2, TN=16; B has TP=4, FP=2, FN=0, TN=14. B fixes scene-03 and scene-04 and introduces mistakes on scene-05 and scene-06. Both correct=16 and both wrong=0. At A=0.40, scene-03 becomes correct and scene-05 becomes a false alarm; A stays at 18/20.

The comparison tests cover exact IDs and ordering, unmatched examples, shared-label conflicts, malformed inputs, and partition invariants. The fixture integration imports both original CSVs, evaluates each at 0.50, and checks every group member against a reference computed directly from the CSV values.

Paired-metrics tests use partially overlapping runs whose full-run accuracies differ from the shared-subset accuracies. They also check signed differences, zero denominators, threshold-specific labels, and the absence of paired aggregates for unavailable comparisons. The fixture test verifies counts and metrics independently from the CSV values and against the existing single-run outputs for the full overlap.
