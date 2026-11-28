# Phase 1D authentication security and integration audit

Audit date: 26 November 2026

## Executive verdict

**Ready for controlled staging verification.** The two narrowly scoped findings below were corrected and tested. Real Google login, Supabase configuration, email delivery, provider-side identity rules and deployed Vercel behavior remain unverified. This is not a production-readiness assessment.

## Findings

| Severity | Finding and evidence | Status |
| --- | --- | --- |
| High | `src/features/auth/client.ts` accepted an arbitrary HTTP Supabase URL. A mistaken remote HTTP configuration could send credentials and session data without TLS. | Fixed: HTTPS is required except HTTP loopback development URLs. URLs containing userinfo are rejected. Unit tests cover remote HTTP, embedded credentials, localhost and 127.0.0.1. |
| Medium | Callback detection only recognized `error`, while `error_code` or `error_description` could appear alone and remain in the URL. Query-string tokens were not removed by error cleanup. | Fixed: partial error fields and access-token callbacks trigger the existing generic error/cleanup path. Query-string token fields are removed. Browser regressions cover both query and fragment variants. |
| Medium | `isRecovery` is in-memory provider state. Refresh after a recovery callback can restore an ordinary session without replaying PASSWORD_RECOVERY, so the reset form may not reopen. | Open reliability limitation. Request a new recovery link. Verify real provider behavior in staging; do not infer recovery authorization from a URL flag or ordinary restored session. |
| Medium | `npm audit` reports critical development dependency findings through Vitest and tinypool. | Open. No production dependencies reported vulnerable by `npm audit --omit=dev`. See dependency assessment. |
| Low | PKCE verifier storage ties confirmation and recovery links to the browser/device that initiated the flow. Overlapping pending flows may replace verifier state. Legacy implicit links are rejected and cleaned. | Documented. Test user messaging, resend and cross-device behavior with staging. |
| Informational | Google OAuth uses a full-page redirect and clears in-memory workbench state. The UI warns users. | Expected limitation. Ordinary non-redirecting auth-state transitions retain the mounted workbench. |
| Informational | SDK browser sessions use browser storage and are exposed to same-origin script execution. | Standard SDK behavior, not dataset persistence. Protect against XSS and review CSP and hosting headers before production. |

Severity reflects this project's exposure and is an assessment, not a claim that a particular attack was demonstrated. The HTTPS issue required a misconfigured endpoint. Test dependency findings require the conditions in their advisories.

## Authentication and callback assessment

One production Supabase client is created in `src/features/auth/client.ts`, configured for PKCE with SDK callback detection. The provider subscribes once per mounted client through `subscribe.ts` and unsubscribes on cleanup. Test-only injected clients are intentional. SDK initialization restores the session and handles the code exchange. The account callback cleanup waits for INITIAL_SESSION before checking for an unhandled code, avoiding a race with SDK URL cleanup. A ref prevents repeating the UI cleanup within a mount.

Email signup, password login, resend, recovery request, recovery update and sign-out call the existing SDK. Password reset UI requires both a PASSWORD_RECOVERY event and a non-null session. Errors are generic, forms are reset on dialog close, and a ref prevents duplicate in-flight operations. Google starts through `signInWithOAuth` with provider google and no extra scopes. Cancellation does not create a session. SDK-managed browser session persistence continues. Auth UI renders values as React text; no token, password or auth error logging was found.

