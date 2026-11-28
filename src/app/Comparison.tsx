import { MappingIssues } from './MappingIssues';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  parseCsv,
  parsePredictionCsv,
  suggestColumnMapping,
} from '../features/import';
import type {
  ColumnMapping,
  CsvParseResult,
  ImportError,
  ImportWarning,
  PredictionRecord,
} from '../features/import';
import { evaluatePredictions } from '../features/evaluation';
import type {
  EvaluationResult,
  ConfusionMatrix,
  EvaluatedPrediction,
} from '../features/evaluation';
import { compareEvaluatedRuns } from '../features/comparison';
import { serializeComparisonGroup } from '../features/export/csv';
import type {
  AlignedPrediction,
  ComparisonGroupName,
} from '../features/comparison';

type Run = { name: string; records: PredictionRecord[]; threshold: number };

const emptyMapping: ColumnMapping = { exampleId: '', trueLabel: '', score: '' };
const fields: { key: keyof ColumnMapping; label: string }[] = [
  { key: 'exampleId', label: 'Example ID' },
  { key: 'trueLabel', label: 'True label' },
  { key: 'score', label: 'Score' },
];

function ImportPanel({
  side,
  run,
  onChange,
}: {
  side: 'A' | 'B';
  run: Run | null;
  onChange: (run: Run | null) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [content, setContent] = useState('');
  const [parsed, setParsed] = useState<CsvParseResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [warnings, setWarnings] = useState<ImportWarning[]>([]);
  const [readError, setReadError] = useState('');
  const [summary, setSummary] = useState<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useEffect(() => {
    return () => {
      request.current++;
    };
  }, []);
  function reset() {
    request.current++;
    setFile(null);
    setContent('');
    setParsed(null);
    setMapping(emptyMapping);
    setErrors([]);
    setWarnings([]);
    setReadError('');
    setSummary(null);
    onChange(null);
    if (input.current) input.current.value = '';
  }
  async function choose(next?: File) {
    if (!next) return;
    const token = ++request.current;
    setFile(next);
    setContent('');
    setParsed(null);
    setMapping(emptyMapping);
    setErrors([]);
    setWarnings([]);
    setReadError('');
    setSummary(null);
    onChange(null);
    try {
      const text = await next.text();
      if (token !== request.current) return;
      const result = parseCsv(text);
      setContent(text);
      setParsed(result);
      setWarnings(result.warnings);
      if (result.ok)
        setMapping({
          ...emptyMapping,
          ...suggestColumnMapping(result.headers).mapping,
        });
      else setErrors(result.errors);
    } catch {
      if (token === request.current)
        setReadError(
          'Could not read this file. Select it again or choose another file.',
        );
    }
  }
  function validate() {
    const result = parsePredictionCsv(content, mapping);
    setWarnings(result.warnings);
    setSummary(result.summary);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onChange({
      name: file?.name.replace(/\.csv$/i, '') || `Model ${side}`,
      records: result.dataset.records,
      threshold: 0.5,
    });
  }
  return (
    <section
      className="sidebar compare-import"
      aria-label={`Model ${side} import`}
    >
      <h2>Model {side}</h2>
      <div
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void choose(e.dataTransfer.files[0]);
        }}
      >
        <p>Drag and drop a CSV, or choose a file.</p>
        <button
          className="button secondary"
          onClick={() => input.current?.click()}
        >
          {file ? 'Replace file' : 'Choose CSV file'}
        </button>
        <input
          hidden
          ref={input}
          type="file"
          accept=".csv,text/csv"
          aria-label={`Model ${side} CSV file`}
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {file && (
        <div className="file-info">
          <div>
            <strong>{file.name}</strong>
            <small>{(file.size / 1024).toFixed(1)} KB · Stored in memory</small>
          </div>
          <button className="text-button" onClick={reset}>
            Reset Model {side}
          </button>
        </div>
      )}
      {run && (
        <>
          <p className="summary" role="status">
            {run.records.length} validated examples
          </p>
          <label className="run-label">
            Model {side} name
            <input
              value={run.name}
              onChange={(e) => onChange({ ...run, name: e.target.value })}
            />
          </label>
          <label className="compare-threshold">
            Model {side} threshold <strong>{run.threshold.toFixed(2)}</strong>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={run.threshold}
              onChange={(e) =>
                onChange({ ...run, threshold: Number(e.target.value) })
              }
            />
          </label>
        </>
      )}
      {parsed?.ok && !run && (
        <div className="mapping">
          <h3>Map your columns</h3>
          <MappingIssues headers={parsed.headers} mapping={mapping} />
          <p>
            Higher scores indicate stronger evidence for class 1. Scores enable
            threshold adjustment.
          </p>
          {fields.map(({ key, label }) => (
            <label key={key}>
              {label}
              <select
                value={mapping[key]}
                onChange={(e) => {
                  setMapping({ ...mapping, [key]: e.target.value });
                  setErrors([]);
                  setSummary(null);
                  setWarnings(parsed.warnings);
                }}
              >
                <option value="">Select a column</option>
                {parsed.headers.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <div className="preview-scroll">
            <table>
              <caption>First {Math.min(3, parsed.rows.length)} rows</caption>
              <thead>
                <tr>
                  {parsed.headers.map((header) => (
                    <th key={header} scope="col">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsed.rows.slice(0, 3).map((row) => (
                  <tr key={row.row}>
                    {parsed.headers.map((header, index) => (
                      <td key={header}>{row.values[index]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="button primary full" onClick={validate}>
            Validate Model {side}
          </button>
        </div>
      )}
      {summary && (
        <p className="summary">
          {summary.totalRows} rows · {summary.validRows} valid ·{' '}
          {summary.invalidRows} invalid
        </p>
      )}
      {warnings.length > 0 && (
        <div className="notice" role="status">
          {warnings.map((warning, i) => (
            <p key={i}>
              {warning.message} ({warning.count})
            </p>
          ))}
        </div>
      )}
      {readError && <p role="alert">{readError}</p>}
      {errors.length > 0 && (
        <div className="errors" role="alert">
          <h3>Check Model {side}</h3>
          <p>{errors.length} validation {errors.length === 1 ? 'issue' : 'issues'}</p>
          <ul>
            {errors.map((error, i) => (
              <li key={i}>
                <strong>{error.category}</strong>
                {error.row !== undefined && ` · Row ${error.row}`}
                {(error.column || error.field) && ` · ${error.column || error.field}`}
                <p>{error.message}</p>
                <small>{error.remediation}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const groupLabels: {
  key: ComparisonGroupName;
  title: string;
  description: string;
}[] = [
  {
    key: 'fixedByB',
    title: 'Fixed by B',
    description: 'A was wrong and B was correct.',
  },
  {
    key: 'newMistakesInB',
    title: 'New mistakes in B',
    description: 'A was correct and B was wrong.',
  },
  {
    key: 'wrongInBoth',
    title: 'Wrong in both',
    description: 'Both models were wrong.',
  },
  {
    key: 'correctInBoth',
    title: 'Correct in both',
    description: 'Both models were correct.',
  },
];
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
function Matrix({
  name,
  matrix,
}: {
  name: string;
  matrix: Readonly<ConfusionMatrix>;
}) {
  return (
    <div className="matrix-scroll">
      <table className="compare-matrix">
        <caption>{name} · shared examples</caption>
        <thead>
          <tr>
            <th>Actual / predicted</th>
            <th>Positive (1)</th>
            <th>Negative (0)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Positive (1)</th>
            <td>TP {matrix.truePositive}</td>
            <td>FN {matrix.falseNegative}</td>
          </tr>
          <tr>
            <th>Negative (0)</th>
            <td>FP {matrix.falsePositive}</td>
            <td>TN {matrix.trueNegative}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
function GroupTable({
  rows,
  thresholdA,
  thresholdB,
}: {
  rows: readonly AlignedPrediction[];
  thresholdA: number;
  thresholdB: number;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / 25));
  const current = Math.min(page, pages - 1);
  return (
    <>
      <p>
        Threshold A {thresholdA.toFixed(2)} · Threshold B{' '}
        {thresholdB.toFixed(2)}
      </p>
      {rows.length === 0 ? (
        <div className="normal-empty"><h4>No examples in this group.</h4><p>Choose a group with examples above to inspect its predictions.</p></div>
      ) : (
        <div className="table-scroll">
          <table className="predictions">
            <thead>
              <tr>
                <th>Example ID</th>
                <th>Actual</th>
                <th>A predicted</th>
                <th>A score</th>
                <th>B predicted</th>
                <th>B score</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(current * 25, (current + 1) * 25).map((pair) => (
                <tr key={pair.a.exampleId}>
                  <td className="example-id">{pair.a.exampleId}</td>
                  <td>{pair.a.trueLabel}</td>
                  <td>{pair.a.predictedLabel}</td>
                  <td>{pair.a.score}</td>
                  <td>{pair.b.predictedLabel}</td>
                  <td>{pair.b.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pagination">
        <span>
          Page {current + 1} of {pages}
        </span>
        <div>
          <button disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <button
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}
function Unmatched({
  title,
  rows,
}: {
  title: string;
  rows: readonly Readonly<EvaluatedPrediction>[];
}) {
  return (
    <details>
      <summary>
        {title} ({rows.length})
      </summary>
      {rows.length ? (
        <ul>
          {rows.map((row) => (
            <li className="example-id" key={row.exampleId}>
              {row.exampleId}
            </li>
          ))}
        </ul>
      ) : (
        <p>No unmatched examples.</p>
      )}
    </details>
  );
}
function Dashboard({
  a,
  b,
  nameA,
  nameB,
}: {
  a: EvaluationResult;
  b: EvaluationResult;
  nameA: string;
  nameB: string;
}) {
  const comparison = useMemo(() => compareEvaluatedRuns(a, b), [a, b]);
  const [group, setGroup] = useState<ComparisonGroupName>('fixedByB');
  if (comparison.status === 'invalid')
    return (
      <section className="panel" role="alert">
        <h2>Comparison unavailable</h2>
        <p>{comparison.error.message}</p>
      </section>
    );
  const { alignment } = comparison;
  return (
    <>
      <section className="panel">
        <h2>Comparison overview</h2>
        <p>
          Model A: {nameA} | Model B: {nameB}
        </p>
        <p>
          Model A · {a.total} examples · threshold {a.threshold.toFixed(2)} |
          Model B · {b.total} examples · threshold {b.threshold.toFixed(2)}
        </p>
        <p>
          Status: {comparison.status} · Shared {alignment.sharedCount} · A only{' '}
          {alignment.aOnlyCount} · B only {alignment.bOnlyCount}
        </p>
        {comparison.status === 'blocked' && (
          <div className="errors" role="alert">
            <h3>Conflicting ground-truth labels</h3>
            <p>
              Correct the labels in the source CSV files and import them again.
            </p>
            <ul>
              {alignment.conflicts.map((c) => (
                <li key={c.exampleId}>
                  <span className="example-id">{c.exampleId}</span> · A{' '}
                  {c.trueLabelA} · B {c.trueLabelB}
                </li>
              ))}
            </ul>
          </div>
        )}
        {comparison.status === 'not-comparable' && (
          <div className="errors" role="alert">
            <p>
              No common example IDs were found. Check that both CSVs use the
              same identifiers.
            </p>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>Unmatched examples</h2>
        {comparison.status === 'success' && alignment.aOnlyCount + alignment.bOnlyCount > 0 ? (
          <p className="notice" role="status">Unmatched IDs are excluded. Paired evaluation continues on the {alignment.sharedCount} shared examples.</p>
        ) : <p>These examples are excluded from paired metrics.</p>}
        <Unmatched title="Only in A" rows={alignment.aOnly} />
        <Unmatched title="Only in B" rows={alignment.bOnly} />
      </section>
      {comparison.status === 'success' && (
        <>
          <section className="panel">
            <h2>Paired metrics</h2>
            <p>
              Both models are evaluated on the same {alignment.sharedCount}{' '}
              shared examples. Difference is B − A in percentage points.
            </p>
            <div className="table-scroll">
              <table className="compare-metrics">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Model A</th>
                    <th>Model B</th>
                    <th>B − A</th>
                  </tr>
                </thead>
                <tbody>
                  {(['accuracy', 'precision', 'recall', 'f1'] as const).map(
                    (key) => {
                      const metric = comparison.pairedMetrics[key];
                      return (
                        <tr key={key}>
                          <th>
                            {key === 'f1'
                              ? 'F1 score'
                              : key[0].toUpperCase() + key.slice(1)}
                          </th>
                          <td>{pct(metric.runA)}</td>
                          <td>{pct(metric.runB)}</td>
                          <td>
                            {metric.difference > 0 ? '+' : ''}
                            {(metric.difference * 100).toFixed(1)} pp
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Confusion matrices</h2>
            <div className="compare-grid">
              <Matrix
                name="Model A"
                matrix={comparison.pairedConfusionMatrices.runA}
              />
              <Matrix
                name="Model B"
                matrix={comparison.pairedConfusionMatrices.runB}
              />
            </div>
          </section>
          <section className="panel">
            <h2>Compare individual examples</h2>
            <div className="group-buttons">
              {groupLabels.map((item) => (
                <button
                  key={item.key}
                  className="button secondary"
                  aria-pressed={group === item.key}
                  onClick={() => setGroup(item.key)}
                >
                  {item.title} ({comparison.groups[item.key].count})
                </button>
              ))}
            </div>
            <h3>{groupLabels.find((item) => item.key === group)?.title}</h3>
            <p>{groupLabels.find((item) => item.key === group)?.description}</p>
            <button
              type="button"
              className="button secondary"
              disabled={comparison.groups[group].count === 0}
              onClick={() => {
                const csv = serializeComparisonGroup(
                  comparison.groups[group].examples,
                  group,
                  nameA,
                  nameB,
                  comparison.thresholdA,
                  comparison.thresholdB,
                );
                const url = URL.createObjectURL(
                  new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                );
                const link = document.createElement('a');
                const safeName = (name: string) =>
                  name
                    .replace(/[^a-zA-Z0-9_-]+/g, '-')
                    .replace(/^-+|-+$/g, '')
                    .slice(0, 40) || 'model';
                link.href = url;
                link.download = `${group}-${safeName(nameA)}-vs-${safeName(nameB)}.csv`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Export selected group as CSV
            </button>
            <GroupTable
              key={group}
              rows={comparison.groups[group].examples}
              thresholdA={comparison.thresholdA}
              thresholdB={comparison.thresholdB}
            />
          </section>
        </>
      )}
    </>
  );
}
export default function Comparison() {
  const [a, setA] = useState<Run | null>(null);
  const [b, setB] = useState<Run | null>(null);
  const [generation, setGeneration] = useState(0);
  const evaluatedA = useMemo(
    () => (a ? evaluatePredictions(a.records, a.threshold) : null),
    [a],
  );
  const evaluatedB = useMemo(
    () => (b ? evaluatePredictions(b.records, b.threshold) : null),
    [b],
  );
  return (
    <main className="layout compare-layout">
      <div className="panel-heading">
        <div>
          <h1>Compare two models</h1>
          <p>Inspect how predictions change across the same examples.</p>
        </div>
        <button
          className="button secondary"
          onClick={() => {
            setA(null);
            setB(null);
            setGeneration((x) => x + 1);
          }}
        >
          Reset comparison
        </button>
      </div>
      <p>
        Scores ≥ threshold predict class 1. Choose thresholds using validation
        data and evaluate final performance on separate held-out data.
      </p>
      <div className="compare-grid">
        <ImportPanel key={`A${generation}`} side="A" run={a} onChange={setA} />
        <ImportPanel key={`B${generation}`} side="B" run={b} onChange={setB} />
      </div>
      {evaluatedA && !evaluatedA.ok && (
        <p role="alert">{evaluatedA.error.message}</p>
      )}
      {evaluatedB && !evaluatedB.ok && (
        <p role="alert">{evaluatedB.error.message}</p>
      )}
      {evaluatedA?.ok && evaluatedB?.ok ? (
        <Dashboard
          a={evaluatedA.result}
          b={evaluatedB.result}
          nameA={a!.name}
          nameB={b!.name}
        />
      ) : (
        <section className="panel">
          <h2>Waiting for both models</h2>
          <p role="status">{a ? 'Model A is ready. Import and validate Model B.' : b ? 'Model B is ready. Import and validate Model A.' : 'Import and validate Model A and Model B to compare them.'}</p>
        </section>
      )}
    </main>
  );
}
