import {
  countPrediction,
  createConfusionMatrix,
} from '../evaluation/confusion-matrix';
import { calculateMetrics } from '../evaluation/metrics';
import type { AlignedPrediction, PairedMetric } from './types';

function pairMetric(runA: number, runB: number): PairedMetric {
  return { runA, runB, difference: runB - runA };
}

/** Summarize the nonempty, conflict-free intersection produced by comparison. */
export function summarizeSharedPredictions(
  shared: readonly AlignedPrediction[],
) {
  const countsA = createConfusionMatrix();
  const countsB = createConfusionMatrix();
  for (const { a, b } of shared) {
    countPrediction(countsA, a);
    countPrediction(countsB, b);
  }

  const a = calculateMetrics(countsA);
  const b = calculateMetrics(countsB);
  return {
    pairedConfusionMatrices: { runA: countsA, runB: countsB },
    pairedMetrics: {
      accuracy: pairMetric(a.accuracy, b.accuracy),
      precision: pairMetric(a.precision, b.precision),
      recall: pairMetric(a.recall, b.recall),
      f1: pairMetric(a.f1, b.f1),
    },
  };
}
