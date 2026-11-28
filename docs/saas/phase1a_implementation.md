# Phase 1A authentication foundation

The app wraps the existing workbench in an optional Supabase authentication provider. The central context exposes user, session, loading, isAuthenticated and isConfigured. A single auth-state subscription receives the SDK's initial restored session and later refresh/sign-in/sign-out events, and is unsubscribed when the provider unmounts. No analytical data is sent to Supabase. The SDK manages its normal browser session persistence.

The Account dialog reports guest, loading, configured and signed-in states. It does not implement login or signup. Missing or invalid configuration leaves the workbench usable as a guest. Authentication transitions do not conditionally mount the workbench.

## Local configuration

Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to a Supabase project URL and its `sb_publishable_...` key. Run `npm ci` and `npm run dev`. To use guest mode without Supabase, omit both values. Local environment files are ignored; the example contains no credentials.

Vite includes `VITE_` values in the browser bundle. The project URL and publishable key identify a public client and are not a substitute for RLS. Never put service-role or secret keys, database passwords or Google client secrets in Vite variables. The SDK may store auth sessions in its normal browser storage. Imported records remain in memory only.

## Vercel and redirects

Vercel builds use root asset paths; the Vercel rewrite serves the SPA for routes after real files are checked. Existing GitHub Pages builds continue to use their configured repository base. No Vercel project has been connected. Set the two public variables separately for development, preview and production, using a separate test Supabase project for development/preview where feasible. Do not set `VITE_BASE_PATH` for root-hosted Vercel deployments.

In Supabase Auth URL settings, configure the production Site URL and explicit allowed callback URLs for local development and production. For previews use a tightly scoped project-owned preview URL pattern with staging credentials. Google provider settings and callback exchange are future work; no Google OAuth flow is enabled in this phase.

## Verification and limitations

The automated tests use a mocked session source and do not need credentials. Verify a real hosted session with a configured project once a legitimate test session is available. The Vercel rewrite has not been deployed or verified on Vercel. Existing Windows Playwright web-server teardown can hang after individual assertions.

Phase 1B should implement email/password signup, sign-in, verification, reset and logout using the existing context, with callback handling, error states and privacy tests. Google OAuth follows its explicitly scoped task. No profiles, analytics or server-side data storage were added.


## Verification results

Typecheck, ESLint, production build and 122 Vitest tests passed. All 16 Playwright tests reported individual passes, including mocked session changes with single-run and comparison state retained. The Windows Playwright runner remained open at web-server teardown and was interrupted with exit code 1. The real Supabase service and Vercel deployment were not tested. A Vercel-mode build emitted root asset paths and a Pages-style build emitted the configured repository prefix.

The npm install audit reported three development dependency vulnerabilities, including two critical findings through the existing Vitest/tinypool dependency chain and one moderate finding. A major Vitest upgrade was not included in this phase.
