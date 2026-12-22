### Task 5: limited-mode pacing fix

**Files:** `src/venusRuntime.ts` (`runStart`), `src/test/suite/runtime.test.ts`

- [ ] Step 1: Failing test: `limited mode is not cut by the time budget` – export a pure helper `sliceShouldStop(executed: number, elapsedMs: number, limit: number): boolean` and assert `sliceShouldStop(50, 30, 10000) === false`, `sliceShouldStop(100, 1, 10000) === true`, `sliceShouldStop(64, 9, 0) === true`, `sliceShouldStop(64, 2, 0) === false`.
- [ ] Step 2: Implement; `runStart` uses it. Standard check → pass. Commit `fix: keep old pacing exactly when a limit is set`.

