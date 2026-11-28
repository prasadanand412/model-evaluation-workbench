import { BrandMark } from './BrandMark';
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
import type { EvaluatedPrediction } from '../features/evaluation';
import Comparison from './Comparison';
import { Account } from '../features/auth/Account';
import { callbackCode, callbackError } from '../features/auth/client';
import { useAuth } from '../features/auth/context';
import { ReleaseFallback } from './ReleaseFallback';
import { MappingIssues } from './MappingIssues';
import { Background } from './Background';
import { EntryPrompt } from './EntryPrompt';
import { Landing } from './Landing';
import { Onboarding } from './Onboarding';
import { SiteHeader } from './SiteHeader';

type Filter =
  | 'All examples'
  | 'Correct predictions'
  | 'Incorrect predictions'
  | 'True positives'
  | 'False positives'
  | 'True negatives'
  | 'False negatives';
const filters: Filter[] = [
  'All examples',
  'Correct predictions',
  'Incorrect predictions',
  'True positives',
  'False positives',
  'True negatives',
  'False negatives',
];
const labels: Record<keyof ColumnMapping, string> = {
  exampleId: 'Example ID',
  trueLabel: 'True label',
  score: 'Score',
};
const emptyMapping: ColumnMapping = { exampleId: '', trueLabel: '', score: '' };

function matches(p: EvaluatedPrediction, filter: Filter) {
  switch (filter) {
    case 'Correct predictions':
      return p.predictedLabel === p.trueLabel;
    case 'Incorrect predictions':
      return p.predictedLabel !== p.trueLabel;
    case 'True positives':
      return p.predictedLabel === 1 && p.trueLabel === 1;
    case 'False positives':
      return p.predictedLabel === 1 && p.trueLabel === 0;
    case 'True negatives':
      return p.predictedLabel === 0 && p.trueLabel === 0;
    case 'False negatives':
      return p.predictedLabel === 0 && p.trueLabel === 1;
    default:
      return true;
  }
}

