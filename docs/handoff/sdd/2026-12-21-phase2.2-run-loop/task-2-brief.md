### Task 2: Time-sliced run loop + setting

**Files:**
- Modify: `src/venusRuntime.ts` (`VenusSettings` + `maxInstructionsPerSecond: number | undefined`; `applySettings`; `initiateRun`/`runStart` ~L429-503)
- Modify: `src/venusDebug.ts` (~L866-870: read `maxInstructionsPerSecond` from config into `simSettings`)
- Modify: `package.json` (`contributes.configuration.properties`), `CHANGELOG.md`
- Test: `src/test/suite/runtime.test.ts`, `src/test/data/loop.s` (loop of 20 000 iterations `addi`/`bne`, then exit)

**Interfaces:**
- Consumes: `loadProgram`, `nextEvent` from Task 1.
- Produces: `export function instructionsPerSlice(limit: number): number` in `src/venusRuntime.ts` (`limit <= 0` → `Infinity`, else `Math.max(1, Math.round(limit / 100))`); constants `SLICE_BUDGET_MS = 8`, `LIMITED_PAUSE_MS = 10`.

- [ ] **Step 1: Write failing tests**
  - `instructionsPerSlice`: `(0) === Infinity`, `(10000) === 100`, `(50) === 1`, `(250000) === 2500`.
  - `unlimited run reaches end`: `loop.s` with `{maxInstructionsPerSecond: 0}`, `start(false)`, await `end`.
  - `limited run reaches end`: same with `10000`, await `end` (20 000 iterations ≈ 4 s; test timeout 20 s).
  - `pause stops an unlimited run`: endless loop program (`j` to itself), `start(false)`, after 200 ms call `rt.run()` (pause path), await `stopOnStep` within 1 s.
  - `breakpoint in loop stops at it`: set breakpoint on the `addi` line (use the runtime's existing breakpoint API), `start(false)`, await `stopOnBreakpoint`, assert current line is that line.
  - `maxSteps still ends an endless loop`: endless loop with `{maxSteps: 5000}` → await `end` (or the event the runtime emits today for maxSteps; check `handleNotExitOver` and assert the same event as on `main`).
- [ ] **Step 2: Standard check** → new tests fail (`instructionsPerSlice` missing).
- [ ] **Step 3: Implement**: store `maxInstructionsPerSecond` (default 0) in `applySettings`; `runStart` loops while `cycles < instructionsPerSlice(limit)` and, when unlimited, checks `performance.now() - sliceStart < SLICE_BUDGET_MS` every 64 instructions; the 8 ms budget also bounds limited mode. Reschedule with `setTimeout(…, limit > 0 ? LIMITED_PAUSE_MS : 0, …)` in `runStart` and in `initiateRun`. Escape-condition checks, `handleNotExitOver()`, error handling and `runEnd()` unchanged. Remove `_timeoutCycles`/`_timeoutTime` if unused.
- [ ] **Step 4: Setting**: `package.json` property `riscv-venus.maxInstructionsPerSecond` `{type: "number", default: 0, minimum: 0, description: "Maximum number of instructions executed per second while running. 0 = as fast as possible. 10000 matches the pacing of earlier versions."}`; `venusDebug.ts` reads it like `maxSteps`.
- [ ] **Step 5: Standard check** → all pass.
- [ ] **Step 6: CHANGELOG line** (Global Constraints). **Commit** `perf: run programs in time slices, add maxInstructionsPerSecond`.

