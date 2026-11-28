# CSV data contract

UTF-8 CSV with a header and at least one record. Map three distinct columns. Extra columns can be ignored.

```csv
example_id,true_label,score
scene-03,1,0.46
scene-05,0,0.48
```

Preserve each nonempty unique ID exactly as a string, including leading zeros. No trimming or numeric normalization for matching. Ground truth is 0 or 1. Scores must be finite numeric values in [0,1]; higher values indicate stronger evidence for class 1. Scores need not be calibrated probabilities. Explain why the score is required during mapping.

Reject ambiguous mappings, blank required fields, duplicate IDs, malformed records and invalid labels or scores. Surface representative record numbers, reasons and counts. Single-class files are valid. Join runs on exact IDs. Show A-only and B-only records separately and visibly. Block paired results for conflicting shared labels. For zero overlap retain individual results and explain the absence of paired results. Export the active group with both run settings.

## Import module API

Import these functions and their types from `src/features/import/index.ts`.

- `parseCsv(content)` reads decoded UTF-8 text and returns headers, string fields and source line numbers, or structured parse errors. A UTF-8 BOM is supported.
- `suggestColumnMapping(headers)` returns unique alias matches and issues for missing or ambiguous matches. Confirm or override the suggestions before importing.
- `parsePredictionCsv(content, mapping)` takes three exact header names and returns normalized records and counts on success. On failure it returns a stage, errors and warnings. Counts are available after row validation, including on validation failures. Syntax and mapping failures have a null summary because row validation did not run. Failed imports expose no dataset.

The header starts on line 1. Row numbers refer to the physical line where each record starts, including after blank lines and multiline fields. Empty or whitespace-only lines below the header are skipped with a count warning. A quoted empty field and a row of empty fields still require validation. Invalid field counts are reported during row validation. Every occurrence of a duplicate ID counts as invalid.

Valid IDs keep their exact spelling. Surrounding whitespace is a validation error. Labels must be the literal strings 0 or 1. Scores may use decimal or scientific notation and surrounding whitespace, provided the parsed number is finite and within the inclusive range.

## Comparison CSV export

The selected group is exported as UTF-8 CSV with a header and one row per shared example. Columns are `example_id`, `true_label`, `model_a_score`, `model_a_prediction`, `model_b_score`, `model_b_prediction`, `group`, `model_a_name`, `model_b_name`, `model_a_threshold`, and `model_b_threshold`. Group names use the comparison API values `fixedByB`, `newMistakesInB`, `wrongInBoth`, and `correctInBoth`. Names and thresholds are repeated on every row so each row carries its comparison settings. Empty groups cannot be downloaded. IDs are CSV strings, so configure spreadsheet imports to treat `example_id` as text to retain leading zeros.
