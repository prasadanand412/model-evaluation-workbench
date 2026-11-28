import { expect, test } from 'vitest';
import { parseCsv } from '../../../src/features/import';

test.each(['\n', '\r\n'])(
  'parses UTF-8, quotes and physical lines with %j endings',
  (newline) => {
    const result = parseCsv(
      [
        '\uFEFFexample_id,true_label,score',
        '00123,1,0.87',
        '',
        '"मॉडल, ""A""",0,0.13',
        '"line' + newline + 'break",1,0.5',
        'last,0,0.2',
        '',
      ].join(newline),
    );
    expect(result).toMatchObject({
      ok: true,
      headers: ['example_id', 'true_label', 'score'],
      rows: [
        { row: 2, values: ['00123', '1', '0.87'] },
        { row: 4, values: ['मॉडल, "A"', '0', '0.13'] },
        { row: 5, values: ['line' + newline + 'break', '1', '0.5'] },
        { row: 7, values: ['last', '0', '0.2'] },
      ],
      warnings: [{ category: 'BLANK_ROWS_SKIPPED', count: 1 }],
    });
  },
);

test.each(['', ' \n\r\n', 'example_id,true_label,score\n\n'])(
  'rejects empty input %j',
  (input) => {
    expect(parseCsv(input)).toMatchObject({
      ok: false,
      errors: [{ category: 'EMPTY_DATASET' }],
    });
  },
);

test.each(['"unterminated,0,0.4', 'stray"quote,0,0.4', '"closed" text,0,0.4'])(
  'rejects malformed quoting %j',
  (record) => {
    expect(parseCsv('example_id,true_label,score\n\n' + record)).toMatchObject({
      ok: false,
      errors: [{ category: 'MALFORMED_CSV', row: 3 }],
    });
  },
);

test.each(['id,id,score', 'id,,score', '\nid,target,score'])(
  'rejects invalid headers %j',
  (input) => {
    expect(parseCsv(input + '\na,1,0.5')).toMatchObject({
      ok: false,
      errors: [{ category: 'INVALID_HEADER', row: 1 }],
    });
  },
);
