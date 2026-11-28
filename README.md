# Model Evaluation Workbench

Model Evaluation Workbench is a browser-based tool for inspecting saved binary-classifier predictions. It helps students, educators, ML practitioners, and researchers look beyond a summary score and find the individual examples where two models make different mistakes. Two runs can have the same accuracy while fixing and introducing different errors.

## Features

- Import a local CSV by file picker or drag-and-drop, preview rows, map columns, and review validation errors.
- Evaluate one model with an adjustable threshold, accuracy, precision, recall, F1, a confusion matrix, and filtered prediction rows.
- Import Model A and Model B independently, name each run, and adjust their thresholds separately.
- Align examples by exact ID and compare metrics and confusion matrices over the same shared examples.
- Inspect four groups: fixed by B, new mistakes in B, wrong in both, and correct in both.
- Review IDs present in only one run. Conflicting ground-truth labels block paired results, and disjoint runs show an explanation.
- Download the selected comparison group as CSV, including both models' names, thresholds, scores, and predictions.

Processing and CSV export happen locally in browser memory. Imported records are not sent to a server or saved in browser storage. Replacing or resetting a dataset removes it from the current session.

The workbench uses a spare editorial light theme with an amber accent. Before a file is loaded, the import control is a horizontal source bar; once data is loaded, a slim source rail sits beside a split analysis canvas with the confusion matrix and row inspector side by side. The landing and onboarding screens share the block-print shader backdrop. Signed-in users enter their chosen workbench directly. For guests, choosing an entry action opens a prompt to continue as a guest or sign in/create an account through the existing auth dialog.

## Screenshots

The screenshots use the synthetic fixture CSVs included in this repository.

| Single-run dashboard | Comparison overview |
| --- | --- |
| ![Single-run dashboard](docs/screenshots/single-run.png) | ![Comparison overview](docs/screenshots/comparison-overview.png) |

![Comparison groups and export](docs/screenshots/comparison-groups.png)

## Landing and background

The landing hero and onboarding share a fixed WebGL background. The script in `public/block-print.js` renders the block-print glyphs over `public/sakura-source.mp4`. The color grade shifts from cool teal to warm dusk on scroll, and the renderer and video start after the landing content paints. Reduced motion uses a static background without loading either asset. The background can also be paused from the landing page. Entering the dashboard releases the renderer and video. A media failure offers a static landing page; an application failure offers a reload.

See the [asset provenance and licensing record](docs/asset-licensing.md) for the footage source, creator credit, and shader status.

Edit `to-be-integrated/src/main.js` to change the shader. Rebuild the browser bundle with Three.js and esbuild available locally:

```sh
npx esbuild to-be-integrated/src/main.js --bundle --minify --format=esm --target=es2020 --outfile=public/block-print.js
```

## Getting started

Install Node.js 24 LTS and npm, then run these commands from the project directory:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Select a CSV and confirm its column mappings, then choose **Validate and evaluate**. For a comparison, select **Compare two models**, import and validate each CSV, and choose a comparison group. Use **Export selected group as CSV** to download that group's complete set of rows.

Synthetic examples for trying the app are available at [run-a.csv](tests/fixtures/run-a.csv) and [run-b.csv](tests/fixtures/run-b.csv).

```sh
npm run test                 # Vitest unit and fixture tests
npm run typecheck            # TypeScript
npm run lint                 # ESLint
npm run build                # Typecheck and create dist/
npx playwright install chromium
npm run test:e2e             # Playwright browser tests
npm run preview              # Serve the production build locally
```

The Playwright-managed development server has previously hung during teardown in the Windows sandbox used for development. Individual test results and the runner exit status should be checked separately if that occurs.

## Public pages and search metadata

Vite renders the landing copy and guide links into the initial HTML. The guides at `model-comparison/`, `csv-format/`, and `privacy/` are plain HTML with no JavaScript. Their links stay within the deployment base path.

Set `SITE_ORIGIN` to the final public HTTPS origin, with no site path. Use `VITE_BASE_PATH` for a subdirectory, including its leading and trailing slash. For a root deployment with `SITE_ORIGIN`, the base defaults to `/`. Set the origin only in the canonical production environment. The Pages workflow reads the `SITE_ORIGIN` GitHub Actions repository variable and defaults its base to the repository path unless `VITE_BASE_PATH` is set as a repository variable. For Vercel, set `SITE_ORIGIN` in the Production environment. Until it is set, builds include titles, descriptions, text social metadata, and crawlable HTML. Absolute canonicals, social image URLs, and `sitemap.xml` are generated only when the origin is set.

