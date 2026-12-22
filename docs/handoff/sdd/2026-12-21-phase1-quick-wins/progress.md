# SDD ledger — plan: review/plans/2026-12-21-phase1-quick-wins.md
Spec: review/specs/2026-12-21-phase1-quick-wins-design.md
Baseline main a5305db: eslint 0 errors / 212 warnings; webpack "compiled with 2 errors" (TS1487 fernetBrowser.js); tests 5 passing.
Helpers: review/tools/wt.sh <branch> (worktree, symlinks node_modules + .vscode-test, copies venus build); review/tools/check.sh (standard check); EXT_PATH=<wt> node review/tools/shoot.js <theme> <prefix>.
Push: remote `fork` only after review, no PRs (David 2026-12-21).

## Preflight
| Tasks | Shared | Finding |
|---|---|---|
| 1,2,3,4,6,7,8,9 | CHANGELOG.md `## Unreleased` | each branch adds own line at same spot → textual conflicts between PRs upstream. Ruling: accept — David mandated a CHANGELOG line per PR; conflicts trivial — cost: maintainer rebases |
| 5 vs others | CHANGELOG.md top | 1.9.3 section inserted below Unreleased; same conflict class, same ruling |
| 8,9 | package.json commands/menus | 8 edits command titles/category, 9 removes view/title menu → different JSON regions, no conflict |
| each task | self-consistency | 1,2,3,5,6: no tests (config) — verified by grep/vsce ls/yaml load; 7: manual check only (Ruling: no unit test — logic is 2 lines inside a command handler; cost if wrong: regression caught in David's checklist); 9: tests match code spec |
Ruling: Tasks 1,2,3,5,6 batched into ONE subagent (same-shape config edits), each still own branch+commit; reviewed as one unit.
Ruling: Task 10 (triage text) done by controller, no subagent.
Task 10: complete (controller, triage text in REVIEW-CHANGELOG)

## Pause 2026-12-21 (David shut down laptop)
- Batch agent (Tasks 1,2,3,5,6) STOPPED mid-work. Its edits are UNCOMMITTED and UNVERIFIED in worktrees:
  fix-activation-glob (package.json, CHANGELOG.md), chore-remove-appveyor (appveyor.yml deleted, CHANGELOG.md),
  chore-gitignore-package-lock (.gitignore, CHANGELOG.md), docs-changelog-1.9.3 (CHANGELOG.md), chore-vscodeignore (.vscodeignore, CHANGELOG.md).
  No report file written. Resume: inspect `git -C <wt> diff` against the briefs, finish/fix, run checks, commit — then task review as one unit.
- Worktrees + briefs ready for Tasks 4,7,8,9 (ci-lint-test-matrix, fix-set-variable-format, chore-command-category, feat-options-tree): untouched.
- Task 10: complete.
- Phase 2.1 plan: not started (ledger in ../2026-12-21-phase2.1-view-update-throttle/progress.md).
- Nothing pushed. Push target: remote `fork` only, no PRs.

## Resume 2026-12-21 (new session, Node 24, fresh node_modules)
Worktrees restored from ~/venus-handoff patches (all 9 present, uncommitted batch edits re-applied). BASE for all branches: d39b3c7 (main; plan said a5305db, main moved).
Ruling: commit trailer uses current session URL session_01TwiXJ6378AQm5QuPmVg3oJ instead of global.md's old one — harness attribution for this session — cost if wrong: trailer amend.
Ruling: worktree paths are /home/claude/workspace/hm-venus-wt/<branch-with-dashes>, global.md's ~/Projects/GitHub paths are stale — cost: none.
Batch 1,2,3,5,6: resume dispatched (finish+verify+commit uncommitted edits).
Batch 1,2,3,5,6 implementer: DONE_WITH_CONCERNS — commits a7c9dcb (fix/activation-glob), 6192c6e (chore/remove-appveyor), 6002c57 (chore/gitignore-package-lock), e85da13 (docs/changelog-1.9.3), 98d1759 (chore/vscodeignore). Prior edits matched briefs, committed unchanged.
Finding: webpack on main d39b3c7 now prints "compiled with 2 warnings" (fresh node_modules) — new baseline, same on branches.
Finding: VS Code test runner cannot run here — no xvfb/DISPLAY, and main repo has no .vscode-test (worktree symlinks dangle). Ruling: config-only batch verified without tests — cost: none for these. Tasks 7/9 need tests → environment blocker, ask David.
Batch review: spec ✅ all five, quality Approved, 0 Critical/Important. Minor: CHANGELOG top-section conflicts between branches (already ruled in Preflight); .gitignore no EOF newline (pre-existing, not touched).
⚠️ Task 1 uppercase-.S activation: manual Extension Development Host check → David's acceptance checklist (Review Focus already says manual). ⚠️ Task 6 vsce ls: implementer report holds before/after diff — accepted.
Task 1: complete (commits d39b3c7..a7c9dcb, review clean)
Task 2: complete (commits d39b3c7..6192c6e, review clean)
Task 3: complete (commits d39b3c7..6002c57, review clean)
Task 5: complete (commits d39b3c7..e85da13, review clean)
Task 6: complete (commits d39b3c7..98d1759, review clean)
Task 4: dispatched (BASE d39b3c7). Tasks 7,8,9 blocked on test runner: no xvfb (sudo needs password) and no .vscode-test in main repo.
Task 4 implementer: DONE_WITH_CONCERNS d30ba06 — YAML checked with js-yaml (no python yaml); release.yml npm install out of scope.
Task 4 review: spec ✅, Approved, 0 Critical/Important. Trailers verified by controller. Minor parked: unquoted eslint glob `./src/**/*.ts` (pre-existing, Linux sh no globstar → follow-up candidate); runner.os vs matrix.os mix; no .vscode-test cache. PR note: build stays red until TS1487 fixed.
Task 4: complete (commits d39b3c7..d30ba06, review clean)
Created empty /home/claude/workspace/hm-venus/.vscode-test so worktree symlinks resolve. Remaining blocker for 7,8,9: xvfb not installed (sudo needs password) — waiting on David.
Env fixed by David: xvfb + Electron libs installed. VS Code 1.151.1 linux-arm64 in main .vscode-test. Baseline main d39b3c7: `xvfb-run -a npm test` → 5 passing (VS Code host prints MCP/DEP0169 noise — environment, not ours). check.sh now uses xvfb-run.
Task 7: dispatched (BASE d39b3c7).
Task 7 implementer: DONE_WITH_CONCERNS d340900 — check: eslint 0 err/212 warn, webpack 2 warnings, 5 passing. Manual EDH check → David's checklist (in task-7-report.md).
Task 7 review: spec ✅, Approved, 0 Critical/Important. Minor parked: multi-root writes Workspace not WorkspaceFolder (as briefed). ⚠️ EDH manual check → David's checklist.
Task 7: complete (commits d39b3c7..d340900, review clean)
Tasks 8, 9 blocked on screenshots: review/tools/shoot.js hardcodes old-laptop paths (playwright-core under /home/david/..., vscode-linux-x64, old scratchpad); playwright-core not installed here. Asking David.
Env: playwright-core@1.66.1 installed (David approved) at ~/.local/lib/playwright (--ignore-scripts, no browser). shoot.js patched: playwright path, vscode-linux-arm64-1.151.1, os.tmpdir(). Run as `xvfb-run -a -s "-screen 0 1600x1000x24" node review/tools/shoot.js <theme> <prefix>` — smoke test OK (6 shots), smoke files deleted.
Task 8: dispatched (BASE d39b3c7).
Task 8 implementer: DONE d0d166b — check baseline-equal, 5 passing; palette screenshots dark+light in review/screenshots/phase1-command-category-after-*.png.
Task 8 review: spec ✅, Approved, 0 issues. Light screenshot not opened by reviewer (dark verified).
Task 8: complete (commits d39b3c7..d0d166b, review clean)
Task 9: dispatched (BASE d39b3c7).
Task 9 implementer: DONE_WITH_CONCERNS a9c3f00 — RED 5/2 failing, GREEN 7 passing; eslint 213 warnings (+1, missing semicolon in file style); hubot chosen (engine ^1.63.0, robot unconfirmed); Terminal below fold in layout screenshot (covered by test).
Ruling: Terminal not visible in screenshot accepted — test asserts it; David sees it in acceptance — cost: one extra screenshot later.
Task 9 review: spec ✅, Approved, 0 Critical/Important. Minor parked: Terminal row below fold in screenshot; hubot unverified-but-safe; magic 0/2 states pre-existing style.
Task 9: complete (commits d39b3c7..a9c3f00, review clean)
Final review (opus): With fixes. 0 Critical. Important 1: Task 5 changelog line "Take the release version from the git tag" wrong — 6ec2c20 not in v1.9.3 (controller verified; plan defect). Important 2: TS1487 no longer reproduces locally → "CI stays red" PR note unverified → push ci/lint-test-matrix to fork and read real Actions result. Minor 3: lint after builds. Minor 4: unquoted eslint glob (follow-up). Minor 5: missing semicolon in feat/options-tree. Minor 6: command-category removes only manual activation (pre-existing, engine ^1.63; follow-up engine ≥1.74).
Ruling: fix wave = Important 1 + Minor 3 + Minor 5, amending each branch's single commit (nothing pushed yet, one commit per PR) — cost if wrong: none, history local.
Ruling: Minor 4 and 6 parked as follow-up PR candidates — out of Phase 1 scope (package.json script / engine change banned by spec) — cost: Linux lints fewer files until fixed.
Fix wave: dispatched (pre-fix heads: docs/changelog-1.9.3 e85da13, ci/lint-test-matrix d30ba06, feat/options-tree a9c3f00).
## Resume after crash (new session)
Fix wave found uncommitted in worktrees, verified by controller: 1.9.3 line removed (6ec2c20 only in v1.10.0-rc*), lint moved after npm ci (js-yaml order ok), semicolon on Terminal line (eslint venusMenu.ts 11→10 warnings = main level). Amended: docs/changelog-1.9.3 68ec7b6, ci/lint-test-matrix 3a862b7, feat/options-tree dcadc4e.
Pushed all 9 branches to fork (heads match). David: PRs only at the very end of the whole project.
Important 2 resolved: fork Actions run 50882290973 on ci/lint-test-matrix 3a862b7 → success on ubuntu+windows (lint, build, test, package). TS1487 does not break CI anymore → drop 'build stays red' PR note.
Trailer rewrite (David): Claude-Session line removed from all commits via filter-branch, trees identical, force-pushed to fork. New heads: see git log.
