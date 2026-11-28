import Papa from 'papaparse';
import type {
  CsvParseResult,
  CsvRow,
  ImportError,
  ImportWarning,
} from './types';

// Papa Parse tolerates bare quotes and whitespace after a closing quote.
// Check field boundaries in the original record before accepting its values.
function hasStrictQuotes(record: string): boolean {
  let offset = 0;
  while (offset < record.length) {
    if (record[offset] === '"') {
      let quote = record.indexOf('"', offset + 1);
      while (quote !== -1 && record[quote + 1] === '"') {
        quote = record.indexOf('"', quote + 2);
      }
      if (quote === -1) return false;
      offset = quote + 1;
    } else {
      while (offset < record.length && record[offset] !== ',') {
        if (
          record[offset] === '"' ||
          record[offset] === '\r' ||
          record[offset] === '\n'
        )
          return false;
        offset++;
      }
    }
    if (offset === record.length) return true;
    if (record[offset] !== ',') return false;
    offset++;
  }
  return true;
}

export function parseCsv(content: string): CsvParseResult {
  const source = content.replace(/^\uFEFF/, '');
  const errors: ImportError[] = [];
  const warnings: ImportWarning[] = [];
  const rows: CsvRow[] = [];
  let headers: string[] = [];
  let cursor = 0;
  let line = 1;
  let blankRows = 0;

  if (!source.trim()) {
    return {
      ok: false,
      warnings,
      errors: [
        {
          category: 'EMPTY_DATASET',
          message: 'The CSV is empty.',
          remediation: 'Provide a header and at least one prediction record.',
        },
      ],
    };
  }

  Papa.parse<string[]>(source, {
    delimiter: ',',
    dynamicTyping: false,
    step(result) {
      const raw = source.slice(cursor, result.meta.cursor);
      // Papa emits an extra empty record after a final newline.
      if (!raw.length) return;
      const record = raw.replace(/(?:\r\n|\n|\r)$/, '');
      const row = line;
      line += (raw.match(/\r\n|\n|\r/g) ?? []).length;
      cursor = result.meta.cursor;

      if (result.errors.length || !hasStrictQuotes(record)) {
        errors.push({
          category: 'MALFORMED_CSV',
          row,
          message:
            result.errors[0]?.message ??
            'Unexpected quote or text outside a quoted field.',
          remediation:
            'Quote the entire field and double any quotation marks inside it.',
        });
      } else if (row === 1) {
        headers = result.data;
        const seen = new Set<string>();
        for (const column of headers) {
          if (!column.trim() || seen.has(column)) {
            errors.push({
              category: 'INVALID_HEADER',
              row,
              column,
              message: column.trim()
                ? 'The header is duplicated.'
                : 'A header name is blank.',
              remediation: 'Give every column a distinct, nonempty header.',
            });
          }
          seen.add(column);
        }
      } else if (!record.trim()) {
        blankRows++;
      } else {
        rows.push({ row, values: result.data });
      }
    },
  });

  if (blankRows)
    warnings.push({
      category: 'BLANK_ROWS_SKIPPED',
      count: blankRows,
      message: 'Blank lines between records were skipped.',
    });
  if (!errors.length && !rows.length)
    errors.push({
      category: 'EMPTY_DATASET',
      message: 'The CSV has a header but no prediction records.',
      remediation: 'Add at least one data row below the header.',
    });
  if (errors.length) return { ok: false, errors, warnings };
  return { ok: true, headers, rows, warnings };
}
