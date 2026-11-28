# Evaluation methodology

Predict class 1 exactly when score >= threshold. Start each cutoff at 0.50, accept [0,1], and show both cutoffs in paired views. Changing a cutoff can change labels even with identical scores. Avoid interpreting a difference at different cutoffs as a model improvement. Tune thresholds on validation data and reserve separate data for final evaluation.

| Actual | Predicted | Count |
|---|---|---|
| 1 | 1 | TP |
| 0 | 1 | FP |
| 0 | 0 | TN |
| 1 | 0 | FN |

Accuracy = (TP + TN) / N. Precision = TP / (TP + FP). Recall = TP / (TP + FN). F1 is the harmonic mean of precision and recall, calculated as 2TP / (2TP + FP + FN). Precision, recall, and F1 return zero when their denominator is zero. Empty runs are rejected, so accuracy always has a positive denominator. Metrics are unrounded ratios. Display counts and denominators alongside percentages.

## Single-run API

Import evaluatePredictions and DEFAULT_THRESHOLD from src/features/evaluation/index.ts. Pass a readonly array of validated PredictionRecord values and an optional threshold. The inclusive cutoff defaults to 0.50. Success returns the threshold, total, confusion counts, four metrics, and ordered predictions with the original IDs. Failure returns INVALID_THRESHOLD or EMPTY_DATASET with a diagnostic message. Input records remain intact. Record validation belongs to the import module.

## Paired evaluation

For pairs N is the number of shared validated IDs with consistent ground truth. Compare A and B against that same truth. Wrong/correct means fixed by B; correct/wrong means new mistake in B; wrong/wrong and correct/correct form the other two groups. Membership is exclusive and exhaustive. Keep all four groups selectable at zero count. Show A-only and B-only cases separately.

### Two-run API

Import `compareEvaluatedRuns(a, b)` from `src/features/comparison/index.ts`. Pass successful evaluation results or their threshold, total, and predictions fields. Matching is exact and case-sensitive. Shared pairs and A-only records follow A's order. B-only records follow B's order. Both thresholds are returned and grouping uses the supplied predicted labels.

The result has one of four statuses.

| Status | Meaning |
|---|---|
| success | Shared pairs and unmatched records are available with counts. Each shared pair appears in exactly one of four groups. |
| blocked | At least one shared ID has conflicting ground truth. Alignment still includes all shared pairs, unmatched records, and each conflict with both labels. |
| not-comparable | Runs share zero IDs. Alignment includes the full unmatched sets. |
| invalid | A run has an empty or malformed prediction array, a mismatched total, an invalid threshold or prediction, or a duplicate ID. The first issue identifies the offending run and, for row errors, the zero-based prediction index. |

Groups are available only on success. The module uses threshold, total, and prediction data. Per-run confusion matrices and metrics are outside the comparison input.

### Metrics on shared examples

A successful comparison exposes `pairedMetrics` with accuracy, precision, recall, and F1. Each metric has `runA`, `runB`, and an unrounded signed `difference` equal to B minus A. These values describe the observed shared examples. The denominators come from the shared population and each run's `pairedConfusionMatrices` counts. The two matrices each sum to `alignment.sharedCount`.

The engine counts outcomes from the existing aligned predictions and uses the same formulas and zero-denominator policy as single-run evaluation. A-only and B-only examples stay in the alignment diagnostics. Blocked, non-comparable, and invalid results omit paired aggregates.
