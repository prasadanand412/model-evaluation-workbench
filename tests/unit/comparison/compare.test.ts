import { expect, test } from 'vitest';
import {
  compareEvaluatedRuns,
  type ComparisonGroupName,
  type ComparisonRun,
} from '../../../src/features/comparison';
import {
  evaluatePredictions,
  type EvaluatedPrediction,
} from '../../../src/features/evaluation';

function prediction(
  exampleId: string,
  trueLabel: 0 | 1 = 1,
  predictedLabel: 0 | 1 = trueLabel,
): EvaluatedPrediction {
  return { exampleId, trueLabel, predictedLabel, score: predictedLabel };
}

function run(...predictions: EvaluatedPrediction[]): ComparisonRun {
  return { threshold: 0.5, total: predictions.length, predictions };
}

test('aligns identical sets by exact ID despite different row order', () => {
  const a = run(prediction('z'), prediction('001'), prediction('A'));
  const b = run(prediction('001'), prediction('A'), prediction('z'));
  const result = compareEvaluatedRuns(a, b);
  expect(result.status).toBe('success');
  if (result.status !== 'success')
    throw new Error('Expected a successful comparison');
  expect(
    result.alignment.shared.map(({ a, b }) => [a.exampleId, b.exampleId]),
  ).toEqual([
    ['z', 'z'],
    ['001', '001'],
    ['A', 'A'],
  ]);
  expect(result.alignment).toMatchObject({
    sharedCount: 3,
    aOnlyCount: 0,
    bOnlyCount: 0,
    conflicts: [],
  });
  expect(result.groups.correctInBoth.count).toBe(3);
});

test('preserves unmatched records and the order in each originating run', () => {
  const result = compareEvaluatedRuns(
    run(
      prediction('a-last'),
      prediction('common-2'),
      prediction('001'),
      prediction('case'),
      prediction('common-1'),
    ),
    run(
      prediction('common-1'),
      prediction('Case'),
      prediction('common-2'),
      prediction('1'),
    ),
  );
  expect(result.status).toBe('success');
  if (result.status !== 'success')
    throw new Error('Expected a successful comparison');
  expect(result.alignment.shared.map(({ a }) => a.exampleId)).toEqual([
    'common-2',
    'common-1',
  ]);
  expect(result.alignment.aOnly.map(({ exampleId }) => exampleId)).toEqual([
    'a-last',
    '001',
    'case',
  ]);
  expect(result.alignment.bOnly.map(({ exampleId }) => exampleId)).toEqual([
    'Case',
    '1',
  ]);
});

test('reports disjoint IDs with diagnostics and no groups', () => {
  const result = compareEvaluatedRuns(
    run(prediction('001'), prediction('Name')),
    run(prediction('1'), prediction('name')),
  );
  expect(result).toMatchObject({
    status: 'not-comparable',
    reason: 'NO_SHARED_IDS',
    alignment: {
      sharedCount: 0,
      shared: [],
      conflicts: [],
      aOnlyCount: 2,
      bOnlyCount: 2,
      aOnly: [{ exampleId: '001' }, { exampleId: 'Name' }],
      bOnly: [{ exampleId: '1' }, { exampleId: 'name' }],
    },
  });
  expect(result).not.toHaveProperty('groups');
});

test.each([0, 1] as const)(
  'blocks a single conflict with A label %s and also withholds consistent groups',
  (actual) => {
    const other = actual === 0 ? 1 : 0;
    const result = compareEvaluatedRuns(
      run(
        prediction('mismatch', actual),
        prediction('consistent'),
        prediction('only-a'),
      ),
      run(
        prediction('only-b'),
        prediction('consistent'),
        prediction('mismatch', other),
      ),
    );
    expect(result).toMatchObject({
      status: 'blocked',
      reason: 'GROUND_TRUTH_CONFLICT',
      alignment: {
        shared: [
          { a: { exampleId: 'mismatch' }, b: { exampleId: 'mismatch' } },
          { a: { exampleId: 'consistent' } },
        ],
        aOnly: [{ exampleId: 'only-a' }],
        bOnly: [{ exampleId: 'only-b' }],
        sharedCount: 2,
        aOnlyCount: 1,
        bOnlyCount: 1,
        conflicts: [
          { exampleId: 'mismatch', trueLabelA: actual, trueLabelB: other },
        ],
      },
    });
    expect(result).not.toHaveProperty('groups');
  },
);

test('reports all conflicts in run A order', () => {
  const result = compareEvaluatedRuns(
    run(prediction('z', 1), prediction('a', 0)),
    run(prediction('a', 1), prediction('z', 0)),
  );
  expect(result).toMatchObject({
    status: 'blocked',
    alignment: {
      conflicts: [
        { exampleId: 'z', trueLabelA: 1, trueLabelB: 0 },
        { exampleId: 'a', trueLabelA: 0, trueLabelB: 1 },
      ],
    },
  });
  expect(result).not.toHaveProperty('groups');
});

const categories = [
  { group: 'fixedByB', labelA: 0, labelB: 1 },
  { group: 'newMistakesInB', labelA: 1, labelB: 0 },
  { group: 'wrongInBoth', labelA: 0, labelB: 0 },
  { group: 'correctInBoth', labelA: 1, labelB: 1 },
] as const;

