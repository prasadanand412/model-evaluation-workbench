import type {
  ConfusionMatrix,
  EvaluatedPrediction,
  EvaluationMetrics,
  EvaluationResult,
} from '../evaluation';

export type ComparisonRun = Readonly<
  Pick<EvaluationResult, 'threshold' | 'total'>
> & {
  readonly predictions: readonly Readonly<EvaluatedPrediction>[];
};

export interface AlignedPrediction {
  readonly a: Readonly<EvaluatedPrediction>;
  readonly b: Readonly<EvaluatedPrediction>;
}

export interface GroundTruthConflict {
  exampleId: string;
  trueLabelA: EvaluatedPrediction['trueLabel'];
  trueLabelB: EvaluatedPrediction['trueLabel'];
}

export interface Alignment {
  shared: readonly AlignedPrediction[];
  aOnly: readonly Readonly<EvaluatedPrediction>[];
  bOnly: readonly Readonly<EvaluatedPrediction>[];
  sharedCount: number;
  aOnlyCount: number;
  bOnlyCount: number;
  conflicts: readonly GroundTruthConflict[];
}

export type ComparisonGroupName =
  'fixedByB' | 'newMistakesInB' | 'wrongInBoth' | 'correctInBoth';

export type ComparisonGroups = Readonly<
  Record<
    ComparisonGroupName,
    {
      readonly examples: readonly AlignedPrediction[];
      readonly count: number;
    }
  >
>;

export interface ComparisonInputError {
  run: 'A' | 'B';
  category:
    'INVALID_RUN' | 'INVALID_THRESHOLD' | 'INVALID_PREDICTION' | 'DUPLICATE_ID';
  message: string;
  predictionIndex?: number;
  exampleId?: string;
}

interface ComparedRuns {
  thresholdA: number;
  thresholdB: number;
  alignment: Alignment;
}

export interface PairedMetric {
  readonly runA: number;
  readonly runB: number;
  readonly difference: number;
}

export type PairedMetrics = Readonly<
  Record<keyof EvaluationMetrics, PairedMetric>
>;

export type ComparisonResult =
  | (ComparedRuns & {
      status: 'success';
      groups: ComparisonGroups;
      pairedMetrics: PairedMetrics;
      pairedConfusionMatrices: Readonly<
        Record<'runA' | 'runB', Readonly<ConfusionMatrix>>
      >;
    })
  | (ComparedRuns & {
      status: 'blocked';
      reason: 'GROUND_TRUTH_CONFLICT';
      message: string;
    })
  | (ComparedRuns & {
      status: 'not-comparable';
      reason: 'NO_SHARED_IDS';
      message: string;
    })
  | { status: 'invalid'; error: ComparisonInputError };
