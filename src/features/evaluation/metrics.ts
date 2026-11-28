import type { ConfusionMatrix, EvaluationMetrics } from './types';

function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

/** Calculate metrics for the confusion counts of a nonempty run. */
export function calculateMetrics({
  truePositive,
  falsePositive,
  trueNegative,
  falseNegative,
}: ConfusionMatrix): EvaluationMetrics {
  const total = truePositive + falsePositive + trueNegative + falseNegative;
  return {
    accuracy: (truePositive + trueNegative) / total,
    precision: ratio(truePositive, truePositive + falsePositive),
    recall: ratio(truePositive, truePositive + falseNegative),
    f1: ratio(
      2 * truePositive,
      2 * truePositive + falsePositive + falseNegative,
    ),
  };
}
