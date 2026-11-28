import { expect, test } from 'vitest';
import { calculateMetrics } from '../../../src/features/evaluation/metrics';

test('calculates accuracy, precision, recall, and F1 without rounding', () => {
  expect(
    calculateMetrics({
      truePositive: 2,
      falsePositive: 1,
      trueNegative: 4,
      falseNegative: 2,
    }),
  ).toEqual({ accuracy: 6 / 9, precision: 2 / 3, recall: 1 / 2, f1: 4 / 7 });
});

test.each([
  {
    name: 'zero predicted positives',
    trueNegative: 3,
    falsePositive: 0,
    falseNegative: 1,
    accuracy: 3 / 4,
  },
  {
    name: 'zero actual positives',
    trueNegative: 3,
    falsePositive: 1,
    falseNegative: 0,
    accuracy: 3 / 4,
  },
  {
    name: 'both class denominators zero',
    trueNegative: 4,
    falsePositive: 0,
    falseNegative: 0,
    accuracy: 1,
  },
  {
    name: 'both precision and recall zero with nonzero denominators',
    trueNegative: 2,
    falsePositive: 1,
    falseNegative: 1,
    accuracy: 1 / 2,
  },
])(
  'uses finite zero metrics for $name',
  ({ trueNegative, falsePositive, falseNegative, accuracy }) => {
    expect(
      calculateMetrics({
        truePositive: 0,
        trueNegative,
        falsePositive,
        falseNegative,
      }),
    ).toEqual({ accuracy, precision: 0, recall: 0, f1: 0 });
  },
);
