import type { PredictionRecord } from '../../types/prediction';

export interface ColumnMapping {
  exampleId: string;
  trueLabel: string;
  score: string;
}

export interface ImportError {
  category:
    | 'MISSING_COLUMN'
    | 'AMBIGUOUS_COLUMN_MAPPING'
    | 'EMPTY_ID'
    | 'INVALID_ID'
    | 'DUPLICATE_ID'
    | 'INVALID_LABEL'
    | 'INVALID_SCORE'
    | 'EMPTY_REQUIRED_VALUE'
    | 'MALFORMED_CSV'
    | 'EMPTY_DATASET'
    | 'INVALID_HEADER';
  message: string;
  remediation: string;
  row?: number;
  column?: string;
  field?: keyof ColumnMapping;
  exampleId?: string;
  relatedRow?: number;
}

export interface ImportWarning {
  category: 'BLANK_ROWS_SKIPPED';
  message: string;
  count: number;
}

export interface CsvRow {
  row: number;
  values: string[];
}

export type CsvParseResult =
  | { ok: true; headers: string[]; rows: CsvRow[]; warnings: ImportWarning[] }
  | { ok: false; errors: ImportError[]; warnings: ImportWarning[] };

export interface ImportSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
}

export interface ValidatedDataset {
  records: PredictionRecord[];
}

export type ImportResult =
  | {
      ok: true;
      dataset: ValidatedDataset;
      summary: ImportSummary;
      warnings: ImportWarning[];
    }
  | {
      ok: false;
      stage: 'parse' | 'mapping' | 'validation';
      errors: ImportError[];
      warnings: ImportWarning[];
      summary: ImportSummary | null;
    };

export interface MappingSuggestion {
  mapping: Partial<ColumnMapping>;
  errors: ImportError[];
}
