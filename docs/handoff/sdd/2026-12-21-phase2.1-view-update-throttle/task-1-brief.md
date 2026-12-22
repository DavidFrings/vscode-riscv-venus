### Task 1: `ThrottledUpdate` helper

**Files:**
- Create: `src/throttledUpdate.ts`
- Test: `src/test/suite/throttledUpdate.test.ts`

**Interfaces:**
- Produces: `export class ThrottledUpdate { constructor(send: () => void, intervalMs?: number /* default 16 */); schedule(): void; flush(): void; dispose(): void }`
  - `schedule()`: mark dirty; start a timer if none is running; when it fires, call `send()` once if still dirty.
  - `flush()`: clear timer; if dirty, call `send()` once now; clear dirty.
  - `dispose()`: clear timer and dirty; later `schedule()`/`flush()` calls are no-ops.

- [ ] **Step 1: Write failing tests** (real timers, short waits):
  - `coalesces many schedules into one send`: 1000× `schedule()`, wait 40 ms → `send` called 1×.
  - `flush sends immediately and only once`: `schedule(); flush()` → 1 call synchronously; wait 40 ms → still 1.
  - `flush without schedule sends nothing` → 0 calls.
  - `schedule after a send schedules again`: schedule, wait 40, schedule, wait 40 → 2 calls.
  - `dispose cancels pending send`: schedule, dispose, wait 40 → 0 calls; `flush()` after dispose → 0.
- [ ] **Step 2:** Standard check → these 5 fail (module not found).
- [ ] **Step 3:** Implement with `setTimeout`/`clearTimeout`.
- [ ] **Step 4:** Standard check → 5 pass.
- [ ] **Step 5:** Commit `fix: add throttled update helper for views`.

