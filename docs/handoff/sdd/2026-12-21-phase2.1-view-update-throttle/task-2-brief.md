### Task 2: LED matrix – packed colors, throttled send, diffing webview

**Files:**
- Modify: `src/ledmatrix/venusLedMatrixUI.ts` (class `VenusLedMatrixUI`, `LedMatrix`, remove `Color`)
- Modify: `src/ledmatrix/venusLedMatrixUI.js` (`drawFromState`, `setLed`, `setLed` message case)
- Modify: `src/venusDebug.ts:20` (drop `Color` import)
- Test: `src/test/suite/ledMatrix.test.ts`

**Interfaces:**
- Consumes: `ThrottledUpdate` (Task 1).
- Produces:
  - `LedMatrix.setLed(x: number, y: number, color: number): void`, `setAllLed(color: number): void`, `getLed(x: number, y: number): number`; internal `ledState: number[]` (`0xRRGGBB`); reset value `0`.
  - `VenusLedMatrixUI.flush(): void` (public) — sends pending state now.
  - Webview message unchanged in shape: `{command: "loadState", uiState}` where `uiState.ledMatrix = {xCount, yCount, ledState: number[]}`.
- ecall decoding: `0x100` → `x = (a1 >>> 16) & 0xFFFF`, `y = a1 & 0xFFFF`, color `a2 & 0xFFFFFF`; `0x101` → color `a1 & 0xFFFFFF`.

- [ ] **Step 1: Write failing tests** (`LedMatrix` and `VenusLedMatrixUI.createNewInstance(undefined, new UIState(new LedMatrix(10, 10)))` work without a panel):
  - `ecall 0x100 stores packed color at x,y`: `ecall(0x100, {a1: (2 << 16) | 3, a2: 0x12345678})` → `getLed(2, 3) === 0x345678`.
  - `ecall 0x101 fills all`: `ecall(0x101, {a1: 0xFF00FF})` → every `getLed` `=== 0xFF00FF`.
  - `reset sets all LEDs to 0`.
  - `out-of-range x,y is ignored` (no throw, state unchanged).
  - `flush after createNewInstance does not throw` (old instance disposed, its timer cancelled).
- [ ] **Step 2:** Standard check → new tests fail.
- [ ] **Step 3:** Implement: `Color` → numbers; `VenusLedMatrixUI` holds `private _throttle = new ThrottledUpdate(() => this._update())`; `ecall` and `resetLedMatrix` call `_throttle.schedule()` (reset may `flush()` directly); `dispose()` calls `_throttle.dispose()`; `_update()` unchanged (posts only if `_panel`).
- [ ] **Step 4:** Webview: keep `this.colors[x][y]` (last fill string); `setLed` skips `setAttribute` when equal; `drawFromState` converts `n` → `'#' + n.toString(16).padStart(6, '0')`; on matrix resize reset cache. Remove the unused `setLed` message case.
- [ ] **Step 5:** Standard check → pass. Manual: run `review/test-programs/all-views.s`, LED logo identical to `review/screenshots/phase0-before-ledmatrix-*.png`.
- [ ] **Step 6:** Commit `fix: throttle led matrix updates and send packed colors (#107)`.

