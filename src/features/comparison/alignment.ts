import type { EvaluatedPrediction } from '../evaluation';
import type {
  AlignedPrediction,
  Alignment,
  ComparisonInputError,
  ComparisonRun,
  GroundTruthConflict,
} from './types';

type PredictionIndex = ReadonlyMap<string, Readonly<EvaluatedPrediction>>;

function isUnitNumber(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

export function indexRun(
  input: ComparisonRun,
  run: ComparisonInputError['run'],
):
  | { ok: true; index: PredictionIndex }
  | { ok: false; error: ComparisonInputError } {
  if (
    !Array.isArray(input?.predictions) ||
    !input.predictions.length ||
    input.total !== input.predictions.length
  ) {
    return {
      ok: false,
      error: {
        run,
        category: 'INVALID_RUN',
        message:
          'Provide an evaluated run with a nonempty prediction array and a matching total.',
      },
    };
  }
  if (!isUnitNumber(input.threshold)) {
    return {
      ok: false,
      error: {
        run,
        category: 'INVALID_THRESHOLD',
        message: 'The evaluated run must have a finite threshold from 0 to 1.',
      },
    };
  }

  const index = new Map<string, Readonly<EvaluatedPrediction>>();
  for (const [predictionIndex, prediction] of input.predictions.entries()) {
    if (
      typeof prediction?.exampleId !== 'string' ||
      !prediction.exampleId.trim() ||
      (prediction.trueLabel !== 0 && prediction.trueLabel !== 1) ||
      (prediction.predictedLabel !== 0 && prediction.predictedLabel !== 1) ||
      !isUnitNumber(prediction.score)
    ) {
      return {
        ok: false,
        error: {
          run,
          category: 'INVALID_PREDICTION',
          predictionIndex,
          message:
            'Each prediction requires a nonblank string ID, binary labels, and a finite score from 0 to 1.',
        },
      };
    }
    if (index.has(prediction.exampleId)) {
      return {
        ok: false,
        error: {
          run,
          category: 'DUPLICATE_ID',
          predictionIndex,
          exampleId: prediction.exampleId,
          message: 'Example IDs must be unique within each run.',
        },
      };
    }
    index.set(prediction.exampleId, prediction);
  }
  return { ok: true, index };
}

export function alignPredictions(
  indexA: PredictionIndex,
  indexB: PredictionIndex,
): Alignment {
  const shared: AlignedPrediction[] = [];
  const aOnly: Readonly<EvaluatedPrediction>[] = [];
  const conflicts: GroundTruthConflict[] = [];
  for (const [exampleId, a] of indexA) {
    const b = indexB.get(exampleId);
    if (!b) {
      aOnly.push(a);
      continue;
    }
    shared.push({ a, b });
    if (a.trueLabel !== b.trueLabel) {
      conflicts.push({
        exampleId,
        trueLabelA: a.trueLabel,
        trueLabelB: b.trueLabel,
      });
    }
  }

  const bOnly = [...indexB.values()].filter(
    ({ exampleId }) => !indexA.has(exampleId),
  );
  return {
    shared,
    aOnly,
    bOnly,
    sharedCount: shared.length,
    aOnlyCount: aOnly.length,
    bOnlyCount: bOnly.length,
    conflicts,
  };
}
