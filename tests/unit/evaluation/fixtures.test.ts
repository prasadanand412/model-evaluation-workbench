import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { evaluatePredictions } from '../../../src/features/evaluation';
import { parsePredictionCsv } from '../../../src/features/import';

test.each([
  {
    run: 'a',
    positives: ['scene-01', 'scene-02'],
    counts: [2, 0, 16, 2],
    metrics: [18 / 20, 1, 2 / 4, 2 / 3],
  },
  {
    run: 'b',
    positives: [
      'scene-01',
      'scene-02',
      'scene-03',
      'scene-04',
      'scene-05',
      'scene-06',
    ],
    counts: [4, 2, 14, 0],
    metrics: [18 / 20, 4 / 6, 1, 4 / 5],
  },
])(
  'evaluates the original run $run fixture at 0.50',
  ({ run, positives, counts, metrics }) => {
    const content = readFileSync(
      new URL(`../../fixtures/run-${run}.csv`, import.meta.url),
      'utf8',
    );
    const imported = parsePredictionCsv(content, {
      exampleId: 'example_id',
      trueLabel: 'true_label',
      score: 'score',
    });
    if (!imported.ok) throw new Error('Expected a valid import fixture');

    // Verify the reference inputs independently of the import and evaluation modules.
    const rawRows = content
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.split(','));
    expect(rawRows).toHaveLength(20);
    expect(
      rawRows.filter(([, label]) => label === '1').map(([id]) => id),
    ).toEqual(['scene-01', 'scene-02', 'scene-03', 'scene-04']);
    expect(
      rawRows.filter(([, , score]) => Number(score) >= 0.5).map(([id]) => id),
    ).toEqual(positives);

    const evaluated = evaluatePredictions(imported.dataset.records, 0.5);
    if (!evaluated.ok) throw new Error(evaluated.error.message);
    const {
      total,
      confusionMatrix,
      metrics: actualMetrics,
      predictions,
    } = evaluated.result;
    const [truePositive, falsePositive, trueNegative, falseNegative] = counts;
    const [accuracy, precision, recall, f1] = metrics;
    expect(total).toBe(20);
    expect(confusionMatrix).toEqual({
      truePositive,
      falsePositive,
      trueNegative,
      falseNegative,
    });
    expect(actualMetrics).toEqual({ accuracy, precision, recall, f1 });
    expect(
      predictions
        .filter((row) => row.predictedLabel === 1)
        .map((row) => row.exampleId),
    ).toEqual(positives);
  },
);
