# Contributor workflows

This is a repository guide for humans and agents.

| Task | Work and verification |
|---|---|
| Orient | Read README, AGENTS and the specification. Inspect status, scripts and the fixture answer key. |
| Add a feature | Identify its approved scope and acceptance case. Make the smallest complete change, exercise its user entry point, and update docs. |
| Change evaluation | Write an expected result by hand. Test pure functions with boundary inputs, then compare both fixture runs. |
| Import CSV | Parse strings locally, map headers, validate fields, and test quoted records, leading zeros and invalid values. |
| Compare runs | Index by exact ID. Report both unmatched sets, block label conflicts, and test that shuffling rows preserves results. |
| Build UI | Derive counts and rows from one result. Verify keyboard access, focus, text labels and empty groups. |
| Debug | Minimize the issue to a synthetic example, determine which layer disagrees with the contract, then retain a regression check. |
| Run checks | Follow the README commands. Install Chromium before browser tests. Record failures and environment limits. |
| Review | Inspect the diff for scope, privacy and denominator changes. Run relevant checks and separate observed behavior from planned behavior. |
