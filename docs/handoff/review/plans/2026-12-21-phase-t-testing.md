# Test Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unit and end-to-end tests that cover the extension's TypeScript code paths and real debugging of RISC-V programs.

**Architecture:** Mocha `tdd` suites inside `@vscode/test-electron` (existing runner, `src/test/suite/index.ts` globs `**/**.test.js`). Unit tests call classes directly; E2E tests start real debug sessions via `vscode.debug.startDebugging` and observe DAP traffic with a debug adapter tracker.

**Tech Stack:** TypeScript, mocha (tdd), VS Code API 1.151 test host, existing `runtime.test.ts` helpers.

**Spec:** `review/specs/2026-12-21-phase-t-testing-design.md`

## Global Constraints

- Branch `test/suite` off `integration/fork` (controller ruling); worktree `/home/claude/workspace/hm-venus-wt/test-suite`. Push only to `fork`.
- No new dependencies. No product-code changes except where a test exposes a real bug — then stop and report it (controller decides on a separate `fix/` commit).
- Tests are behaviour pins of the CURRENT code: if a test reveals surprising behaviour, assert today's behaviour and list it in the report under "Surprises".
- Stability: no wall-clock assertions; every wait times out (≥ 20 s) with a message; settings and global simulator state set explicitly per test and restored in `teardown`; sessions stopped in `teardown`.
- Commit prefix `test:`; trailer only `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. CHANGELOG `## Unreleased` line (last task): `* Add unit and end-to-end tests for runtime, views, commands and debugging`.
- Standard check `bash /home/claude/workspace/hm-venus/review/tools/check.sh`; no failing line; no new eslint warnings in new files. 1.5 GB RAM: one heavy run at a time.

## Review Focus

- E2E test waiting for an event that already fired before the listener attached → tracker must record from session start (helper buffers events) → Task 1 test "events before wait are not lost".
- Windows CI paths (`C:\...`) in `toPosixPath` and launch `program` → Task 2 `toPosixPath` cases.
- A failing E2E test must not leave a session running that breaks the next test → Task 1 teardown + test "teardown stops a running session".
- Global simulator settings leaking between suites (mutableText, maxSteps, maxInstructionsPerSecond) → Task 1 helper resets defaults; Task 4 asserts a run after a `maxSteps` test still terminates normally.
- Programs that wait for input or loop forever among `examples/` → Task 4 only runs examples that terminate; others are listed in the report.

---

### Task 1: E2E harness

**Files:** Create `src/test/suite/helpers/session.ts`, `src/test/suite/e2e.smoke.test.ts`

**Interfaces – Produces:**
- `writeProgram(source: string, name?: string): string` (temp file path)
- `startSession(program: string, extra?: Partial<vscode.DebugConfiguration>): Promise<TestSession>`
- `interface TestSession { session: vscode.DebugSession; events: DapEvent[]; waitFor(event: string, pred?: (body: any) => boolean, timeoutMs?: number): Promise<any>; stop(): Promise<void> }` (`waitFor` also checks already-recorded events)
- `stackTop(s: TestSession): Promise<{line: number, name: string}>`, `register(s: TestSession, name: string): Promise<string>` (via `stackTrace` → `scopes` → `variables`)
- `resetSimulatorDefaults(): void`

- [ ] Step 1: Tests: `smoke: program runs to terminated` (`li a0, 10; ecall`), `events before wait are not lost` (await terminate first, then `waitFor('stopped', reason entry)` on a stopOnEntry session resolves from the buffer), `teardown stops a running session` (endless loop, `stop()`, then `vscode.debug.activeDebugSession === undefined`).
- [ ] Step 2: Implement helpers (launch config `{type: 'venus', request: 'launch', name: 'test', program, stopOnEntry}` + `extra`; tracker factory registered once for type `venus`).
- [ ] Step 3: Standard check → pass. Commit `test: add end-to-end debug session harness`.

### Task 2: Unit – helpers, settings, configuration, commands

**Files:** Create `src/test/suite/unit.config.test.ts`

- [ ] Step 1: Tests: `toPosixPath` (`C:\a\b.s` → today's output, `/x/y.s` unchanged, mixed separators); settings mapping (set each `riscv-venus.*` setting in Global config, start a session or call the settings reader, assert the runtime received it, restore); `resolveDebugConfiguration` with empty config and an open `.s` editor → program = that file (today's behaviour), and without editor → today's behaviour; every `contributes.commands[].command` from `package.json` is in `vscode.commands.getCommands(true)` after activation.
- [ ] Step 2: Standard check → pass (pins). Commit `test: cover helpers, settings, debug configuration and commands`.

### Task 3: Unit – views and terminal ecalls

**Files:** Create `src/test/suite/unit.views.test.ts`

- [ ] Step 1: Tests (no panel needed, like existing view tests): LED `0x100`/`0x101` state and `{}` return; robot `0x110` state; 7-seg `0x120`/`0x121` state, `0x122` pressed/reset; terminal `0x130`/`0x131` behaviour per `venusTerminal.ts`; Memory UI address input handling pinned as today (hex parse, invalid input); `throttledUpdate` coalescing already covered — do not duplicate.
- [ ] Step 2: Standard check → pass. Commit `test: cover view and terminal ecalls`.

### Task 4: E2E – programs, breakpoints, stepping, registers

**Files:** Create `src/test/suite/e2e.debug.test.ts`

- [ ] Step 1: Tests: each terminating example in `examples/` reaches `terminated` (list chosen ones in the report with why others are skipped); terminal example prints its expected text (assert substring from the source); breakpoint via `vscode.debug.addBreakpoints` on a line → `stopped` reason `breakpoint` and `stackTop().line` equals it; `next` over `jal` lands on the following line; `stepOut` from callee lands after the call; `li a0, 42` then step → `register('a0')` shows 42 in the current `variableFormat` (set `decimal` explicitly); exit via `ecall` 17 with code 3 → terminal/exit output as today; syntax error program → session terminates with an error, no hang; after a `maxSteps` test, a normal program still terminates.
- [ ] Step 2: Standard check → pass; suite time noted in report.
- [ ] Step 3: CHANGELOG line. Commit `test: add end-to-end debugging tests`.
