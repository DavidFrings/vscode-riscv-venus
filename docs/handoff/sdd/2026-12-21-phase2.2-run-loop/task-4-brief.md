### Task 4: venus backend – instruction lookup cache (fork `DavidFrings/venus`)

**Files:** `src/runtime/venus/src/main/kotlin/venusbackend/riscv/insts/dsl/types/Instruction.kt` (`companion object get(mcode)`), `src/runtime/venus/src/main/kotlin/venusbackend/simulator/Simulator.kt` (`atBreakpoint`, ~L566-575)

- [ ] Step 1: In the submodule checkout of the `perf/run-loop` worktree: `git checkout -b perf/instruction-lookup`, add remote `fork` = `git@github.com:DavidFrings/venus.git`.
- [ ] Step 2: `Instruction.get(mcode)`: memoize in a `HashMap<String, Instruction>` keyed by `"${mcode.length}:${mcode[InstructionField.ENTIRE]}"` (or equivalent exact key); keep the same exception for unknown instructions (do not cache failures).
- [ ] Step 3: `atBreakpoint()`: evaluate `Instruction[getNextInstruction()].name == "ebreak"` only when `breakpoints.contains(location.toInt())`; boolean result identical for all inputs.
- [ ] Step 4: Build: `JAVA_HOME=/home/claude/.jdks/jdk8u514-b01 npx grunt buildvenus` from the worktree root → BUILD SUCCESSFUL (nothing else heavy running). Then `npm run webpack` and standard check → all tests pass (they exercise step, breakpoints, stepOver/Out).
- [ ] Step 5: Commit in the submodule (`perf: cache instruction decoding`), push branch to `fork`. In the parent repo: set `.gitmodules` url to `https://github.com/DavidFrings/venus.git`, `git submodule sync`, commit submodule bump `perf: bump venus for faster instruction decoding`.