After choosing a host, confirm the four public URLs and their canonical destinations, then submit the sitemap in Search Console. `robots.txt` is effective only at the host root. A GitHub Pages project build places the artifact under its repository path, so submit that sitemap URL directly and use the domain-root robots file only if you control it. Protect unpublished previews using the host’s deployment protection. The production origin and its auth callback allowlist must agree with the deployment base.

Account callbacks still return to the app root. The app adds `noindex` on callback visits. Vercel also sends a query-matched response header. GitHub Pages serves the same static HTML for any query, so its callback exclusion depends on JavaScript rendering. The sitemap includes clean public URLs only.

## CSV input

Use a UTF-8 CSV with a header and at least one data row. Column names can be mapped during import.

```csv
example_id,true_label,score
scene-03,1,0.46
scene-05,0,0.48
```

- IDs must be nonempty and unique within each file. They are exact strings, so leading zeros, case, and internal whitespace are significant. Leading or trailing whitespace is rejected.
- Labels must be the literal value `0` or `1`.
- Scores must be finite numbers in the inclusive range [0, 1]. Higher scores indicate stronger evidence for class 1.
- A score greater than or equal to the threshold predicts class 1. Each threshold starts at 0.50.
- When preparing or opening CSV files in spreadsheet software, import the ID column as text to preserve leading zeros. Import exported ID and model-name columns as text as well. Exports preserve field values, which spreadsheet software may interpret as formulas when it opens a CSV directly.

See the [data contract](docs/data-contract.md) for validation details and the comparison export columns.

## Interpreting results

The workbench evaluates saved predictions and supports binary classification. It does not train models or automatically diagnose why an error occurred. Paired comparisons use only shared IDs with consistent ground-truth labels. Unmatched examples remain visible and are excluded from paired metrics. Metric differences alone do not establish statistical significance.

Choose thresholds using validation data and reserve separate held-out data for final evaluation. Different thresholds can change predictions and group membership.

## Optional authentication

The Account entry point displays the current Supabase session when configured. Authentication controls are planned. Guest access remains available without configuration. See the [Phase 1A setup guide](docs/saas/phase1a_implementation.md) for environment variables and Vercel preparation.

## Static deployment

The production build writes a static site to `dist/`. Development runs at `/`. Builds use relative asset paths by default, and the Pages workflow sets `VITE_BASE_PATH` to the repository subdirectory. The workbench uses one client-side entry point. Refreshing returns it to the initial state. The model comparison, CSV format, and privacy guides are independent static HTML pages.

Before publishing, review the files Git will include. The [asset provenance and licensing record](docs/asset-licensing.md) documents the Pexels footage, the project-authored shader, and the separate Three.js notice. Create a new empty GitHub repository using the desired repository name. In PowerShell, from the project folder, review the files and then run:

```powershell
git status --short
git add -A
git diff --cached --stat
git diff --cached
git commit -m "Prepare initial release"
git branch -M main
git remote add origin https://github.com/<owner>/<repository>.git
git push -u origin main
```

Replace `<owner>` and `<repository>` with the actual GitHub account and repository name. Review the staged files before committing. The repository currently has no configured remote.

In the repository's **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. The [deployment workflow](.github/workflows/deploy.yml) builds on pushes to `main` and can also be run from **Actions → Deploy Pages → Run workflow**. The workflow requests read access to repository contents and the Pages and OIDC permissions required to deploy. Repository or organization Actions settings must allow the official actions, and any protection rules on the `github-pages` environment may require approval.

Find the published URL in the deployment job or under **Settings → Pages**. For a project site it is normally `https://<owner>.github.io/<repository>/`. Subsequent pushes to `main` trigger deployments. Confirm imports and exports on the deployed URL.

The MIT license permits use, modification, distribution, and commercial use subject to retaining the license and copyright notice.

## Technology

React and TypeScript provide the interface, Vite builds static assets, and Papa Parse handles CSV. Vitest covers deterministic logic and Playwright covers browser workflows. ESLint checks source quality.

See the [product specification](docs/specification.html), [evaluation methodology](docs/evaluation-methodology.md), [architecture](docs/architecture.md), [testing strategy](docs/testing-strategy.md), and [contributing guide](CONTRIBUTING.md). See the [MIT License](LICENSE).

