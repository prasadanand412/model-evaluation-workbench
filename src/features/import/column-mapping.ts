import type { ColumnMapping, ImportError, MappingSuggestion } from './types';

const aliases = {
  exampleId: ['example_id', 'exampleid', 'id', 'sample_id', 'scene_id'],
  trueLabel: [
    'true_label',
    'truelabel',
    'y_true',
    'target',
    'label',
    'ground_truth',
  ],
  score: [
    'score',
    'probability',
    'y_score',
    'predicted_probability',
    'positive_score',
    'prob_spill',
  ],
} satisfies Record<keyof ColumnMapping, string[]>;
const fields = ['exampleId', 'trueLabel', 'score'] as const;

export function suggestColumnMapping(
  headers: readonly string[],
): MappingSuggestion {
  const mapping: Partial<ColumnMapping> = {};
  const errors: ImportError[] = [];
  for (const field of fields) {
    const matches = headers.filter((header) =>
      aliases[field].includes(header.trim().toLowerCase()),
    );
    if (matches.length === 1) {
      mapping[field] = matches[0];
    } else if (matches.length > 1) {
      errors.push({
        category: 'AMBIGUOUS_COLUMN_MAPPING',
        row: 1,
        field,
        message: `Multiple columns match ${field}: ${matches.join(', ')}.`,
        remediation: 'Choose the intended column explicitly.',
      });
    } else {
      errors.push({
        category: 'MISSING_COLUMN',
        row: 1,
        field,
        message: `No recognized header for ${field}.`,
        remediation:
          'Map an existing column manually or add the required data.',
      });
    }
  }
  return { mapping, errors };
}

export function resolveColumnMapping(
  headers: readonly string[],
  mapping: ColumnMapping,
) {
  const indices = { exampleId: -1, trueLabel: -1, score: -1 };
  const errors: ImportError[] = [];
  const used = new Set<string>();
  for (const field of fields) {
    const column = mapping[field];
    const index = headers.indexOf(column);
    if (index === -1) {
      errors.push({
        category: 'MISSING_COLUMN',
        row: 1,
        field,
        column,
        message: `The selected column for ${field} is absent.`,
        remediation: 'Choose a header present in the file.',
      });
    } else if (used.has(column)) {
      errors.push({
        category: 'AMBIGUOUS_COLUMN_MAPPING',
        row: 1,
        field,
        column,
        message: 'The same column is mapped to multiple fields.',
        remediation: 'Select a different column for each required field.',
      });
    } else {
      indices[field] = index;
      used.add(column);
    }
  }
  return { indices, errors };
}
