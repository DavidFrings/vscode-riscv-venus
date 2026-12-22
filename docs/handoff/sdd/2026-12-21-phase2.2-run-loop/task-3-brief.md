### Task 3: Measurement (no commit)

**Files:** uses `review/test-programs/loop-stress.s`, `led-stress.s`, `review/tools/measure.js` (main checkout; `MEASURE_CONFIG` env selects the launch config).

- [ ] **Step 1:** `npm run webpack` in the worktree, then 3× `EXT_PATH=<worktree> MEASURE_CONFIG='Loop stress' xvfb-run -a -s "-screen 0 1600x1000x24" node review/tools/measure.js` from the main checkout. Baseline on `main`: 88.8 / 87.2 / 87.2 s, median 87.2 s.
- [ ] **Step 2:** 3× `LED stress` on the branch (baseline `main` 405.0 s; Phase 2.1 branch 286.6 s).
- [ ] **Step 3:** 1× `Loop stress` with user setting `maxInstructionsPerSecond: 10000` (via `review/test-programs/.vscode/settings.json`, remove afterwards) → must take ≥ 20 s (≈ 200 000 instructions at ≤ 10 000/s, cap respected; it may be faster than `main` on the Pi because per-step work shrank).
- [ ] **Step 4:** Report all runs and medians to the controller (REVIEW-CHANGELOG entry is written by the controller).
