import { alignPredictions, indexRun } from './alignment';
import { summarizeSharedPredictions } from './paired-metrics';
import type {
  AlignedPrediction,
  ComparisonResult,
  ComparisonRun,
} from './types';

function classify(shared: readonly AlignedPrediction[]) {
  const groups = {
    fixedByB: { examples: [] as AlignedPrediction[], count: 0 },
    newMistakesInB: { examples: [] as AlignedPrediction[], count: 0 },
    wrongInBoth: { examples: [] as AlignedPrediction[], count: 0 },
    correctInBoth: { examples: [] as AlignedPrediction[], count: 0 },
  };

  for (const pair of shared) {
    const aCorrect = pair.a.predictedLabel === pair.a.trueLabel;
    const bCorrect = pair.b.predictedLabel === pair.b.trueLabel;
    const group = aCorrect
      ? bCorrect
        ? groups.correctInBoth
        : groups.newMistakesInB
      : bCorrect
        ? groups.fixedByB
        : groups.wrongInBoth;
    group.examples.push(pair);
    group.count++;
  }
  return groups;
}

export function compareEvaluatedRuns(
  a: ComparisonRun,
  b: ComparisonRun,
): ComparisonResult {
  const indexedA = indexRun(a, 'A');
  if (!indexedA.ok) return { status: 'invalid', error: indexedA.error };
  const indexedB = indexRun(b, 'B');
  if (!indexedB.ok) return { status: 'invalid', error: indexedB.error };

  const alignment = alignPredictions(indexedA.index, indexedB.index);
  const runs = { alignment, thresholdA: a.threshold, thresholdB: b.threshold };
  if (alignment.conflicts.length) {
    return {
      ...runs,
      status: 'blocked',
      reason: 'GROUND_TRUTH_CONFLICT',
      message:
        'Resolve the conflicting ground-truth labels before comparing these runs.',
    };
  }
  if (!alignment.sharedCount) {
    return {
      ...runs,
      status: 'not-comparable',
      reason: 'NO_SHARED_IDS',
      message: 'These runs have no shared example IDs to compare.',
    };
  }
  return {
    ...runs,
    status: 'success',
    groups: classify(alignment.shared),
    ...summarizeSharedPredictions(alignment.shared),
  };
}
