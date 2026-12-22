### Task 1: Call stack from the instruction table

**Files:**
- Modify: `src/venusRuntime.ts` (`updateStack` ~L527-566, new private field for the regex, read `simulator.driver.simSettings.mutableText`)
- Create: `src/test/suite/runtime.test.ts`
- Create: `src/test/data/calls.s` (test program; check `.vscodeignore`/`tsconfig` so it is not packaged or compiled)

**Interfaces:**
- Produces: test helpers in `runtime.test.ts` (reused by Task 2): `async function loadProgram(source: string, settings?: Partial<VenusSettings>): Promise<VenusRuntime>` (writes source to a temp file, `new VenusRuntime()`, `assemble(path, name, settings)`), and `function nextEvent(rt: VenusRuntime, ...names: string[]): Promise<string>` (resolves with the first emitted event among `names`, rejects after 10 s).

- [ ] **Step 1: Write failing/guarding tests** in `runtime.test.ts`, program `calls.s`: `main` calls `f` with `jal ra, f`, `f` calls `g` with `jal ra, g`, `g` returns with `ret`, `f` returns with `ret`, then exit `li a0, 10; ecall`. Also a `jalr ra, 0(t0)` call.
  - `table basicCode equals disassembly for every instruction`: for each PC in `rt.getPcToAssemblyLine()`, set PC by stepping from entry through the whole program with `rt.step()` and assert `getPcToAssemblyLine().get(pc).basicCode === simulator.driver.getCurrentInstruction().basicCode` (if direct PC setting is not exposed, compare along the executed path; every instruction of `calls.s` is executed).
  - `stack frames match reference`: record `rt.stack(0, 0).frames.map(f => [f.name, f.line])` after every `step()` on `main` (before change) – store as expected literal in the test; after the change the same sequence must result.
  - `stepOver a jal stops after the call returns`: start with `stopOnEntry`, step to the `jal ra, f` line, `stepOver()`, await `stopOnStep`, assert current source line is the line after the `jal`.
  - `stepOut returns to caller`: step into `g`, `stepOut()`, await `stopOnStep`, assert line is the instruction after `jal ra, g` in `f`.
  - `falls back to disassembly when mutableText is on`: load with `{mutableText: true}`, spy on `simulator.driver.getCurrentInstruction` (wrap and count), one `step()` → count ≥ 1. With `mutableText: false`, one `step()` → count 0.
- [ ] **Step 2: Standard check on unchanged code** → all but the last test pass (record frames sequence first; the fallback test fails with count > 0 for `mutableText: false`).
- [ ] **Step 3: Implement** in `updateStack()`: regex as `private static readonly CALL_REGEX = /jalr?\sx1/`; `basicCode` from `this.pcToAssemblyLine.get(pc)` when present and `!simulator.driver.simSettings.mutableText`, else from `simulator.driver.getCurrentInstruction()`. Everything else in the function unchanged.
- [ ] **Step 4: Standard check** → all pass, frame sequence identical.
- [ ] **Step 5: Commit** `perf: build call stack from the instruction table`.

