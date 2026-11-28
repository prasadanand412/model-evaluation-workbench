# Phase 1C Google OAuth

## Architecture

The existing Account dialog starts Google OAuth using the existing Supabase client and `signInWithOAuth({ provider: 'google', options: { redirectTo } })`. The destination is the current origin plus the Vite base path, with no user-controlled return URL or dataset metadata. No extra scopes are requested. The button is disabled while initiation is in progress and failures show a generic recoverable message.

The client uses `flowType: 'pkce'` and `detectSessionInUrl: true`. Supabase owns callback detection, the single code exchange, session persistence and successful code removal. The existing auth-state subscription updates the UI without remounting the workbench. Error/cancellation and unhandled-code parameters are removed after the SDK's initial session restoration, and a generic message is shown. The delay matters because the SDK can emit SIGNED_IN before it removes the callback code.

Google sign-in normally navigates away from the app. That full-page redirect destroys in-memory CSVs, thresholds, names, filters and comparison state. The dialog warns users before initiating the redirect. Ordinary in-page auth state changes do not remount the workbench. No dataset persistence or server upload was added.

PKCE also changes email signup and recovery links: open them in the same browser/device where the request was made, with the verifier still available. A later pending PKCE operation can replace the earlier verifier. Links issued under the former implicit flow need to be requested again after this change. The SDK's PKCE flow is incompatible with email autoconfirm for PKCE signup. Keep email confirmations enabled for the intended flow. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [Supabase signup](https://supabase.com/docs/reference/javascript/auth-signup)

## Google Cloud setup

1. Create or select a Google Cloud project owned by the project maintainer. Configure the Google Auth Platform consent screen, application name, support and developer contact, audience and publishing status. Add authorized domains as required.
2. For an external app in testing mode, add controlled Google test accounts. Review current Google verification and scope requirements before wider publication. Request only standard identity sign-in.
3. Create an OAuth client of type Web application. Obtain its client ID and client secret.
4. In Supabase, open the Google provider settings and copy the exact Supabase callback URL shown there, typically `https://<supabase-project-ref>.supabase.co/auth/v1/callback`. Add that exact value to the Google Cloud OAuth client's **authorized redirect URIs**. Do not substitute the frontend URL. Obtain the project reference and callback from the actual Supabase project.
5. Enable Google in that Supabase project and enter the Google client ID and client secret. The secret belongs in Supabase provider configuration, not Vite variables or the repository.

## Supabase and application URLs

Set Supabase Site URL to the actual production app URL. Add exact application redirect destinations for local and production, such as `http://localhost:5173/` and `https://<your-domain>/`. For a Pages project include its repository path and trailing slash. For Vercel preview, use staging Supabase/Google credentials and a narrowly scoped project-owned preview pattern or exact preview URLs. The app sends its current origin and Vite base as `redirectTo`. Keep only trusted destinations in the allowlist. [Supabase redirects](https://supabase.com/docs/guides/auth/redirect-urls)

Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in frontend development, preview and production settings. Vite exposes these values to the browser. Never place the Google secret, Supabase secret/service-role key, database credentials or access tokens in frontend variables. Supabase may automatically link identities according to its documented provider rules; this application adds no linking or email-based account merging.

## Troubleshooting

- Redirect URI mismatch: compare the exact Supabase provider callback registered in Google, including scheme, path and slash.
- Unauthorized domain or blocked application: check Google consent screen authorized domains, publishing status and test-user list.
- Return to the wrong frontend: check Supabase Site URL, redirect allowlist, deployment origin and Vite base path.
- Callback error or expired verifier: retry sign-in in the same browser, verify allowed URLs and device, and avoid starting another auth flow before finishing the first. Check provider configuration without logging codes or tokens.
- Email confirmation/recovery link fails after upgrade: request a fresh link and open it in the browser that initiated the request.

Google OAuth sign-in itself has no ordinary per-login fee, but hosting, Supabase usage, email delivery and other Google services can have limits or costs. No production provider or SMTP configuration was performed.

## Verification

Automated tests use synthetic identities and intercepted endpoints. They cover Google initiation, redirect target, loading/duplicate guard, generic errors, cancellation, URL cleanup, PKCE authorization challenge, single callback exchange, old implicit links, unhandled codes and email PKCE signup/recovery challenge and recovery event. Existing guest, email, single-run, comparison and export checks were run. An additional local real-SDK callback simulation confirmed one exchange and URL cleanup. No real Google or Supabase project was used.

Typecheck, lint, 122 Vitest tests and the production build passed. The final full Playwright run reported 29 individual passes, including seven focused Google and PKCE tests and the existing email and workbench regressions. Windows Playwright web-server teardown remained open and the runners were interrupted with exit code 1. Live provider login and Vercel deployment remain unverified.

## Manual checklist

1. Complete the Google and Supabase setup above using staging credentials and authorized test accounts.
2. Import synthetic CSVs, note the redirect warning, and confirm Google login and returning login. Expect current in-memory data to be cleared by navigation.
3. Cancel consent or deny access, test an invalid/reused callback, and confirm the app remains guest-accessible without codes or error details in the URL.
4. Verify existing sessions restore on reload and email signup, confirmation, login and recovery still work using fresh links on the initiating browser.
5. Inspect provider-bound requests for dataset content, test local and preview redirect URLs, then verify production only after explicit deployment approval.

Changed files: `src/features/auth/client.ts`, `src/features/auth/Account.tsx`, `src/features/auth/AuthProvider.tsx`, `src/features/auth/context.ts`, `tests/e2e/google-oauth.spec.ts`, and this guide.