Redirect destinations are constructed from current origin and build base. No user-supplied return URL is accepted. The trusted build configuration and Supabase redirect allowlist still need review in each environment. PKCE links are short-lived and single-use, and require the verifier on the initiating browser/device. Missing verifier, expired or reused code reaches a generic error; callback values are removed after SDK initialization. Repeated visits after cleanup do not re-exchange the code. A browser refresh during the recovery form has the limitation above. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [Supabase auth initialization](https://supabase.com/docs/reference/javascript/auth-initialize)

The application does not implement account merging or linking. Supabase may apply its own documented identity-linking behavior; test verified/unverified email and Google/email account combinations with controlled accounts rather than assuming email equality establishes ownership. [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking)

## Privacy and guest boundary

Import records remain in React state and existing pure local feature modules. Auth handlers send email/password or SDK-generated OAuth parameters, never values from import, evaluation or comparison state. No app analytics, backend, fetch, beacon or dataset persistence was found. Tests intercept a synthetic Supabase SDK signup request and check dataset markers, filename and score absence; the OAuth initiation test checks arguments for dataset markers. This is targeted evidence, not exhaustive proof about every provider or browser network path. Inspect actual staging traffic before release.

Guest-mode and existing browser checks exercise import, mapping, single-run metrics, thresholds, comparison groups, pagination and export. Mocked session transition tests retain single-run threshold, comparison name, threshold, selected group and page. The full-page OAuth redirect necessarily loses in-memory data.

## Dependency assessment

Lockfile versions are direct `vitest@3.2.7`, transitive `@vitest/mocker@3.2.7` and transitive `tinypool@1.1.1`. On this audit date, npm reported 3 development-chain findings: one moderate and two critical aggregate package findings. `npm audit --omit=dev` reported zero findings. This does not establish that production or the build is free from all vulnerabilities.

Tinypool advisories describe prototype-pollution gadgets that can lead to code execution when their specific preconditions are met. The project's standard unit command is `vitest run`; this audit did not demonstrate exploitability in the project's configuration. Avoid exposing development or test servers to untrusted networks while these findings remain.

Proposed separately: assess a major Vitest upgrade in an isolated change, run npm audit and the entire suite, and review migration behavior. npm suggests Vitest 5.1.2 as its fix. Vitest 5 requires Node >=22.12 and Vite >=6.4, consistent with this project's declared Node range and Vite 7, but compatibility of this repository's mocks, configs and lockfile has not been demonstrated. Do not force an upgrade without that assessment. [Tinypool advisory](https://github.com/advisories/GHSA-85c8-ppgw-ccpr), [Vitest advisory](https://github.com/vitest-dev/vitest/security/advisories/GHSA-qxg6-89mg-rqv8), [Vitest migration guide](https://vitest.dev/guide/migration/)

## Deployment readiness checklist

- Configure a staging Supabase project with the email provider and intended confirmation behavior. Configure custom SMTP for delivery to controlled non-team addresses. Default Supabase SMTP has strict team-address and hourly limits. [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- Set the Supabase Site URL to the actual staging/production app origin and base path. Allow exact local and production application redirect URLs, plus only tightly scoped trusted preview patterns. The app uses the current origin and Vite base. No real URL was invented or configured.
- In Google Cloud configure the OAuth consent screen, authorized domains and controlled test users. Register the exact Supabase Google provider callback as the Google OAuth authorized redirect URI. Enter the Google client ID and secret in Supabase, never in client variables.
- In Vercel configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` separately for development, preview and production. Use staging values for preview. The rewrite is configured but has not been verified on hosted Vercel. Confirm real assets and deep-link refresh, exact callback allowlists and suitable security headers.
- Establish a staging privacy notice, synthetic datasets, controlled accounts, safe log handling, provider costs and deletion/recovery processes. Confirm actual request payloads contain no analytical data.

## Verification

- `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` passed with exit code 0. All 122 Vitest tests passed.
- Full Playwright suite: all 32 tests reported individual passes after the fixes. The Windows web-server teardown remained open. The process was interrupted and exited 1, so this was not a clean runner exit.
- Tests use mocks and intercepted synthetic endpoints. No live Supabase, Google, email delivery, OAuth consent or Vercel deployment was tested.

## Manual staging verification and next steps

With owner authorization and controlled accounts, configure the checklist above. Exercise signup, confirmation, resend, password login, reset, refresh during recovery, logout, Google signup/return/cancellation, expired and reused links, missing verifier, existing session restoration, and Google/email identity collisions. Inspect network payloads, browser history and logs for secrets and dataset markers. Confirm guest and comparison/export workflows throughout. Assess the separate Vitest major upgrade and resolve the recovery-refresh experience before a broader release.

Final verdict: **Ready for controlled staging verification.**

