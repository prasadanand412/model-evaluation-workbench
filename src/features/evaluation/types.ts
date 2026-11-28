import type { PredictionRecord } from '../../types/prediction';

export interface ConfusionMatrix {
  truePositive: number;
  falsePositive: number;
  trueNegative: number;
  falseNegative: number;
}

export interface EvaluationMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface EvaluatedPrediction extends PredictionRecord {
  predictedLabel: 0 | 1;
}

export interface EvaluationResult {
  threshold: number;
  total: number;
  confusionMatrix: ConfusionMatrix;
  metrics: EvaluationMetrics;
  predictions: EvaluatedPrediction[];
}

export type EvaluationError =
  | { category: 'INVALID_THRESHOLD'; message: string; threshold: number }
  | { category: 'EMPTY_DATASET'; message: string };

export type EvaluationOutcome =
  | { ok: true; result: EvaluationResult }
  | { ok: false; error: EvaluationError };
