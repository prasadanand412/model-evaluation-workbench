import { resolveColumnMapping } from './column-mapping';
import { parseCsv } from './csv-parser';
import { validateRows } from './csv-validator';
import type { ColumnMapping, ImportResult } from './types';

export { parseCsv } from './csv-parser';
export { suggestColumnMapping } from './column-mapping';
export type { PredictionRecord } from '../../types/prediction';
export type {
  ColumnMapping,
  CsvParseResult,
  ImportError,
  ImportResult,
  ImportSummary,
  ImportWarning,
  MappingSuggestion,
  ValidatedDataset,
} from './types';

export function parsePredictionCsv(
  csvContent: string,
  mapping: ColumnMapping,
): ImportResult {
  const parsed = parseCsv(csvContent);
  if (!parsed.ok) return { ...parsed, stage: 'parse', summary: null };
  const { warnings } = parsed;
  const resolved = resolveColumnMapping(parsed.headers, mapping);
  if (resolved.errors.length) {
    return {
      ok: false,
      stage: 'mapping',
      errors: resolved.errors,
      warnings,
      summary: null,
    };
  }
  const { errors, records, summary } = validateRows(
    parsed.headers,
    parsed.rows,
    resolved.indices,
  );
  if (errors.length)
    return { ok: false, stage: 'validation', errors, warnings, summary };
  return { ok: true, dataset: { records }, warnings, summary };
}
