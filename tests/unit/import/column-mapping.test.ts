import { expect, test } from 'vitest';
import {
  parsePredictionCsv,
  suggestColumnMapping,
} from '../../../src/features/import';

test.each([
  [
    ['example_id', 'true_label', 'score'],
    { exampleId: 'example_id', trueLabel: 'true_label', score: 'score' },
  ],
  [
    [' ID ', 'Target', 'Probability'],
    { exampleId: ' ID ', trueLabel: 'Target', score: 'Probability' },
  ],
])(
  'suggests a unique match for %j using the original header',
  (headers, mapping) => {
    expect(suggestColumnMapping(headers)).toEqual({ mapping, errors: [] });
  },
);

test('reports ambiguity even when one candidate has the canonical name', () => {
  expect(suggestColumnMapping(['id', 'example_id', 'target'])).toMatchObject({
    mapping: { trueLabel: 'target' },
    errors: [
      { category: 'AMBIGUOUS_COLUMN_MAPPING', field: 'exampleId' },
      { category: 'MISSING_COLUMN', field: 'score' },
    ],
  });
  expect(
    suggestColumnMapping(['id', 'example_id', 'target']).mapping,
  ).not.toHaveProperty('exampleId');
});

test('an explicit mapping overrides aliases and preserves leading zeros', () => {
  expect(
    parsePredictionCsv('id,example_id,target,confidence\nfoo,00123,1,0.87', {
      exampleId: 'example_id',
      trueLabel: 'target',
      score: 'confidence',
    }),
  ).toMatchObject({
    ok: true,
    dataset: { records: [{ exampleId: '00123', trueLabel: 1, score: 0.87 }] },
  });
});

test('reports absent and reused mappings', () => {
  expect(
    parsePredictionCsv('id,target,score\na,0,0.5', {
      exampleId: 'id',
      trueLabel: 'id',
      score: 'missing',
    }),
  ).toMatchObject({
    ok: false,
    stage: 'mapping',
    summary: null,
    errors: [
      { category: 'AMBIGUOUS_COLUMN_MAPPING', row: 1, column: 'id' },
      { category: 'MISSING_COLUMN', row: 1, column: 'missing' },
    ],
  });
});
