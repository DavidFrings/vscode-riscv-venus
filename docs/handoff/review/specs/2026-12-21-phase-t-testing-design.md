# Phase T – Test suite (short design)

**Intent (David):** A test phase that exercises many code paths and functions, both as unit tests and end-to-end with real RISC-V programs (ecalls, breakpoints, step over/out, registers, terminal output). Purpose: catch regressions from the many changes in Phases 1–7 and prove student programs still run correctly.

**Goals:** Broad coverage of the extension's own TypeScript (not the Kotlin backend); E2E tests that drive a real debug session through VS Code's debug API; stable on the slow Pi and on GitHub CI (ubuntu + windows, see `ci/lint-test-matrix`); suite runtime reasonable (< ~3 min on the Pi).
**Non-goals:** Testing the venus Kotlin simulator itself (has its own repo); webview DOM/JS rendering tests (no browser harness; covered by screenshots); coverage tooling/thresholds (no new deps).
**Anti-goals:** Flaky tests (wall-clock assertions, fixed sleeps as correctness conditions); tests that leak global simulator settings into each other; new dependencies.

**Approaches considered:**
1. **Runtime-level + VS Code debug API E2E, no new deps (picked, controller ruling under David's "work through" mandate).** Unit tests call TS classes directly; E2E starts `vscode.debug.startDebugging` with inline launch configs and observes the Debug Adapter Protocol through `vscode.debug.registerDebugAdapterTrackerFactory` (stopped/terminated/output events) and `session.customRequest('stackTrace' | 'scopes' | 'variables' | 'next' | 'stepOut' | 'continue')`.
2. `@vscode/debugadapter-testsupport` DebugClient against `out/debugAdapter.js` – cleaner DAP tests but a new dependency (banned) and the adapter runs inline in the extension host here.
3. Only unit tests – misses the integration bugs David cares about (ecalls + views + stepping together).

**Design:**
- Shared helpers `src/test/suite/helpers/` : `writeProgram(source): string` (temp `.s` file), `startSession(program, extraConfig?)` → `{session, events}` where `events` records DAP events via a tracker; `waitForStop(reason?)`, `waitForTerminate()`, `registers(session)` (reads the Integer scope via DAP), `terminalOutput()` (from `output` events or the terminal API used by `venusTerminal.ts`).
- **Unit suites** (one file each): `venusHelpers` (`toPosixPath` incl. Windows paths), settings → `VenusSettings` mapping (`getSettings` in `venusDebug.ts`), `resolveDebugConfiguration` (no launch.json, missing program, defaults), command registration (every command in `package.json` `contributes.commands` is registered after activation), each view's `ecall` contract (LED 0x100/0x101, robot 0x110, 7-seg 0x120–0x122 return values and state), terminal ecalls 0x130/0x131, memory UI address handling (current behaviour pinned), `VenusRuntime` breakpoints/stack (extends `runtime.test.ts`).
- **E2E suites:** run each `examples/*` program that terminates on its own to `terminated` with the expected terminal output / exit code; breakpoint on a source line stops there with the right `stackTrace` line; `next` over `jal` and `stepOut` land on the expected lines; register values after a known sequence (`li a0, 42` → a0 = 42 in the variables view, format per `variableFormat`); `ecall` 10 / 17 exit codes; assembler error → session ends with an error message, no hang.
- **Stability rules:** no wall-clock assertions; every wait has a timeout ≥ 20 s with a clear failure message; settings set explicitly per test and restored in `teardown`; E2E tests close sessions in `teardown`.
- **Branch:** `test/suite`, based on the integration line (see controller ruling in the ledger) so tests target the code as it will be after Phases 1–2. One commit per suite area. CHANGELOG `## Unreleased`: `* Add unit and end-to-end tests for runtime, views, commands and debugging`. Fork only.

**Left to builder:** exact helper signatures, which examples terminate without input, how to read terminal output (DAP `output` events vs terminal API), test file split.
