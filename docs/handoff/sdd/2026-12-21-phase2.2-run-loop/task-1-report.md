# Task 1 report: call stack from the instruction table

Commits (branch perf/run-loop): 084c0f3 perf: build call stack from the instruction table; then "test: clean up runtime test teardown".

## Implementation
updateStack(): PC via sim.getPC(); if pcToAssemblyLine has it and simSettings.mutableText is falsy, mCode/basicCode/lines come from the table (no getCurrentInstruction call); else old path. Regex is a `private static readonly callRegex`.
Tests inlined (CALLS string in src/test/suite/runtime.test.ts, no calls.s; .vscodeignore is whitelist-only so src/test is not packaged). Helpers loadProgram(source, settings?) and nextEvent(rt, ...names) as specified.

## RED/GREEN
- Unchanged code: frames sequence recorded (14 steps, final frame ["error",0], existing behaviour) and pasted as EXPECTED; 4 guard tests passed; fallback test failed (count(false) > 0).
- After change: all 5 new tests pass, frame sequence identical.

## Follow-up 1: "Uncaught error outside test suite"
Root cause (not environment noise): Kotlin driver (venus.js:669) does setTimeout(initTimeout, 5) when first loaded; initTimeout -> loadAll throws ClassCastException (no real DOM). Extension is not activated in tests, so my top-level import of VenusRuntime loaded the driver at mocha file-load time and the timer fired during the run. Trace: `Driver.loadAll_6taknv$ <- Driver.initTimeout <- venus.js:670`. (Not run with .skip: the stack trace identifies the cause directly; the fix result confirms it.)
Fix: type-only imports at top; driver required inside suiteSetup (timeout 30 s) with uncaughtException listeners swapped out for 100 ms, only ClassCastException tolerated. Product code untouched by this.
Result of full check.sh: eslint 0 errors / 212 warnings (= baseline), webpack compiled with 2 warnings, 10 passing, no failing line.

## Follow-up 2: naming-convention
CALL_REGEX was a new warning (main has none for venusRuntime.ts). Renamed to callRegex. Test file has no warnings either.

## Concerns
The init-timer ClassCastException also happens in production activation (latent, pre-existing, swallowed there); untouched.