test.each(categories)(
  'places a shared example only in $group',
  ({ group, labelA, labelB }) => {
    const result = compareEvaluatedRuns(
      run(prediction('id', 1, labelA)),
      run(prediction('id', 1, labelB)),
    );
    if (result.status !== 'success')
      throw new Error('Expected a successful comparison');
    for (const { group: candidate } of categories) {
      expect(result.groups[candidate].count).toBe(candidate === group ? 1 : 0);
      expect(result.groups[candidate].examples).toEqual(
        candidate === group ? result.alignment.shared : [],
      );
    }
  },
);

test.each([1, 2, 3])(
  'partitions all shared IDs once with %s examples per group',
  (size) => {
    const pairs = categories.flatMap(({ group, labelA, labelB }) =>
      Array.from({ length: size }, (_, index) => ({
        group,
        a: prediction(group + index, 1, labelA),
        b: prediction(group + index, 1, labelB),
      })),
    );
    const a = run(prediction('only-a'), ...pairs.map((pair) => pair.a));
    const b = run(
      ...pairs.map((pair) => pair.b).reverse(),
      prediction('only-b'),
    );
    const result = compareEvaluatedRuns(a, b);
    if (result.status !== 'success')
      throw new Error('Expected a successful comparison');
    const { groups, alignment } = result;
    expect(alignment.sharedCount + alignment.aOnlyCount).toBe(a.total);
    expect(alignment.sharedCount + alignment.bOnlyCount).toBe(b.total);
    expect(
      Object.values(groups).reduce((total, group) => total + group.count, 0),
    ).toBe(alignment.sharedCount);
    const groupedIds = Object.values(groups).flatMap(({ examples }) =>
      examples.map(({ a }) => a.exampleId),
    );
    expect(groupedIds).toEqual(pairs.map(({ a }) => a.exampleId));
    expect(new Set(groupedIds).size).toBe(alignment.sharedCount);
    for (const { group } of categories) {
      expect(groups[group].examples.map(({ a }) => a.exampleId)).toEqual(
        pairs
          .filter((pair) => pair.group === group)
          .map(({ a }) => a.exampleId),
      );
    }
  },
);

test('keeps both thresholds from evaluated runs with different cutoffs', () => {
  const rows = [{ exampleId: 'boundary', trueLabel: 1 as const, score: 0.5 }];
  const a = evaluatePredictions(rows, 0.7);
  const b = evaluatePredictions(rows, 0.4);
  if (!a.ok || !b.ok) throw new Error('Fixture evaluation failed');
  expect(compareEvaluatedRuns(a.result, b.result)).toMatchObject({
    status: 'success',
    thresholdA: 0.7,
    thresholdB: 0.4,
    groups: { fixedByB: { count: 1 } },
  });
});

test('uses supplied predicted labels even when the score would imply another label', () => {
  const a = Object.freeze({
    ...run(),
    total: 1,
    threshold: 0,
    predictions: Object.freeze([
      Object.freeze({ ...prediction('id', 1, 0), score: 0.9 }),
    ]),
  });
  const b = Object.freeze({
    ...run(),
    total: 1,
    threshold: 1,
    predictions: Object.freeze([
      Object.freeze({ ...prediction('id', 1, 1), score: 0.1 }),
    ]),
  });
  const expectedGroup: ComparisonGroupName = 'fixedByB';
  expect(compareEvaluatedRuns(a, b)).toMatchObject({
    status: 'success',
    groups: { [expectedGroup]: { count: 1 } },
  });
});

test.each(['A', 'B'] as const)('rejects duplicate IDs in run %s', (side) => {
  const valid = run(prediction('001'));
  const duplicate = run(prediction('001'), prediction('001'));
  const inputs =
    side === 'A'
      ? ([duplicate, valid] as const)
      : ([valid, duplicate] as const);
  expect(compareEvaluatedRuns(...inputs)).toMatchObject({
    status: 'invalid',
    error: {
      run: side,
      category: 'DUPLICATE_ID',
      exampleId: '001',
      predictionIndex: 1,
    },
  });
});

test.each([
  { exampleId: '' },
  { exampleId: ' ' },
  { exampleId: undefined },
  { exampleId: 123 },
  { trueLabel: 2 },
  { predictedLabel: -1 },
  { score: NaN },
  { score: Infinity },
  { score: -0.1 },
  { score: 1.1 },
  { score: '0.5' },
])('rejects malformed prediction data %j', (patch) => {
  const bad = run({ ...prediction('id'), ...patch } as EvaluatedPrediction);
  expect(compareEvaluatedRuns(run(prediction('id')), bad)).toMatchObject({
    status: 'invalid',
    error: { run: 'B', category: 'INVALID_PREDICTION', predictionIndex: 0 },
  });
});

test.each([-1, 2, NaN, Infinity, -Infinity])(
  'rejects invalid threshold %s',
  (threshold) => {
    const valid = run(prediction('id'));
    expect(compareEvaluatedRuns({ ...valid, threshold }, valid)).toMatchObject({
      status: 'invalid',
      error: { run: 'A', category: 'INVALID_THRESHOLD' },
    });
  },
);

test.each([
  null,
  {},
  { predictions: {} },
  { ...run(prediction('id')), total: 2 },
  run(),
])('reports an invalid run for %j', (bad) => {
  expect(
    compareEvaluatedRuns(bad as ComparisonRun, run(prediction('id'))),
  ).toMatchObject({
    status: 'invalid',
    error: { run: 'A', category: 'INVALID_RUN' },
  });
});