export default function App() {
  const [mode, setMode] = useState<'single' | 'comparison'>('single');
  const [started, setStarted] = useState(callbackCode || callbackError);
  const [pendingMode, setPendingMode] = useState<'single' | 'comparison' | null>(
    null,
  );
  const { isAuthenticated } = useAuth();
  const [staticOnly, setStaticOnly] = useState(false);
  const [graphicsFailed, setGraphicsFailed] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authScreen, setAuthScreen] = useState<'login' | 'signup'>('login');
  const [file, setFile] = useState<File | null>(null);
  const [content, setContent] = useState('');
  const [parsed, setParsed] = useState<CsvParseResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [warnings, setWarnings] = useState<ImportWarning[]>([]);
  const [summary, setSummary] = useState<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
  } | null>(null);
  const [records, setRecords] = useState<PredictionRecord[] | null>(null);
  const [name, setName] = useState('');
  const [threshold, setThreshold] = useState(0.5);
  const [filter, setFilter] = useState<Filter>('All examples');
  const [page, setPage] = useState(0);
  const [fileError, setFileError] = useState('');
  const request = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.classList.toggle('workbench-active', started);
    return () => document.body.classList.remove('workbench-active');
  }, [started]);

  function reset() {
    request.current++;
    setFile(null);
    setContent('');
    setParsed(null);
    setMapping(emptyMapping);
    setErrors([]);
    setWarnings([]);
    setSummary(null);
    setRecords(null);
    setName('');
    setThreshold(0.5);
    setFilter('All examples');
    setPage(0);
    setFileError('');
    if (input.current) input.current.value = '';
  }

  async function choose(next?: File) {
    if (!next) return;
    const token = ++request.current;
    setRecords(null);
    setContent('');
    setParsed(null);
    setErrors([]);
    setWarnings([]);
    setSummary(null);
    setMapping(emptyMapping);
    setFile(next);
    setName(next.name.replace(/\.csv$/i, '') || 'Untitled run');
    setThreshold(0.5);
    setFilter('All examples');
    setPage(0);
    setFileError('');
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
        setFileError(
          'Unable to read this file. Choose it again or select another file.',
        );
    }
  }

  function submit() {
    const result = parsePredictionCsv(content, mapping);
    setWarnings(result.warnings);
    if (!result.ok) {
      setErrors(result.errors);
      setSummary(result.summary);
      return;
    }
    setErrors([]);
    setSummary(result.summary);
    setRecords(result.dataset.records);
    setPage(0);
  }

  const outcome = useMemo(
    () => (records ? evaluatePredictions(records, threshold) : null),
    [records, threshold],
  );
  const evaluation = outcome?.ok ? outcome.result : null;
  const visible = useMemo(
    () => evaluation?.predictions.filter((p) => matches(p, filter)) ?? [],
    [evaluation, filter],
  );
  const pageSize = 25;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const selectedPage = Math.min(page, pages - 1);
  const matrix = evaluation?.confusionMatrix;
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

  useEffect(() => {
    if (isAuthenticated && pendingMode) {
      setMode(pendingMode);
      setStarted(true);
      setPendingMode(null);
      setAuthOpen(false);
    }
  }, [isAuthenticated, pendingMode]);

  if (!started) {
    function requestEntry(nextMode: 'single' | 'comparison') {
      if (isAuthenticated) enter(nextMode);
      else setPendingMode(nextMode);
    }
    function enter(nextMode: 'single' | 'comparison' | null) {
      if (nextMode) {
        setMode(nextMode);
        setStarted(true);
      }
      setPendingMode(null);
      setAuthOpen(false);
    }
    return (
      <>
        {graphicsFailed ? (
          <ReleaseFallback media onRecover={() => { setStaticOnly(true); setGraphicsFailed(false); }} />
        ) : (
          <>
            <SiteHeader />
            <Background onFailure={setGraphicsFailed} staticOnly={staticOnly} />
            <main>
              <Landing focusTitle={staticOnly} />
              <Onboarding onStart={requestEntry} />
            </main>
          </>
        )}
        <EntryPrompt
          open={pendingMode !== null && !authOpen}
          mode={pendingMode ?? 'single'}
          onGuest={() => enter(pendingMode)}
          onSignIn={() => {
            setAuthScreen('login');
            setAuthOpen(true);
          }}
          onSignUp={() => {
            setAuthScreen('signup');
            setAuthOpen(true);
          }}
          onClose={() => setPendingMode(null)}
        />
        <Account
          hideTrigger
          open={authOpen}
          initialScreen={authScreen}
          onClose={() => {
            setAuthOpen(false);
            setPendingMode(null);
          }}
          onAuthenticated={() => enter(pendingMode)}
        />
      </>
    );
  }

  return (
    <div className="app" data-nosnippet>
      <header className="header">
        <div className="brand">
          <BrandMark className="brandmark" />
          <div>
            <strong>Model Evaluation</strong>
            <span>WORKBENCH</span>
          </div>
        </div>
        <div className="header-note">
          <span aria-hidden="true">●</span> Local workspace <Account />
        </div>
      </header>
      <nav className="mode-nav" aria-label="Evaluation mode"><button className="button secondary" aria-pressed={mode === 'single'} onClick={() => setMode('single')}>Single-run evaluation</button><button className="button secondary" aria-pressed={mode === 'comparison'} onClick={() => setMode('comparison')}>Compare two models</button></nav>
      <div hidden={mode !== 'comparison'}><Comparison /></div>
      <main className="layout" hidden={mode !== 'single'}>
        <div className="intro">
          <div>
            <p className="eyebrow">MODEL EVALUATION WORKBENCH</p>
            <h1>Understand your predictions.</h1>
            <p>
              Move beyond a single score. Explore where your classifier gets it
              right and where it needs attention.
            </p>
          </div>
          <span className="privacy">
            ◈ &nbsp;Your data stays on this device
          </span>
        </div>
        <div className="workspace">
          <aside className="sidebar">
            <div className="section-heading">
              <span className="step">01</span>
              <div>
                <h2>Dataset</h2>
                <p>Import predictions to begin</p>
              </div>
            </div>
            <div
              className="dropzone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void choose(event.dataTransfer.files[0]);
              }}
            >
              <div className="upload-icon" aria-hidden="true">
                ↑
              </div>
              <strong>
                {file ? 'Replace your CSV' : 'Bring your predictions'}
              </strong>
              <p>
                Drag and drop a CSV here, or select a file from your device.
              </p>
              <button
                type="button"
                className="button secondary"
                onClick={() => input.current?.click()}
              >
                {file ? 'Choose another file' : 'Choose CSV file'}
              </button>
              <input
                ref={input}
                hidden
                type="file"
                accept=".csv,text/csv"
                aria-label="Choose CSV file"
                onChange={(event) => {
                  void choose(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </div>
            {file && (
              <div className="file-info">
                <span className="file-icon" aria-hidden="true">
                  CSV
                </span>
                <div>
                  <strong>{file.name}</strong>
                  <small>
                    {(file.size / 1024).toFixed(1)} KB · Stored in memory
                  </small>
                </div>
                <button className="text-button" onClick={reset}>
                  Reset
                </button>
              </div>
            )}
            {fileError && (
              <p className="alert" role="alert">
                {fileError}
              </p>
            )}
            {parsed?.ok && !records && (
              <div className="mapping">
                <h3>Map your columns</h3>
                <MappingIssues headers={parsed.headers} mapping={mapping} />
                {Object.values(mapping).some((value) => !value) && (
                  <p role="status">
                    Choose a column for each field. Some headers could not be
                    matched uniquely.
                  </p>
                )}
                <p>
                  Match each field to a column in your file. A score lets you
                  explore different thresholds. Higher scores indicate stronger evidence for class 1.
                </p>
                {(Object.keys(labels) as (keyof ColumnMapping)[]).map((key) => (
                  <label key={key}>
                    {labels[key]}
                    <select
                      value={mapping[key]}
                      onChange={(event) => {
                        setMapping({ ...mapping, [key]: event.target.value });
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
                <div className="preview-scroll" aria-label="CSV sample preview">
                  <table>
                    <caption>First {Math.min(3, parsed.rows.length)} rows</caption>
                    <thead><tr>{parsed.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
                    <tbody>{parsed.rows.slice(0, 3).map((row) => <tr key={row.row}>{parsed.headers.map((header, index) => <td key={header}>{row.values[index]}</td>)}</tr>)}</tbody>
                  </table>
                </div>
                <button className="button primary full" onClick={submit}>
                  Validate and evaluate
                </button>
              </div>
            )}
            {summary && (
              <p className="summary" aria-live="polite">
                {summary.totalRows} rows · {summary.validRows} valid ·{' '}
                {summary.invalidRows} invalid
              </p>
            )}
            {warnings.length > 0 && (
              <div className="notice" role="status">
                {warnings.map((w, i) => (
                  <p key={i}>
                    {w.message} ({w.count})
                  </p>
                ))}
              </div>
            )}
            {errors.length > 0 && (
              <div className="errors" role="alert">
                <h3>Check your file</h3>
                <p>
                  {errors.length} issue{errors.length === 1 ? '' : 's'} found
                </p>
                <ul>
                  {errors.map((e, i) => (
                    <li key={i}>
                      <strong>{e.category}</strong>
                      {e.row !== undefined && <span> · Row {e.row}</span>}
                      {(e.column || e.field) && <span> · {e.column || e.field}</span>}
                      <p>{e.message}</p>
                      <small>{e.remediation}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="sidebar-foot">
              <strong>Expected data</strong>
              <p>
                One row per example, with an ID, true label (0 or 1), and a
                score from 0 to 1.
              </p>
            </div>
          </aside>
          <div className="content">
            {!evaluation ? (
              <div className="empty">
                <h2>{errors.length || fileError ? 'Dataset needs attention' : 'See the story behind the score.'}</h2>
                <p>
                  {errors.length || fileError ? 'Review the import details. Update the column mapping or choose a corrected CSV.' : file ? 'Map the ID, label, and score columns, then validate your file.' : 'Import a prediction file to explore model performance, adjust the threshold, and inspect individual results.'}
                </p>
                {!file && <button className="text-button" onClick={() => input.current?.click()}>Import a prediction file</button>}

              </div>
            ) : (
              <>
                <section className="overview">
                  <div className="overview-top">
                    <div>
                      <p className="eyebrow">SINGLE-RUN ANALYSIS</p>
                      <label className="run-label">
                        Run name
                        <input
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                        />
                      </label>
                      <p>
                        {evaluation.total} evaluated examples ·{' '}
                        {matrix!.truePositive + matrix!.falseNegative} actual
                        positive ·{' '}
                        {matrix!.trueNegative + matrix!.falsePositive} actual
                        negative
                      </p>
                    </div>
                    <div className="threshold-value">
                      <span>Current threshold</span>
                      <strong>{threshold.toFixed(2)}</strong>
                    </div>
                  </div>
                  <div className="threshold">
                    <div className="threshold-copy">
                      <label htmlFor="threshold">
                        Classification threshold
                      </label>
                      <span>Scores ≥ threshold predict class 1</span>
                    </div>
                    <input
                      id="threshold"
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={threshold}
                      onChange={(event) => {
                        setThreshold(Number(event.target.value));
                        setPage(0);
                      }}
                    />
                    <div className="range-ends">
                      <span>0.00</span>
                      <span>1.00</span>
                    </div>
                  </div>
                </section>
                <section className="metrics" aria-label="Evaluation metrics">
                  {(
                    [
                      { label: 'Accuracy', key: 'accuracy' },
                      { label: 'Precision', key: 'precision' },
                      { label: 'Recall', key: 'recall' },
                      { label: 'F1 score', key: 'f1' },
                    ] as const
                  ).map(({ label, key }) => (
                    <article className="metric" key={key}>
                      <span>{label}</span>
                      <strong>{percent(evaluation.metrics[key])}</strong>
                      <small>
                        {key === 'accuracy'
                          ? `${matrix!.truePositive + matrix!.trueNegative} / ${evaluation.total} correct`
                          : key === 'precision'
                            ? `${matrix!.truePositive} / ${matrix!.truePositive + matrix!.falsePositive} predicted positive`
                            : key === 'recall'
                              ? `${matrix!.truePositive} / ${matrix!.truePositive + matrix!.falseNegative} actual positive`
                              : `${2 * matrix!.truePositive} / ${2 * matrix!.truePositive + matrix!.falsePositive + matrix!.falseNegative} weighted outcomes`}
                      </small>
                    </article>
                  ))}
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">CLASSIFICATION RESULTS</p>
                      <h2>Confusion matrix</h2>
                      <p>How predictions compare with the actual labels.</p>
                    </div>
                    <span className="count-pill">
                      {evaluation.total} examples
                    </span>
                  </div>
                  <div className="matrix-scroll">
                    <table className="matrix">
                      <thead>
                        <tr>
                          <th scope="col">Actual / predicted</th>
                          <th scope="col">
                            Positive <span>Class 1</span>
                          </th>
                          <th scope="col">
                            Negative <span>Class 0</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row">
                            Positive <span>Class 1</span>
                          </th>
                          <td>
                            <button
                              onClick={() => {
                                setFilter('True positives');
                                setPage(0);
                              }}
                            >
                              <strong>{matrix!.truePositive}</strong>
                              <span>True positives</span>
                            </button>
                          </td>
                          <td>
                            <button
                              onClick={() => {
                                setFilter('False negatives');
                                setPage(0);
                              }}
                            >
                              <strong>{matrix!.falseNegative}</strong>
                              <span>False negatives</span>
                            </button>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">
                            Negative <span>Class 0</span>
                          </th>
                          <td>
                            <button
                              onClick={() => {
                                setFilter('False positives');
                                setPage(0);
                              }}
                            >
                              <strong>{matrix!.falsePositive}</strong>
                              <span>False positives</span>
                            </button>
                          </td>
                          <td>
                            <button
                              onClick={() => {
                                setFilter('True negatives');
                                setPage(0);
                              }}
                            >
                              <strong>{matrix!.trueNegative}</strong>
                              <span>True negatives</span>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">PREDICTION REVIEW</p>
                      <h2>Inspect examples</h2>
                      <p>
                        Showing {visible.length} of {evaluation.total} examples.
                      </p>
                    </div>
                    <label className="filter-label">
                      Filter
                      <select
                        value={filter}
                        onChange={(event) => {
                          setFilter(event.target.value as Filter);
                          setPage(0);
                        }}
                      >
                        {filters.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="table-scroll">
                    <table className="predictions">
                      <thead>
                        <tr>
                          <th>Example ID</th>
                          <th>Actual</th>
                          <th>Predicted</th>
                          <th>Score</th>
                          <th>Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visible
                          .slice(
                            selectedPage * pageSize,
                            (selectedPage + 1) * pageSize,
                          )
                          .map((p) => (
                            <tr key={p.exampleId}>
                              <td className="example-id">{p.exampleId}</td>
                              <td>{p.trueLabel}</td>
                              <td>{p.predictedLabel}</td>
                              <td>{p.score}</td>
                              <td>
                                <span
                                  className={
                                    p.predictedLabel === p.trueLabel
                                      ? 'badge correct'
                                      : 'badge incorrect'
                                  }
                                >
                                  {p.predictedLabel === p.trueLabel
                                    ? 'Correct'
                                    : 'Incorrect'}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {!visible.length && (
                      <div className="normal-empty"><h3>No examples match this filter.</h3><p>Clear the filter to see the full run.</p></div>
                    )}
                    {visible.length === 0 && (
                      <button className="button secondary" onClick={() => { setFilter('All examples'); setPage(0); }}>Show all examples</button>
                    )}
                  </div>
                  <div className="pagination">
                    <span>
                      Page {selectedPage + 1} of {pages}
                    </span>
                    <div>
                      <button
                        disabled={selectedPage === 0}
                        onClick={() => setPage(selectedPage - 1)}
                      >
                        Previous
                      </button>
                      <button
                        disabled={selectedPage + 1 >= pages}
                        onClick={() => setPage(selectedPage + 1)}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
        <footer>
          Built for thoughtful model evaluation <span>·</span> Your files stay
          local
        </footer>
      </main>
    </div>
  );
}
