# SaaS architecture and implementation plan

Audit date: 26 November 2026. This report is the only deliverable. Recommendations are proposals and pricing can change.

## Executive summary

Keep the React/Vite workbench and its local analytical engines. Add optional Supabase Auth with email/password and Google OAuth, retaining full guest access and offline evaluation. Defer profile storage until needed. Add PostHog only after privacy review and consent decisions, with strictly allowlisted events. Use PostHog's dashboard first. Prerender public pages and retain a client-side workbench.

Recommend Vercel for an eligible personal non-commercial pilot, subject to Hobby terms. Reassess hosting for commercial operation. Keep the existing GitHub Pages workflow until alternatives and rollback are verified. Authentication transmits identity/session data to Supabase and Google, while datasets, example IDs, labels, scores, predictions and filenames stay on the device. Optional analytics sends only minimal approved events.

## Existing architecture findings

Verified: `src/app/main.tsx` mounts `App.tsx`. React state and refs hold single-run data. A mode switch displays the single-run or `Comparison.tsx` interface, both mounted, retaining state across mode changes. Comparison has independent imports and thresholds. No router, authentication, backend, analytics SDK or browser persistence exists in the inspected application.

`src/features/import/` handles Papa Parse mapping and validation. `src/features/evaluation/` computes predictions and metrics. `src/features/comparison/` aligns exact IDs, checks conflicts, creates groups and paired metrics. `src/features/export/csv.ts` serializes selected groups for a browser Blob download. Vitest and Playwright cover those paths. Vite uses root development paths and `VITE_BASE_PATH` or relative production paths. A Pages workflow exists. The license has an unresolved copyright-holder placeholder. Windows Playwright teardown previously hung after tests completed.

Add an auth provider adjacent to the UI, never inside analytical modules. Do not move dataset records into auth state, URLs, metadata, persistence or service requests. Auth transitions must not remount the workbench or lose its active state. Introduce route handling only with deep-link, refresh and callback tests. Replace current zero-network privacy assertions with endpoint and payload checks proving that dataset data remains local.

## Recommended architecture

```mermaid
flowchart LR
 U[Guest or account user] --> P[Prerendered public pages]
 U --> W[React workbench]
 W --> E[Local import evaluation comparison export]
 W --> A[Optional auth UI]
 A --> S[Supabase Auth]
 S --> G[Google OAuth]
 S --> M[SMTP provider]
 A --> R[Optional profile with RLS]
 W -. consented allowlisted events .-> H[PostHog]
```

## Authentication and Google OAuth

Use the Supabase JavaScript client with public project URL and publishable key. These are public identifiers. Keep Google client secret in Supabase provider settings. Never expose Supabase service-role/secret keys, database credentials or admin secrets in frontend code or build variables.

Use authorization-code flow with PKCE. Assign one owner to callback code exchange so SDK automatic handling and explicit handling do not race. Handle denial, missing or expired codes, verifier errors and failed refresh. Remove callback parameters with history replacement and validate internal return paths. Restore sessions with provider APIs and auth listeners. Auth expiry affects account actions, never local evaluation. Choose and disclose a deliberate session persistence strategy; protect against XSS.

Set up separate development and production Supabase projects and Google OAuth web clients where practical. Configure the Google Cloud consent screen, authorized domains and OAuth client. Google's authorized redirect URI is the Supabase provider callback. The app callback must be separately allowlisted in Supabase. Use exact local and production callbacks such as `http://localhost:5173/auth/callback` and `https://example.com/auth/callback`, plus a narrowly scoped project-owned preview pattern. Keep the PKCE verifier available in the same browser origin. Avoid broad production wildcards. Google and email users share account settings with provider-appropriate credential actions. [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

Google signup and returning login use the same provider action. Ordinary Google OAuth identity sign-in has no per-login charge, but Google verification, project restrictions, separate API usage and Supabase usage still apply. Check consent-screen publishing, test-user limits, domain verification and scopes. [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)

Supabase documents automatic identity linking for matching emails under its rules. Do not implement application-level email-only account merging. Test verified/unverified emails and Google-first/email-first flows. For explicit linking, use the documented authenticated `linkIdentity` flow after reauthentication and ownership verification. Manual linking is beta and must be enabled. Offer account collision recovery, and authorize by stable user ID. [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking)

