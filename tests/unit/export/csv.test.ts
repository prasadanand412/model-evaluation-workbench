import { expect, test } from 'vitest';
import Papa from 'papaparse';
import { serializeComparisonGroup } from '../../../src/features/export/csv';
import { compareEvaluatedRuns } from '../../../src/features/comparison';
import { evaluatePredictions } from '../../../src/features/evaluation';

test('serializes exact strings, CSV special characters, precision and metadata', () => {
  const ids = ['001', ' mixed  space ', 'comma,quote"\nnext'];
  const pairs = ids.map((exampleId) => ({
    a: {
      exampleId,
      trueLabel: 1 as const,
      score: 0.123456789012345,
      predictedLabel: 0 as const,
    },
    b: {
      exampleId,
      trueLabel: 1 as const,
      score: 0.987654321098765,
      predictedLabel: 1 as const,
    },
  }));
  const csv = serializeComparisonGroup(
    pairs,
    'fixedByB',
    'A, "one"',
    'B\n two',
    0.123456789,
    0.987654321,
  );
  const result = Papa.parse<Record<string, string>>(csv, { header: true });
  expect(result.errors).toEqual([]);
  expect(result.data.map((row) => row.example_id)).toEqual(ids);
  expect(result.data[0]).toEqual({
    example_id: '001',
    true_label: '1',
    model_a_score: '0.123456789012345',
    model_a_prediction: '0',
    model_b_score: '0.987654321098765',
    model_b_prediction: '1',
    group: 'fixedByB',
    model_a_name: 'A, "one"',
    model_b_name: 'B\n two',
    model_a_threshold: '0.123456789',
    model_b_threshold: '0.987654321',
  });
});
test('empty group serializes headers without data rows', () => {
  const result = Papa.parse(
    serializeComparisonGroup([], 'wrongInBoth', 'A', 'B', 0.5, 0.5),
    { header: true },
  );
  expect(result.data).toEqual([]);
  expect(result.meta.fields).toHaveLength(11);
});
test('serializes only examples supplied by the selected comparison group', () => {
  const recordsA = [
    { exampleId: 'fixed', trueLabel: 1 as const, score: 0.2 },
    { exampleId: 'new', trueLabel: 1 as const, score: 0.8 },
  ];
  const recordsB = [
    { exampleId: 'fixed', trueLabel: 1 as const, score: 0.8 },
    { exampleId: 'new', trueLabel: 1 as const, score: 0.2 },
  ];
  const a = evaluatePredictions(recordsA),
    b = evaluatePredictions(recordsB);
  if (!a.ok || !b.ok) throw new Error('Unexpected evaluation failure');
  const result = compareEvaluatedRuns(a.result, b.result);
  if (result.status !== 'success')
    throw new Error('Unexpected comparison failure');
  const parsed = Papa.parse<Record<string, string>>(
    serializeComparisonGroup(
      result.groups.fixedByB.examples,
      'fixedByB',
      'A',
      'B',
      0.5,
      0.5,
    ),
    { header: true },
  );
  expect(parsed.data).toHaveLength(result.groups.fixedByB.count);
  expect(parsed.data.map((row) => row.example_id)).toEqual(['fixed']);
});
