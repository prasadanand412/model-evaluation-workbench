import type { PredictionRecord } from '../../types/prediction';
import type { ColumnMapping, CsvRow, ImportError } from './types';

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function validateRows(
  headers: readonly string[],
  rows: readonly CsvRow[],
  indices: Record<keyof ColumnMapping, number>,
) {
  const errors: ImportError[] = [];
  const invalidRows = new Set<number>();
  const ids = new Map<string, number>();
  const duplicates = new Set<string>();
  const candidates: { row: number; record: PredictionRecord }[] = [];

  function report(error: ImportError & { row: number }) {
    errors.push(error);
    invalidRows.add(error.row);
  }

  for (const { row, values } of rows) {
    if (values.length !== headers.length) {
      report({
        category: 'MALFORMED_CSV',
        row,
        message: `Expected ${headers.length} fields but found ${values.length}.`,
        remediation:
          'Match the header field count and quote any field containing a comma.',
      });
      continue;
    }
    const exampleId = values[indices.exampleId];
    const label = values[indices.trueLabel];
    const scoreText = values[indices.score].trim();
    const score = Number(scoreText);

    if (!exampleId.trim()) {
      report({
        category: 'EMPTY_ID',
        row,
        column: headers[indices.exampleId],
        message: 'The example ID is blank.',
        remediation: 'Provide a unique example ID.',
      });
    } else if (exampleId.trim() !== exampleId) {
      report({
        category: 'INVALID_ID',
        row,
        column: headers[indices.exampleId],
        message: 'The example ID has surrounding whitespace.',
        remediation: 'Correct the whitespace in the source file.',
      });
    } else {
      const firstRow = ids.get(exampleId);
      if (firstRow === undefined) {
        ids.set(exampleId, row);
      } else {
        const duplicate = {
          category: 'DUPLICATE_ID' as const,
          column: headers[indices.exampleId],
          exampleId,
          message: `The same example ID occurs on rows ${firstRow} and ${row}.`,
          remediation:
            'Give each example a unique ID or remove the duplicate record.',
        };
        if (!duplicates.has(exampleId)) {
          report({ ...duplicate, row: firstRow, relatedRow: row });
          duplicates.add(exampleId);
        }
        report({ ...duplicate, row, relatedRow: firstRow });
      }
    }
    if (label !== '0' && label !== '1')
      report({
        category: label.trim() ? 'INVALID_LABEL' : 'EMPTY_REQUIRED_VALUE',
        row,
        column: headers[indices.trueLabel],
        message: 'The true label must be exactly 0 or 1.',
        remediation:
          'Use 0 for the negative class and 1 for the positive class.',
      });
    if (
      !decimal.test(scoreText) ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1
    )
      report({
        category: scoreText ? 'INVALID_SCORE' : 'EMPTY_REQUIRED_VALUE',
        row,
        column: headers[indices.score],
        message: 'The score must be a finite number between 0 and 1.',
        remediation:
          'Enter a positive-class score in the inclusive range 0 to 1.',
      });
    if (!invalidRows.has(row))
      candidates.push({
        row,
        record: { exampleId, trueLabel: label === '1' ? 1 : 0, score },
      });
  }

  return {
    errors,
    records: candidates
      .filter(({ row }) => !invalidRows.has(row))
      .map(({ record }) => record),
    summary: {
      totalRows: rows.length,
      validRows: rows.length - invalidRows.size,
      invalidRows: invalidRows.size,
    },
  };
}
