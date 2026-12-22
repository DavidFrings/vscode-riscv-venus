# Task 1 report: ThrottledUpdate

Implemented src/throttledUpdate.ts (setTimeout based, default 16 ms) and src/test/suite/throttledUpdate.test.ts (5 tests from brief).
RED: with the module absent, `npx tsc --noEmit -p src` -> TS2307 Cannot find module '../../throttledUpdate' (compile error used as RED evidence).
GREEN: standard check: 10 passing (5 new + 5 baseline).
Standard check: eslint 0 errors / 212 warnings (= baseline), webpack "compiled with 2 warnings" (= baseline).
Self-review: minimal, no extras. Concern: timing tests use real timers (40 ms waits); one run showed 151 ms for a test, so heavy load could theoretically make them flaky only if a timer fires late in the coalescing test (not observed).
