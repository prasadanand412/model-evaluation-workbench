import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { compareEvaluatedRuns } from '../../../src/features/comparison';
import { evaluatePredictions } from '../../../src/features/evaluation';
import { parsePredictionCsv } from '../../../src/features/import';

function loadFixture(run: string) {
  const csv = readFileSync(
    new URL(`../../fixtures/run-${run}.csv`, import.meta.url),
    'utf8',
  );
  const reference = csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [id, label, score] = line.split(',');
      return { id, label, correct: Number(score) >= 0.5 === (label === '1') };
    });
  const imported = parsePredictionCsv(csv, {
    exampleId: 'example_id',
    trueLabel: 'true_label',
    score: 'score',
  });
  if (!imported.ok) throw new Error('Expected a valid import fixture');
  const evaluated = evaluatePredictions(imported.dataset.records, 0.5);
  if (!evaluated.ok) throw new Error(evaluated.error.message);
  return { reference, evaluation: evaluated.result };
}

test('compares the original 20-example fixtures at 0.50', () => {
  const a = loadFixture('a');
  const b = loadFixture('b');
  const referenceB = new Map(b.reference.map((row) => [row.id, row]));
  const shared = a.reference.filter(({ id }) => referenceB.has(id));
  expect(shared).toHaveLength(20);
  expect(b.reference).toHaveLength(20);
  expect(
    shared.every((row) => referenceB.get(row.id)?.label === row.label),
  ).toBe(true);

  const result = compareEvaluatedRuns(a.evaluation, b.evaluation);
  if (result.status !== 'success')
    throw new Error('Expected a successful fixture comparison');
  expect(result).toMatchObject({
    thresholdA: 0.5,
    thresholdB: 0.5,
    alignment: { sharedCount: 20, aOnlyCount: 0, bOnlyCount: 0, conflicts: [] },
  });
  expect(result.alignment.aOnly).toEqual([]);
  expect(result.alignment.bOnly).toEqual([]);
  expect(
    result.alignment.shared.map(({ a, b }) => [a.exampleId, b.exampleId]),
  ).toEqual(shared.map(({ id }) => [id, id]));

  const groups = [
    ['fixedByB', false, true, 2],
    ['newMistakesInB', true, false, 2],
    ['wrongInBoth', false, false, 0],
    ['correctInBoth', true, true, 16],
  ] as const;
  for (const [group, correctA, correctB, count] of groups) {
    const expected = shared.filter(
      (row) =>
        row.correct === correctA &&
        referenceB.get(row.id)?.correct === correctB,
    );
    expect(expected).toHaveLength(count);
    expect(result.groups[group].count).toBe(count);
    expect(result.groups[group].examples.map(({ a }) => a.exampleId)).toEqual(
      expected.map(({ id }) => id),
    );
  }

  for (const [run, reference] of [
    ['runA', a.reference],
    ['runB', b.reference],
  ] as const) {
    const counts = {
      truePositive: reference.filter((row) => row.label === '1' && row.correct)
        .length,
      trueNegative: reference.filter((row) => row.label === '0' && row.correct)
        .length,
      falsePositive: reference.filter(
        (row) => row.label === '0' && !row.correct,
      ).length,
      falseNegative: reference.filter(
        (row) => row.label === '1' && !row.correct,
      ).length,
    };
    expect(result.pairedConfusionMatrices[run]).toEqual(counts);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      shared.length,
    );
    const precision =
      counts.truePositive / (counts.truePositive + counts.falsePositive);
    const recall =
      counts.truePositive / (counts.truePositive + counts.falseNegative);
    const expected = {
      accuracy: reference.filter((row) => row.correct).length / shared.length,
      precision,
      recall,
      f1: (2 * precision * recall) / (precision + recall),
    };
    const singleRun = run === 'runA' ? a.evaluation : b.evaluation;
    expect(counts).toEqual(singleRun.confusionMatrix);
    for (const key of ['accuracy', 'precision', 'recall', 'f1'] as const) {
      expect(result.pairedMetrics[key][run]).toBeCloseTo(expected[key], 14);
      expect(result.pairedMetrics[key][run]).toBe(singleRun.metrics[key]);
    }
  }
  for (const metric of Object.values(result.pairedMetrics)) {
    expect(metric.difference).toBe(metric.runB - metric.runA);
  }
});
