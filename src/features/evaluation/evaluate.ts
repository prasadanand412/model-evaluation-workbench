import type { PredictionRecord } from '../../types/prediction';
import { countPrediction, createConfusionMatrix } from './confusion-matrix';
import { calculateMetrics } from './metrics';
import type { EvaluatedPrediction, EvaluationOutcome } from './types';

export const DEFAULT_THRESHOLD = 0.5;

export function evaluatePredictions(
  records: readonly Readonly<PredictionRecord>[],
  threshold = DEFAULT_THRESHOLD,
): EvaluationOutcome {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    return {
      ok: false,
      error: {
        category: 'INVALID_THRESHOLD',
        message: 'Use a finite classification threshold from 0 to 1.',
        threshold,
      },
    };
  }
  if (records.length === 0) {
    return {
      ok: false,
      error: {
        category: 'EMPTY_DATASET',
        message: 'Provide at least one prediction record to evaluate.',
      },
    };
  }

  const confusionMatrix = createConfusionMatrix();
  const predictions: EvaluatedPrediction[] = [];

  for (const { exampleId, trueLabel, score } of records) {
    const predictedLabel = score >= threshold ? 1 : 0;
    predictions.push({ exampleId, trueLabel, score, predictedLabel });

    countPrediction(confusionMatrix, { trueLabel, predictedLabel });
  }

  return {
    ok: true,
    result: {
      threshold,
      total: records.length,
      confusionMatrix,
      metrics: calculateMetrics(confusionMatrix),
      predictions,
    },
  };
}