### Email and interface states

Use hosted email confirmation, email/password signup and login, recovery email, password reset, logout and session restoration. Show generic errors to reduce account enumeration. Apply provider rate limits and resend cooldowns. Custom SMTP is required for public email delivery.

| State | Required behavior |
| --- | --- |
| Guest | Complete workbench and optional account entry |
| Signup/login | Continue with Google, email/password, create account, login, reset password and continue as guest |
| OAuth in progress | Progress, cancel/retry, safe callback |
| Verification pending | Email instructions and rate-limited resend |
| Password reset | Recovery request, validated callback and password form |
| Authenticated | Same workbench and common account settings |
| Session expired | Ask for sign-in for account actions while retaining local data |
| Failure | Accessible, recoverable message without sensitive details |

Account deletion requires a trusted server-side Edge Function or equivalent. Verify the bearer JWT and derive the deletion target from its subject. Require recent reauthentication or secure confirmation. Never trust a client-supplied target ID. Define retry and partial-failure handling, profile cascade, session revocation and analytics-provider deletion. Support Google reauthentication. Resetting local analytics identity does not delete provider records. [Supabase admin deletion](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser)

## Minimal PostgreSQL and RLS

Phase 1 needs managed `auth.users` only. If editing profiles becomes necessary, add `public.profiles` with `id uuid primary key references auth.users(id) on delete cascade`, bounded nullable `display_name text`, and server-managed `created_at` and `updated_at timestamptz`. The primary key supplies the lookup index.

Enable RLS and grant only required columns. SELECT and UPDATE policies use `(select auth.uid()) = id`; UPDATE requires USING and WITH CHECK. Deny client changes to IDs and timestamps. Create profiles with a secured trigger or idempotent server-side operation. Test signup rollback, retry, concurrency, deletion cascade and two-user/anonymous isolation. Service-role access bypasses RLS and stays server-side. Never trust client-editable administrator flags. Do not create dataset, score, prediction, history or report tables. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Costs and quotas

Published figures checked 26 November 2026. Recheck before committing funds.

| Service | Limits and implications |
| --- | --- |
| Google OAuth | Ordinary identity OAuth has no per-login fee. Consent-screen verification, other APIs and project limits may apply. |
| Supabase Free | $0, 50,000 monthly active users, 500 MB database per project, 1 GB storage, 5 GB egress plus 5 GB cached egress, two active projects. Inactive projects may pause after one week. |
| Supabase Pro | From $25/month; extra compute, projects and usage may cost more. |
| Auth email | Built-in SMTP sends only to organization team addresses, limited to two emails per hour per project. Custom SMTP is required for public users; its initial Supabase limit is 30/hour and configurable. Provider charges are separate. |
| PostHog | First one million product-analytics events/month free; anonymous rates afterward start at $0.00005/event. Identified person processing may cost extra. |
| Vercel Hobby | Free for personal non-commercial use, including a published 100 GB fast-data-transfer allowance. Commercial use needs an eligible plan. |
| GitHub Pages | Static hosting is subject to usage, bandwidth and acceptable-use restrictions, including commercial-use limits. |

