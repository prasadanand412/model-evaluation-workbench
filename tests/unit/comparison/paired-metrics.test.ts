import { expect, test } from 'vitest';
import {
  compareEvaluatedRuns,
  type ComparisonRun,
} from '../../../src/features/comparison';
import { evaluatePredictions } from '../../../src/features/evaluation';
import type { PredictionRecord } from '../../../src/types/prediction';

function evaluate(rows: [string, 0 | 1, number][], threshold = 0.5) {
  const records: PredictionRecord[] = rows.map(
    ([exampleId, trueLabel, score]) => ({ exampleId, trueLabel, score }),
  );
  const outcome = evaluatePredictions(records, threshold);
  if (!outcome.ok) throw new Error(outcome.error.message);
  return outcome.result;
}

function compare(a: ComparisonRun, b: ComparisonRun) {
  const outcome = compareEvaluatedRuns(a, b);
  if (outcome.status !== 'success') throw new Error('Expected aligned runs');
  for (const counts of Object.values(outcome.pairedConfusionMatrices)) {
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      outcome.alignment.sharedCount,
    );
  }
  for (const metric of Object.values(outcome.pairedMetrics)) {
    expect(metric.difference).toBe(metric.runB - metric.runA);
    expect(Object.values(metric).every(Number.isFinite)).toBe(true);
  }
  return outcome;
}

test('uses only shared IDs with shuffled rows and different dataset sizes', () => {
  const a = evaluate([
    ['a-only', 1, 0.9],
    ['one', 1, 0.9],
    ['two', 1, 0.1],
    ['three', 0, 0.1],
  ]);
  const b = evaluate([
    ['three', 0, 0.9],
    ['b-only-2', 1, 0.1],
    ['two', 1, 0.9],
    ['b-only-1', 0, 0.9],
    ['one', 1, 0.9],
  ]);
  const result = compare(a, b);
  expect(result.alignment).toMatchObject({
    sharedCount: 3,
    aOnlyCount: 1,
    bOnlyCount: 2,
  });
  expect(result.pairedConfusionMatrices).toEqual({
    runA: {
      truePositive: 1,
      falsePositive: 0,
      trueNegative: 1,
      falseNegative: 1,
    },
    runB: {
      truePositive: 2,
      falsePositive: 1,
      trueNegative: 0,
      falseNegative: 0,
    },
  });
  expect(a.metrics.accuracy).toBe(3 / 4);
  expect(b.metrics.accuracy).toBe(2 / 5);
  expect(result.pairedMetrics).toEqual({
    accuracy: { runA: 2 / 3, runB: 2 / 3, difference: 0 },
    precision: { runA: 1, runB: 2 / 3, difference: 2 / 3 - 1 },
    recall: { runA: 1 / 2, runB: 1, difference: 1 / 2 },
    f1: { runA: 2 / 3, runB: 4 / 5, difference: 4 / 5 - 2 / 3 },
  });
});

test('reports signed differences for perfect and completely incorrect runs', () => {
  const perfect = evaluate([
    ['p', 1, 1],
    ['n', 0, 0],
  ]);
  const incorrect = evaluate([
    ['p', 1, 0],
    ['n', 0, 1],
  ]);
  for (const metric of Object.values(
    compare(perfect, incorrect).pairedMetrics,
  )) {
    expect(metric).toEqual({ runA: 1, runB: 0, difference: -1 });
  }
  for (const metric of Object.values(
    compare(incorrect, perfect).pairedMetrics,
  )) {
    expect(metric).toEqual({ runA: 0, runB: 1, difference: 1 });
  }
});

test('returns finite zero precision, recall, and F1 for zero denominators', () => {
  const neither = evaluate([['n', 0, 0]]);
  const falsePositive = evaluate([['n', 0, 1]]);
  const missed = evaluate([['p', 1, 0]]);
  const detected = evaluate([['p', 1, 1]]);
  const zero = { runA: 0, runB: 0, difference: 0 };
  expect(compare(neither, falsePositive).pairedMetrics).toEqual({
    accuracy: { runA: 1, runB: 0, difference: -1 },
    precision: zero,
    recall: zero,
    f1: zero,
  });
  expect(compare(missed, detected).pairedMetrics).toEqual({
    accuracy: { runA: 0, runB: 1, difference: 1 },
    precision: { runA: 0, runB: 1, difference: 1 },
    recall: { runA: 0, runB: 1, difference: 1 },
    f1: { runA: 0, runB: 1, difference: 1 },
  });
});

test('honors each run cutoff and the labels already supplied', () => {
  const a = evaluate([['p', 1, 0.5]], 0.75);
  const b = evaluate([['p', 1, 0.5]], 0.25);
  const result = compare(a, b);
  expect(result).toMatchObject({ thresholdA: 0.75, thresholdB: 0.25 });
  expect(result.pairedMetrics.accuracy).toEqual({
    runA: 0,
    runB: 1,
    difference: 1,
  });

  // Keep the evaluated labels and change the score metadata to prove it is not reapplied.
  const suppliedA = { ...a, predictions: [{ ...a.predictions[0], score: 1 }] };
  const suppliedB = { ...b, predictions: [{ ...b.predictions[0], score: 0 }] };
  expect(compare(suppliedA, suppliedB).pairedMetrics).toEqual(
    result.pairedMetrics,
  );
});

test('omits paired aggregates for conflicts, disjoint IDs, and invalid input', () => {
  const a = evaluate([
    ['p', 1, 1],
    ['q', 1, 1],
  ]);
  const conflict = evaluate([
    ['p', 0, 0],
    ['q', 1, 1],
  ]);
  const disjoint = evaluate([['n', 0, 0]]);
  const invalid = { ...conflict, total: 0 };
  for (const [b, status] of [
    [conflict, 'blocked'],
    [disjoint, 'not-comparable'],
    [invalid, 'invalid'],
  ] as const) {
    const result = compareEvaluatedRuns(a, b);
    expect(result.status).toBe(status);
    expect(result).not.toHaveProperty('pairedMetrics');
    expect(result).not.toHaveProperty('pairedConfusionMatrices');
  }
});
