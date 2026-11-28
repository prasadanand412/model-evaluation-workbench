import type { EvaluatedPrediction, ConfusionMatrix } from './types';

export function createConfusionMatrix(): ConfusionMatrix {
  return {
    truePositive: 0,
    falsePositive: 0,
    trueNegative: 0,
    falseNegative: 0,
  };
}

export function countPrediction(
  matrix: ConfusionMatrix,
  {
    trueLabel,
    predictedLabel,
  }: Pick<EvaluatedPrediction, 'trueLabel' | 'predictedLabel'>,
): void {
  if (trueLabel === 1) {
    if (predictedLabel === 1) matrix.truePositive++;
    else matrix.falseNegative++;
  } else {
    if (predictedLabel === 1) matrix.falsePositive++;
    else matrix.trueNegative++;
  }
}
