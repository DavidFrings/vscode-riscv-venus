# Task 2 report
Status: DONE_WITH_CONCERNS. Commit: see `git log -1` on perf/run-loop ("perf: run programs in time slices, add maxInstructionsPerSecond").
- RED: first check run: webpack "1 error" (instructionsPerSlice missing), 5 failing. GREEN: 16 passing, eslint 0 errors/212 warnings, webpack 2 warnings.
- Implemented per brief: instructionsPerSlice, SLICE_BUDGET_MS=8, LIMITED_PAUSE_MS=10, clock check every 64 instr, setTimeout(0|10), setting in package.json/venusDebug/applySettings, CHANGELOG. _timeoutCycles/_timeoutTime removed.
- Tests: no src/test/data/loop.s (inline programs, as instructed). maxSteps emits `stopOnStep` (handleError -> runEnd), same path as main; test asserts that.
- CCE tolerance now polls up to ~1 s. instructionsPerSlice is taken from the lazily loaded module (a static import loads Kotlin before the CCE handler is installed -> "Uncaught error outside test suite").
- Test timeouts raised (mocha 30 s, nextEvent 25 s).
- Concern: on the Pi, 40k-instruction loop takes ~9 s unlimited vs ~13 s limited(10k/s): per-step cost (~4k instr/s) dominates, so the time slicing alone gives little here; the gain depends on Task 1 and on the Kotlin step cost. Needs measure.js before/after.
