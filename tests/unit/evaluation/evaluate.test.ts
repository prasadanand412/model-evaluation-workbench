import { expect, test } from 'vitest';
import { evaluatePredictions } from '../../../src/features/evaluation';
import type { PredictionRecord } from '../../../src/types/prediction';

function evaluate(records: readonly PredictionRecord[], threshold?: number) {
  const outcome = evaluatePredictions(records, threshold);
  if (!outcome.ok) throw new Error(outcome.error.message);
  return outcome.result;
}

function records(...pairs: [0 | 1, number][]): PredictionRecord[] {
  return pairs.map(([trueLabel, score], index) => ({
    exampleId: String(index).padStart(3, '0'),
    trueLabel,
    score,
  }));
}

test('a score equal to the default threshold counts as a true positive for a positive example', () => {
  const result = evaluate([
    { exampleId: 'boundary-01', trueLabel: 1, score: 0.5 },
  ]);
  expect(result.threshold).toBe(0.5);
  expect(result.predictions[0].predictedLabel).toBe(1);
  expect(result.confusionMatrix.truePositive).toBe(1);
});

test('a score equal to the threshold counts as a false positive for a negative example', () => {
  const result = evaluate(records([0, 0.5]), 0.5);
  expect(result.predictions[0].predictedLabel).toBe(1);
  expect(result.confusionMatrix.falsePositive).toBe(1);
});

test.each([
  { threshold: 0, labels: [1, 1, 1] },
  { threshold: 1, labels: [0, 0, 1] },
  { threshold: 0.75, labels: [0, 0, 1] },
])(
  'classifies scores 0, 0.5, and 1 at threshold $threshold',
  ({ threshold, labels }) => {
    const result = evaluate(records([0, 0], [0, 0.5], [1, 1]), threshold);
    expect(result.threshold).toBe(threshold);
    expect(
      result.predictions.map(({ predictedLabel }) => predictedLabel),
    ).toEqual(labels);
  },
);

test.each([
  { name: 'only TP', input: records([1, 0.9]), expected: [1, 0, 0, 0] },
  { name: 'only FP', input: records([0, 0.9]), expected: [0, 1, 0, 0] },
  { name: 'only TN', input: records([0, 0.1]), expected: [0, 0, 1, 0] },
  { name: 'only FN', input: records([1, 0.1]), expected: [0, 0, 0, 1] },
  {
    name: 'all four',
    input: records([1, 0.51], [0, 0.9], [0, 0.1], [1, 0.49]),
    expected: [1, 1, 1, 1],
  },
  {
    name: 'all negative predictions',
    input: records([1, 0.3], [0, 0.1]),
    expected: [0, 0, 1, 1],
  },
  {
    name: 'all positive predictions',
    input: records([1, 0.9], [0, 0.7]),
    expected: [1, 1, 0, 0],
  },
  {
    name: 'single-class run',
    input: records([1, 0.9], [1, 0.3]),
    expected: [1, 0, 0, 1],
  },
])(
  'counts $name and satisfies the population invariants',
  ({ input, expected }) => {
    const result = evaluate(input);
    const { truePositive, falsePositive, trueNegative, falseNegative } =
      result.confusionMatrix;
    expect(result.total).toBe(input.length);
    expect([truePositive, falsePositive, trueNegative, falseNegative]).toEqual(
      expected,
    );
    expect(truePositive + falseNegative + falsePositive + trueNegative).toBe(
      result.total,
    );
    expect(truePositive + falseNegative).toBe(
      input.filter((row) => row.trueLabel === 1).length,
    );
    expect(falsePositive + trueNegative).toBe(
      input.filter((row) => row.trueLabel === 0).length,
    );
    expect(Object.values(result.metrics).every(Number.isFinite)).toBe(true);
  },
);

test.each([-0.01, 1.01, NaN, Infinity, -Infinity])(
  'rejects invalid threshold %s',
  (threshold) => {
    expect(evaluatePredictions(records([1, 0.9]), threshold)).toMatchObject({
      ok: false,
      error: { category: 'INVALID_THRESHOLD', threshold },
    });
  },
);

test('rejects an empty run', () => {
  expect(evaluatePredictions([])).toMatchObject({
    ok: false,
    error: { category: 'EMPTY_DATASET' },
  });
});

test('preserves exact IDs and row order without mutating input', () => {
  const input = Object.freeze([
    Object.freeze({ exampleId: 'β-002', trueLabel: 0, score: 0.49 } as const),
    Object.freeze({ exampleId: '0001', trueLabel: 1, score: 0.5 } as const),
    Object.freeze({ exampleId: 'A,1', trueLabel: 0, score: 0.51 } as const),
  ]);
  expect(evaluate(input).predictions).toEqual([
    { ...input[0], predictedLabel: 0 },
    { ...input[1], predictedLabel: 1 },
    { ...input[2], predictedLabel: 1 },
  ]);
});
