# Claw Code Upgrade Plan

## Baseline
- Branch: `main`
- Commit: `a8ec31858aafc83350ac1be06009f5bdcf08b815`
- Initial tree: one generated `test/fixtures/compatible_claw_code/src/__pycache__/`; no tracked modifications.
- Scripts: `build`, `dev`, `test`; no dedicated lint script.
- Baseline test (2026-12-10T07:08Z): 11/18 pass, 7 fail because fixture uses Python 3.9 `tuple[...]` under Python 3.8.

## Goal
Make the TypeScript/OpenClaw ↔ Python bridge safe, diagnosable, versioned, resumable, and regression-tested while preserving the current daily and compatibility surfaces.

## Priorities and status
### P0 — correctness and safety
- [x] Python 3.8-compatible fixture; doctor enforces/reports bridge protocol; generated Python cache ignored/clean.
- [x] Validate session IDs and prove `.port_sessions` boundary behavior.
- [x] Structured, redacted, bounded subprocess failures with tests.
- [x] Versioned JSON bridge envelope where scope remains small.

### P1 — maintainability
- [ ] Split broad integration test into focused suites and add malformed bridge/session fixtures.
- [ ] Add explicit `lint`/static-check script and CI matrix (Node/Python supported versions).
- [ ] Document protocol compatibility and upgrade/deprecation policy.

### P2 — resilience and UX
- [ ] Cancellation/timeouts and concurrency/load tests.
- [ ] Machine-readable output for more daily actions and richer telemetry.
- [ ] Session retention/size policy and migration tooling.

## Technical decisions
- Protocol version starts at integer `1`; doctor must distinguish compatible, missing, malformed, and unsupported versions.
- Session IDs are opaque safe filename stems only: ASCII alphanumeric plus `._-`, bounded length; path separators and traversal are rejected before filesystem access or bridge invocation.
- Subprocess errors expose structured metadata but never raw unbounded output; common secret assignments/tokens are redacted.
- Keep local milestone commits small. Do not push in this task.

## Step log
| UTC timestamp | Milestone / commit | Tests | Files |
|---|---|---|---|
| 2026-12-10T07:08Z | Baseline inspected | `npm test`: 11 pass / 7 fail | README.md, package.json, src/, test/ |
| 2026-12-10T07:14Z | P0.1 implemented; commit unavailable (git identity missing) | `npm test`: 18/18 pass | .gitignore, src/bridge-contract.ts, src/daily-surface.ts, fixture main.py |
| 2026-12-10T07:18Z | P0.2 implemented; commit unavailable (git identity missing) | `npm test`: 20/20 pass | src/session-store.ts, src/action-registry.ts, test/claw-code.test.mjs |
| 2026-12-10T07:22Z | P0.3 implemented; commit unavailable (git identity missing) | `npm test`: 21/21 pass | src/process-utils.ts, test/claw-code.test.mjs |
| 2026-12-10T07:25Z | P0.4 implemented; commit unavailable (git identity missing) | `npm test`: 22/22 pass | src/bridge-cli.ts, fixture main.py, test/claw-code.test.mjs |

## Resume instructions
1. `cd /home/ubuntu/project/claw_code`
2. Read this file, then run `git status --short --branch` and `git log --oneline -8`.
3. Start at the first unchecked P0 item / **Next action**; inspect the latest step-log row for test evidence.
4. After every step: run `npm test` (plus `npm run build`; no lint script currently), update checklist/log/next action, and make a small local commit if identity is available.
5. Never push unless separately authorized. Never edit outside this repository.

## Next action
P0 complete. Next: begin P1 by splitting integration tests and adding malformed protocol/session fixtures; first configure git identity if local commits are desired.
