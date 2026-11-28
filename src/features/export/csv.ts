import Papa from 'papaparse';
import type { AlignedPrediction, ComparisonGroupName } from '../comparison';

export function serializeComparisonGroup(
  rows: readonly AlignedPrediction[],
  group: ComparisonGroupName,
  nameA: string,
  nameB: string,
  thresholdA: number,
  thresholdB: number,
): string {
  const csv = Papa.unparse(
    {
      fields: [
        'example_id',
        'true_label',
        'model_a_score',
        'model_a_prediction',
        'model_b_score',
        'model_b_prediction',
        'group',
        'model_a_name',
        'model_b_name',
        'model_a_threshold',
        'model_b_threshold',
      ],
      data: rows.map(({ a, b }) => [
        a.exampleId,
        a.trueLabel,
        a.score,
        a.predictedLabel,
        b.score,
        b.predictedLabel,
        group,
        nameA,
        nameB,
        thresholdA,
        thresholdB,
      ]),
    },
    { newline: '\r\n' },
  );
  return rows.length === 0 ? csv.replace(/\r\n$/, '') : csv;
}
