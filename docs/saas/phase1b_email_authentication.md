# Phase 1B email/password authentication

The Account dialog supports email/password signup and sign-in, confirmation pending with resend cooldown, recovery email requests, password update after a Supabase PASSWORD_RECOVERY session, and sign-out. Forms validate email, an eight-character minimum password, and matching confirmation. API failures show a generic message, and in-flight submissions are disabled and guarded. Guest access and workbench state remain available.

The existing Supabase auth client handles session persistence and callback detection. Recovery UI requires the SDK's PASSWORD_RECOVERY event and a non-null session. Failed or expired callback error URLs show a generic message. Request a fresh recovery link if the session expires. Redirects are generated from the current origin and configured Vite base, never a user-supplied destination. The application does not implement account linking, Google OAuth, profile tables or dataset storage.

## Supabase setup

Use a controlled development project with the email provider enabled. Enable email confirmation for production-like testing. Set the Site URL and allowlist the exact application base URLs used for local development, previews and production. The app sends that base URL as the signup confirmation, resend and password-recovery redirect. For a Pages deployment include its repository subdirectory and trailing slash. Email templates must honor the supplied redirect. Restrict preview URL patterns to trusted project-owned origins.

Copy .env.example to .env.local and configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Both values are public in Vite bundles. Never put private keys, service-role keys or passwords in Vite variables. Start with npm ci and npm run dev. Without these values the workbench remains available in guest mode.

Supabase's default SMTP is restricted to organization team addresses and two messages per hour per project. It is not production email delivery. Configure an appropriate SMTP provider separately before public email signup. No SMTP provider or Supabase project was configured by this task.

## Manual verification with controlled accounts

1. With a configured staging project and authorized test email, sign up and confirm the generic pending screen. Follow the email and verify the resulting session.
2. Sign out, sign in with the confirmed address, then request password recovery. Follow the recovery link in the same browser and update the password.
3. Retry an expired or reused link and verify the recovery error. Test resend and rate-limit feedback.
4. Import synthetic CSV data before signing in and signing out. Verify thresholds, selected comparison group, names and pagination remain intact. Inspect auth requests in browser developer tools for dataset values.
5. Repeat guest workflows with missing configuration and simulated network failures.

Real email delivery, provider confirmation settings, callback behavior and production SMTP were not tested without credentials and controlled accounts. Authentication errors are deliberately generic. The same-origin redirect is determined from the current deployment's origin and base path; redirect allowlists remain a deployment responsibility. Session storage uses the Supabase SDK and never stores datasets.

## Verification

Typecheck, ESLint, production build and 122 Vitest tests passed. The final full browser run reported 21 individual passes, including six email-auth tests and all comparison and export tests. The existing keyboard file-picker test timed out waiting for a file chooser, including on an isolated retry. It had passed in the prior full run before the final dialog-close change. The email tests included a real SDK request intercepted at a synthetic origin and checked for imported-data markers. The Playwright process hung during the known Windows server teardown and was interrupted with exit code 1. Existing development dependency audit findings reported in Phase 1A remain open.

Next task: Phase 1C, Google OAuth, including its callback, provider configuration and identity-linking considerations.

