### Task 4: Flush on stop/end + measurement + CHANGELOG

**Files:**
- Modify: `src/venusDebug.ts` (event handlers ~L126-165, `resetViews` ~L688)
- Create (review only, not committed): `review/test-programs/led-stress.s`, `review/test-programs/.vscode/launch.json` entry "LED stress", `review/tools/measure.js`
- Modify: `CHANGELOG.md`

**Interfaces:** Consumes `flush()` of all three views.

- [ ] **Step 1:** Add `private flushViews(): void` calling `VenusLedMatrixUI.getInstance().flush()`, `VenusSevenSegBoardUI.getInstance().flush()`, `VenusRobotUI.getInstance().flush()`; call it first in the handlers for `stopOnEntry`, `stopOnStep`, `stopOnBreakpoint`, `stopOnDataBreakpoint`, `stopOnException`, `end`.
- [ ] **Step 2:** `led-stress.s`: 32×32 matrix, outer loop 100 passes writing every LED via `0x100` with a color depending on pass, then exit (`a0=10`). Launch config: `stopOnEntry: false`, `openViews: ["LED Matrix"]`, `ledMatrixSize: {x: 32, y: 32}`.
- [ ] **Step 3:** `review/tools/measure.js`: `@vscode/test-electron` `runTests` with an `extensionTestsPath` module in `review/tools/` that opens `review/test-programs`, calls `vscode.debug.startDebugging(folder, "LED stress")`, awaits `onDidTerminateDebugSession`, prints `elapsed_ms=<n>`. Run 3× on `main` worktree (baseline) and 3× on the branch; report median. Abort a run after 600 s and record "> 600 s".
- [ ] **Step 4:** Standard check → pass. Manual: step over a single LED `ecall` in `all-views.s` → LED changes immediately.
- [ ] **Step 5:** CHANGELOG line: `* Fix freeze when writing the LED matrix in a loop by throttling view updates (#107)`.
- [ ] **Step 6:** Commit `fix: flush view updates when execution stops`.
- [ ] **Step 7:** Screenshots `node review/tools/shoot.js {dark,light} phase2-throttle-after`; REVIEW-CHANGELOG entry with before/after numbers and how measured; PR title/text draft for David. Stop for David's acceptance.
