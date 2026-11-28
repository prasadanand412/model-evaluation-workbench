export const siteName = 'Model Evaluation Workbench';
export const home = {
  title: 'Binary Classification Evaluation Tool | Model Evaluation Workbench',
  description:
    'Evaluate binary classifier predictions from a CSV. Adjust thresholds, inspect confusion matrices, and compare two models on shared examples in your browser.',
};

export const guides = [
  {
    slug: 'model-comparison',
    label: 'Model comparison',
    heading: 'Compare two binary classification models',
    description:
      'Learn how to evaluate binary classifiers, choose thresholds, read confusion matrices, and compare two runs on the same examples.',
    body: `
<p>To compare two binary classifiers, evaluate their predictions against the same ground-truth labels on the same examples. Match runs by example ID, choose a threshold for each model, and inspect which predictions improved or regressed.</p>
<h2 id="binary-evaluation">How do you evaluate a binary classifier?</h2>
<p>Binary classification evaluation measures how well predictions distinguish two classes on labeled examples. Import a CSV of saved scores and labels, choose a cutoff for class 1, then inspect the confusion matrix, metrics, and example-level errors. You can do this with one model in the workbench.</p>
<h3 id="confusion-matrix">What is a confusion matrix?</h3>
<p>A confusion matrix counts outcomes by actual and predicted class:</p>
<dl>
<dt>True positive (TP)</dt><dd>Actual 1, predicted 1.</dd>
<dt>True negative (TN)</dt><dd>Actual 0, predicted 0.</dd>
<dt>False positive (FP)</dt><dd>Actual 0, predicted 1.</dd>
<dt>False negative (FN)</dt><dd>Actual 1, predicted 0.</dd>
</dl>
<h3 id="metrics">What do accuracy, precision, recall, and F1 measure?</h3>
<dl>
<dt>Accuracy</dt><dd>The fraction of all predictions that are correct, (TP + TN) / total.</dd>
<dt>Precision</dt><dd>The fraction of positive predictions that are correct, TP / (TP + FP).</dd>
<dt>Recall</dt><dd>The fraction of actual positives found, TP / (TP + FN).</dd>
<dt>F1 score</dt><dd>The harmonic mean of precision and recall, calculated as 2TP / (2TP + FP + FN).</dd>
</dl>
<p>MEW displays zero when a precision, recall, or F1 denominator is zero. On a dataset with 95 negatives and five positives, predicting negative every time gets 95% accuracy and finds zero positives. Read the counts and choose metrics that reflect the errors you care about.</p>
<h3 id="thresholds">How does the threshold affect predictions?</h3>
<p>MEW predicts class 1 when the score is greater than or equal to the threshold. The default is 0.50 for each model. A score of 0.46 predicts class 0 at 0.50 and class 1 at 0.46. Lowering a threshold can find more positives and can also add false positives.</p>
<p>Choose a threshold on validation data according to the cost of false positives and false negatives, then report final results on a separate held-out set. Record both cutoffs. A difference between runs can come from the cutoff as well as the scores.</p>
<h2 id="paired-evaluation">What is paired model evaluation?</h2>
<p>Paired evaluation matches each example in run A with the same example in run B. The workbench calculates both sets of paired metrics and confusion matrices on that shared set. This avoids comparing scores from two different mixes of easy and hard examples. If overlap is small or unrepresentative, the result describes only that shared subset.</p>
<ol>
<li>Choose <strong>Compare two models</strong> and import and validate both CSV files.</li>
<li>Check shared and unmatched counts, then set and record both thresholds.</li>
<li>Inspect paired metrics and select a group to see the individual examples. Export the selected nonempty group as CSV if you need to review it later.</li>
</ol>
<h3>How can I find predictions a new model fixed or broke?</h3>
<p>Relative to the shared label, <strong>Fixed by B</strong> means A was wrong and B was right. <strong>New mistakes in B</strong> means A was right and B was wrong. The remaining examples are correct in both or wrong in both. In a synthetic comparison at 0.50, A can score 0.46 on positive example <code>scene-03</code> and B can score 0.72. B fixed that prediction. An equal accuracy score across both runs can still hide fixes and regressions.</p>
<h3>When are paired results unavailable?</h3>
<p>Both inputs must validate. No shared IDs means there are no pairs. A conflicting ground-truth label on any shared ID blocks paired results until the labels are reconciled at the source. Unmatched IDs alone are reported separately and excluded from paired metrics. Matching is exact and case-sensitive.</p>
<p>These results describe the supplied examples and thresholds. They do not establish statistical significance, explain why a model made a mistake, or train a new model.</p>`,
  },
  {
    slug: 'csv-format',
    label: 'CSV format',
    heading: 'CSV format for model evaluation',
    description:
      'Prepare and validate a prediction CSV with example IDs, binary ground-truth labels, and scores. See an example, mapping steps, and common fixes.',
    body: `
<p>Use a UTF-8 CSV with a header and at least one data row. Map three distinct columns to an example ID, the true class, and the score for class 1. You can ignore extra columns.</p>
<h2>Synthetic prediction CSV</h2>
<pre><code>example_id,true_label,score
scene-03,1,0.46
scene-05,0,0.48</code></pre>
<dl>
<dt>Example ID</dt><dd>A unique, nonempty string per file. Case, leading zeros, and internal spaces are significant. Leading or trailing whitespace is rejected. Use the same IDs for both runs when comparing.</dd>
<dt>True label</dt><dd>The actual class. Use the literal value 0 or 1.</dd>
<dt>Score</dt><dd>A finite number between 0 and 1, inclusive. Larger scores must indicate stronger evidence for class 1. Decimal and scientific notation are accepted. Scores need not be calibrated probabilities. A predicted-label column alone cannot support threshold analysis.</dd>
</dl>
<h2>How do I import and map columns?</h2>
<ol>
<li>Open the workbench and choose or drop your CSV. In comparison mode, use the separate Model A and Model B panels.</li>
<li>Check the preview and suggested mappings. If headers use different names or several match a field, choose the intended source column manually.</li>
<li>Validate the file. Use the row, column, and remediation shown for any issues, then map again or upload a corrected file.</li>
</ol>
<h2>What happens when data is missing or duplicated?</h2>
<p>A missing ID or duplicate ID prevents evaluation. Restore stable IDs from the original prediction export. If rows really repeat the same example, resolve duplicates in the source data before importing. Across files, a missing matching ID is reported as unmatched.</p>
<h3>Other common fixes</h3>
<ul>
<li><strong>Ambiguous or missing mapping.</strong> Pick three distinct existing columns and use unique header names.</li>
<li><strong>Invalid labels or scores.</strong> Encode ground truth as 0 or 1 and use numeric class-1 scores in the expected range.</li>
<li><strong>Malformed rows.</strong> Make the field count match the header. Quote fields containing commas, quotes, or newlines, and double any quotes inside a quoted field.</li>
</ul>
<p>Whitespace-only lines are skipped with a warning. Invalid records block the import, and the workbench does not evaluate a partial run. Preserve IDs as text when opening CSVs in a spreadsheet so that a value such as <code>001</code> keeps its leading zeros.</p>`,
  },
  {
    slug: 'privacy',
    label: 'Privacy and data handling',
    heading: 'Privacy and local data handling',
    description:
      'See what stays in your browser, what Supabase handles for optional accounts, and what happens to imported predictions and CSV exports.',
    body: `
<p>Model Evaluation Workbench processes prediction CSVs in your browser. The app does not upload imported files, filenames, IDs, labels, scores, model names, or evaluation results to a server or analytics provider.</p>
<h2>Where are predictions and results stored?</h2>
<p>Imported data and results live in browser memory for the open workbench. Replacing or resetting an import clears its active dataset. Reloading or closing the page ends the workbench session. A CSV export is created in the browser and saved wherever you choose to download it.</p>
<h2>Can I use it without an account?</h2>
<p>Yes. Guest access supports single-run evaluation, two-model comparison, and CSV export. When authentication is configured and you choose to use it, Supabase handles account credentials and sessions. Google handles its part of sign-in if you choose that option. The authentication session can be stored in the browser. Signing in does not sync comparisons or save evaluation history. A full-page OAuth redirect clears the current in-memory workbench.</p>
<h2>Does the site use analytics?</h2>
<p>This version has no product analytics integration. The host still receives ordinary requests for pages and assets, and its infrastructure may keep request logs. Authentication providers receive requests needed for sign-in. Those requests are separate from evaluating your predictions.</p>
<p>Downloaded files are under your control. Take care when saving or sharing exports that contain sensitive information.</p>`,
  },
];
