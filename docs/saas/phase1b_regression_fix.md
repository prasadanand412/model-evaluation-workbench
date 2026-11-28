# Phase 1B keyboard file-picker regression

## Finding

The earlier isolated run and full run timed out at `page.waitForEvent('filechooser')`. Repeating the original test reproduced the intermittent failure: one of eight repetitions timed out, while another isolated run passed.

An instrumented Chromium run reproduced one failure in 60 fresh contexts. In that failure, focus remained on the visible file-picker button. Enter produced a trusted keydown and button click, and the app invoked the hidden file input's click. No file-chooser event reached the listener. The Account dialog was closed and its close handler was not invoked. This evidence does not support the earlier suspicion that the dialog-close change intercepted focus or keyboard events.

The installed Playwright client starts file-chooser interception asynchronously when the first event listener is registered. The original test registered its listener immediately before pressing Enter. A diagnostic that inserted a browser round trip between listener registration and Enter had zero failures in 60 attempts. The evidence points to a timing race between interception setup and file activation; the instrumentation does not expose the exact protocol ordering for every failed run.

## Targeted change

Register the same file-chooser listener before keyboard navigation begins in `tests/e2e/workbench.spec.ts`. Enter activation, the returned chooser, fixture import, focus, responsive and contrast assertions are unchanged. Application and authentication code were not modified.

## Verification

- Isolated keyboard test with `--repeat-each=15`: all 15 individual assertions passed.
- Full Playwright suite: all 22 individual tests passed, including guest, authentication, comparison and export checks.
- Both Playwright runners remained open at Windows web-server teardown and were interrupted, producing exit code 1. Assertions passed but runner shutdown did not.
- Typecheck, ESLint, production build and all 122 Vitest tests passed with exit code 0.

