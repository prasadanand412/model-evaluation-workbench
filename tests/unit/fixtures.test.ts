import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { expect, test } from 'vitest';

test.each(['a', 'b'])(
  'run %s retains the synthetic acceptance population',
  (run) => {
    const file = new URL(`../fixtures/run-${run}.csv`, import.meta.url);
    const parsed = Papa.parse<{
      example_id: string;
      true_label: string;
      score: string;
    }>(readFileSync(file, 'utf8'), { header: true, skipEmptyLines: true });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toHaveLength(20);
    expect(new Set(parsed.data.map((row) => row.example_id)).size).toBe(20);
    expect(parsed.data.filter((row) => row.true_label === '1')).toHaveLength(4);
    expect(
      parsed.data.filter(
        (row) => Number(Number(row.score) >= 0.5) === Number(row.true_label),
      ),
    ).toHaveLength(18);
  },
);
