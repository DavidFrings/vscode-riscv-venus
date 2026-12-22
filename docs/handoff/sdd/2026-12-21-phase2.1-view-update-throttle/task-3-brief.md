### Task 3: 7-segment and robot use the throttle

**Files:**
- Modify: `src/sevensegboard/venusSevenSegBoardUI.ts` (`ecall`, `_update`, `dispose`)
- Modify: `src/robot/venusRobotUI.ts` (`ecall`, `resetLedMatrix`, `dispose`)
- Test: `src/test/suite/sevenSegBoard.test.ts`

**Interfaces:**
- Consumes: `ThrottledUpdate`.
- Produces: `VenusSevenSegBoardUI.flush(): void`, `VenusRobotUI.flush(): void`.

- [ ] **Step 1: Write failing test** `0x122 returns pressed buttons while updates are throttled`: `const state = new UIState(); VenusSevenSegBoardUI.createNewInstance(vscode.Uri.file('/'), state); state.setButtonPressed(0);` (check `UIState` constructor args in the file), call `ecall(0x120, …)` 100×, then `ecall(0x122, {})` → `{a0: 1}`; second `ecall(0x122, {})` → `{a0: 0}`. Plus `flush exists and does not throw without a panel` for both views.
- [ ] **Step 2:** Standard check → fail (no `flush`).
- [ ] **Step 3:** Implement: both `ecall`s call `_throttle.schedule()` instead of `_update()` / direct `setLedRow` post; `_update` in 7-segment uses `this._panel?.webview`; robot's `ecall` stops posting `setLedRow` (full `loadState` on flush; webview handler may stay). `dispose()` disposes throttle.
- [ ] **Step 4:** Standard check → pass.
- [ ] **Step 5:** Commit `fix: throttle seven segment and robot view updates`.

