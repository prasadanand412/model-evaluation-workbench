import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parsePredictionCsv } from '../../../src/features/import';

const mapping = {
  exampleId: 'example_id',
  trueLabel: 'true_label',
  score: 'score',
};
const importRows = (rows: string) =>
  parsePredictionCsv('example_id,true_label,score\n' + rows, mapping);

test('accepts both binary labels and the inclusive score boundaries', () => {
  expect(importRows('001,0,0\nA,1,1\na,1,5e-1')).toMatchObject({
    ok: true,
    dataset: {
      records: [
        { exampleId: '001', trueLabel: 0, score: 0 },
        { exampleId: 'A', trueLabel: 1, score: 1 },
        { exampleId: 'a', trueLabel: 1, score: 0.5 },
      ],
    },
    summary: { totalRows: 3, validRows: 3, invalidRows: 0 },
  });
});

test('accepts a dataset containing one class', () => {
  expect(importRows('a,1,0.4\nb,1,0.5')).toMatchObject({ ok: true });
});

test.each(['2', '-1', '1.0', '01', 'true', 'false', 'yes', 'no', ' 1'])(
  'rejects label %j',
  (label) => {
    expect(importRows('a,' + label + ',0.5')).toMatchObject({
      ok: false,
      stage: 'validation',
      errors: [{ category: 'INVALID_LABEL', row: 2, column: 'true_label' }],
    });
  },
);

test.each(['-0.1', '1.01', 'NaN', 'Infinity', '1e999', '0x1', '0.5x'])(
  'rejects score %j',
  (score) => {
    expect(importRows('a,1,' + score)).toMatchObject({
      ok: false,
      errors: [{ category: 'INVALID_SCORE', row: 2, column: 'score' }],
    });
  },
);

test.each([
  [',0,0.3', 'EMPTY_ID', 'example_id'],
  ['   ,0,0.3', 'EMPTY_ID', 'example_id'],
  ['" a ",0,0.3', 'INVALID_ID', 'example_id'],
  ['a,,0.3', 'EMPTY_REQUIRED_VALUE', 'true_label'],
  ['a,0,', 'EMPTY_REQUIRED_VALUE', 'score'],
])(
  'rejects missing or invalid required data in %j',
  (row, category, column) => {
    expect(importRows(row)).toMatchObject({
      ok: false,
      errors: [{ category, row: 2, column }],
    });
  },
);

test('counts invalid rows once and flags each duplicate occurrence', () => {
  const result = importRows('001,0,0.5\n\n001,yes,NaN\n002,1,1\n003,1');
  expect(result).toMatchObject({
    ok: false,
    stage: 'validation',
    summary: { totalRows: 4, validRows: 1, invalidRows: 3 },
    warnings: [{ count: 1 }],
    errors: [
      { category: 'DUPLICATE_ID', row: 2, relatedRow: 4, exampleId: '001' },
      { category: 'DUPLICATE_ID', row: 4, relatedRow: 2, exampleId: '001' },
      { category: 'INVALID_LABEL', row: 4 },
      { category: 'INVALID_SCORE', row: 4 },
      { category: 'MALFORMED_CSV', row: 6 },
    ],
  });
  expect(result).not.toHaveProperty('dataset');
});

test('does not mistake a quoted empty field for a blank line', () => {
  expect(importRows('""\na,1,0.5')).toMatchObject({
    ok: false,
    errors: [{ category: 'MALFORMED_CSV', row: 2 }],
    warnings: [],
  });
});

test('distinguishes syntax errors from row validation', () => {
  expect(importRows('a,1,"unterminated')).toMatchObject({
    ok: false,
    stage: 'parse',
    summary: null,
  });
});

test.each(['a', 'b'])('imports all 20 records from run %s', (run) => {
  const fixture = readFileSync(
    new URL(`../../fixtures/run-${run}.csv`, import.meta.url),
    'utf8',
  );
  const result = parsePredictionCsv(fixture, mapping);
  expect(result).toMatchObject({
    ok: true,
    summary: { totalRows: 20, validRows: 20, invalidRows: 0 },
  });
  if (!result.ok) throw new Error('Expected a valid fixture');
  expect(result.dataset.records.map(({ exampleId }) => exampleId)).toEqual(
    Array.from(
      { length: 20 },
      (_, index) => `scene-${String(index + 1).padStart(2, '0')}`,
    ),
  );
  expect(
    result.dataset.records.filter(({ trueLabel }) => trueLabel === 1),
  ).toHaveLength(4);
});