A qualifying personal pilot could use free tiers plus domain and SMTP expenses. Production may start with Supabase Pro at $25/month plus hosting, email, domain, compute and usage charges. This is illustrative, not a quote. [Supabase pricing](https://supabase.com/pricing), [SMTP limits](https://supabase.com/docs/guides/auth/auth-smtp), [PostHog pricing](https://posthog.com/product-analytics/pricing), [PostHog event billing](https://posthog.com/docs/billing/what-you-pay-for-per-event), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## Analytics event specification

Analytics is optional and begins only after privacy review and any required consent. Disable PostHog autocapture, session replay, heatmaps, surveys, automatic exceptions and automatic pageview/pageleave on workbench routes. Sanitize or suppress URLs, referrers, query/hash, DOM text, inputs and titles. Verify actual SDK defaults, remote settings and network payloads. Allow only the enumerated properties below. Never send CSV data, IDs, labels, scores, predictions, filenames, model names or sensitive personal information.

| Event | Trigger and allowed properties | Identity and duplicate prevention | Initial |
| --- | --- | --- | --- |
| `user_signed_up` | Confirmed account creation, method google/email | Authenticated opaque ID, once per account. Prefer reliable server auth event/outbox; never count every callback. | Defer until reliable |
| `user_logged_in` | Interactive successful login, method | Identified, once per action, excluding restoration and refresh. | Yes |
| `evaluation_completed` | Successful single-run import/evaluation, mode=single | Guest/account, once per import, excluding rerenders and slider movement. | Yes |
| `comparison_completed` | Successful comparison first reached for imported pair, mode=paired | Guest/account, once per imported pair, excluding threshold updates. | Yes |
| `comparison_group_viewed` | Explicit group selection, group enum | Guest/account, once per selection change. | Yes |
| `csv_exported` | Download initiated, group enum | Guest/account, once per click; it does not prove file saved. | Yes |
| `user_logged_out` | User-initiated completed logout, no properties | Capture before identity reset, once per action. | Yes |

Never emit events from render or session initialization. Browser retries and outages can duplicate or lose events. Generate an action event ID when supported by provider deduplication and verify semantics. Analytics failures must not block evaluation.

After consent, use a random anonymous browser identifier with an explicit retention policy. On login identify with an opaque Supabase ID or server-issued pseudonym, never email. Associate anonymous and authenticated activity only when consent permits. Reset identity on logout and before account switching, preserving or reapplying consent correctly. Shared devices, private browsing, blocked storage, multiple devices and consent refusal fragment counts. [PostHog identity](https://posthog.com/learn/product-analytics/pocket-guide/identity-sessions)

Use Supabase Auth or a trusted aggregate for authoritative total and new registrations. Signup conversion is consenting unique guest browsers reaching confirmed signup divided by consenting unique guest visitors in a defined cohort/window. Report consent bias and identity fragmentation. Collect only coarse allowlisted traffic sources.

Define active users as distinct identities with an evaluation, comparison, group-view or export event during a UTC day/week/month. Separate total registered users, active registered users and active guests. Define engaged users as identities completing an evaluation or comparison. Returning users have activity in current and earlier windows. Day 1/7/30 retention is the percentage of a signup or first-engagement cohort with qualifying activity on exactly that UTC calendar day. Track evaluation, comparison and export initiations as event totals separately.

## Hosting comparison

| Concern | GitHub Pages | Vercel |
| --- | --- | --- |
| Current | Existing static workflow and project base path. | No project configured. |
| Routes | Deep-link refresh and auth callbacks need static paths or workaround. | Rewrites and previews available; static pages/assets must take precedence over SPA rewrites. |
| Preview | No per-PR preview in current workflow. | Preview deployments require staging auth and restricted callback patterns. |
| Configuration | Browser build values are public. | Environment-specific values available; browser values remain public. |
| Domain and cost | Custom domains and static content within policy and limits. | Custom domains and prerendering; Hobby is personal non-commercial only. |

Recommend Vercel for an eligible personal pilot. Retain Pages until callback, deep-link refresh, privacy, parity and rollback tests pass. Reevaluate before commercial operation. [Vercel Vite documentation](https://vercel.com/docs/frameworks/frontend/vite)

## SEO and AEO

Prerender public routes `/`, `/features`, `/docs`, `/docs/csv-format`, `/docs/model-comparison`, `/docs/thresholds`, `/about`, `/faq`, `/contact`, `/privacy` and `/terms`. Keep `/app` a client-side workbench with an accessible shell. Start with one deployable project and split only for a concrete maintenance need. Test routes, callbacks, assets and refresh.

Each public page needs a unique title, meta description, canonical URL, Open Graph metadata, accurate social image, semantic HTML, ordered headings and descriptive alt text. Generate sitemap.xml and robots.txt; keep callback/account states and previews out of indexing. Verify delivered HTML without JavaScript, mobile accessibility, Core Web Vitals, sitemap and Search Console after deployment.

Publish accurate maintained explanations of confusion matrices, binary comparison, equal accuracy with different errors, thresholds, precision/recall, false positives/negatives, CSV comparison and regressions. Use synthetic examples and authoritative sources. Use SoftwareApplication, Organization and WebSite structured data only when visible facts support it. FAQPage must reflect visible Q&A. Google limits FAQ rich results mainly to authoritative government and health sites. Structured data does not guarantee search features or AI answers. [Google SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [Google FAQ guidance](https://developers.google.com/search/blog/2023/08/howto-faq-changes)

## Security and privacy

Protect against XSS, malicious CSV rendering, token theft, unsafe redirects, incorrect RLS, accidental SDK capture and account deletion abuse. Preserve escaped React rendering. Use suitable CSP/security headers, sanitize errors and remove callback tokens from URLs. Server-side authorization protects privileged operations.

Inventory Supabase identity/profile data, SMTP logs, analytics events, hosting logs and support requests. Specify processor disclosures, data region, retention, contact, access/deletion process and provider-side deletion propagation. Obtain jurisdiction-specific advice on consent and cookies. Do not claim legal compliance. Test opt-out, blocked scripts, auth outage, expired sessions and cross-account isolation. Inspect network requests, logs and callback URLs for dataset leakage.

## Phased implementation roadmap

Estimates are rough student-developer time, excluding approvals.

| Phase | Expected files/dependencies and prerequisites | Tests and acceptance | Risk and complexity |
| --- | --- | --- | --- |
| 0 Audit | This report only; repository and official docs. | Owner reviews decisions and boundaries. | Pricing changes; small. |
| 1 Authentication | Proposed `src/features/auth/*`, app shell/callback/tests, Supabase JS. Requires approved domains, staging, Google, SMTP and minimal disclosure. | Google/email signup/login, verification, reset, logout, callback, expiry, guest/offline operation and no dataset transfer. | OAuth/XSS/email abuse; large, 2–4 weeks. |
| 2 Profiles/settings | Proposed `supabase/migrations/*`, deletion Edge Function and account UI. Requires Phase 1, profile need and deletion policy. | Two-user RLS denial, profile lifecycle, reauthentication and deletion retries. | RLS and irreversible deletion; large, 1–3 weeks. |
| 3 Analytics | Proposed `src/features/analytics/*`, consent and payload tests, PostHog SDK. Requires privacy review, consent, schema and retention. | Payload inspection, identity switching, deduplication, opt-out and no data leakage. | Privacy and biased metrics; large, 1–3 weeks. |
| 4 Dashboard | PostHog configuration and metric documentation. Requires verified Phase 3. | Cohorts and counts reconcile with definitions. | Consent/identity bias; small, 2–4 days. |
| 5 Public website | Public content, static generation, metadata, sitemap, rewrites/tests. Requires host/domain and content owners. | Crawlable HTML, accessibility, callback/deep-link refresh and workbench regression. | Routing/scope; large, 2–4 weeks. |
| 6 Privacy/trust | Privacy/terms, consent, deletion and support documentation. Requires legal review and processor inventory. | Test consent, retention, deletion and disclosures before collection. | Legal uncertainty; medium, 1–3 weeks plus review. Parts precede phases 1 and 3. |
| 7 Production deployment | Host, Supabase, Google, SMTP, PostHog, CI/runbooks. Requires budgets, domain, staging and owner approval. | Smoke tests, allowlists, secret separation, monitoring and rollback. | Outages and charges; medium, 1–2 weeks plus approvals. |
| 8 User validation | Onboarding feedback, support and product analysis. Requires released pilot and consent. | Observe completion and return use, then prioritize verified issues. | Small-sample and consent bias; ongoing. |

## Owner decisions

1. Jurisdictions, audience, commercial intent and privacy/consent approach.
2. Hosting eligibility, domain and production/staging/preview URL strategy.
3. Correct copyright holder for the MIT license placeholder.
4. User benefit of accounts and whether persistent profiles are necessary.
5. SMTP provider, sender domain, support contact, budget and monitoring.
6. Deletion verification and provider retention/deletion timelines.
7. Whether analytics is needed, approved events, region, retention and spending caps.
8. Content ownership, legal review, Google verification and production approval responsibility.

No application behavior, existing documentation, configuration, provider accounts or credentials were changed.
