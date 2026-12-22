# SDD ledger — plan: review/plans/2026-12-21-phase2.2-run-loop.md
Spec: review/specs/2026-12-21-phase2.2-run-loop-design.md (approved by David, "go" given)
Branch: perf/run-loop @ d39b3c7, worktree /home/claude/workspace/hm-venus-wt/perf-run-loop
## Preflight
| Tasks | Shared | Finding |
|---|---|---|
| 1→2 | loadProgram(source, settings?) / nextEvent(rt, ...names) in runtime.test.ts | consistent |
| 1→2 | VenusSettings (Task 2 adds maxInstructionsPerSecond) | Task 1 loadProgram takes Partial<VenusSettings> → extends naturally ✓ |
| 2→3 | setting name riscv-venus.maxInstructionsPerSecond | consistent |
| 1 | updateStack starts with `instInfo = driver.getCurrentInstruction()` for pc/mCode/basicCode | Ruling: on table hit, the call must be skipped entirely (pc via sim.getPC(), mCode/basicCode from table), else the fallback-spy test can't reach 0 — that is what the spec means — cost: none |
| 1 | "frames match reference" literal must be recorded on unchanged code first | Step order in plan does that ✓ |
| 2 | breakpoint/maxSteps tests rely on existing APIs not named in plan | left to implementer per spec ("Left to builder") ✓ |
| 3 | measurement only, no commit | ✓ |
Task 1: dispatched (BASE d39b3c7).
David (going to sleep): work through all phases without per-feature acceptance; decisions in memory hm-venus-decisions-2026-12-21.
Task 1 implementer (a2526f4fa8bcde15d): DONE 084c0f3 — 10 passing + 1 'Uncaught error outside test suite' (claimed MCP host noise, verify); no report file written; 1 naming-convention warning (CALL_REGEX).
Task 1 follow-up: bef84a2 test teardown — uncaught = pre-existing driver initTimeout ClassCastException (Phase 0 finding 2) fired during test load; tests tolerate only that; CALL_REGEX→callRegex; 10 passing, 212 warn baseline.
Task 1 review: spec ✅, Approved, 0 Critical/Important. Trailers verified by controller.
Task 1: minor (deferred → folded into Task 2 dispatch): CCE-tolerance window 100 ms may flake on slow Pi — poll up to ~1 s.
Task 1: minor (deferred): EXPECTED const below suite; checked===14 duplicate; stepOver target line is a 2-instr pseudo-op.
Task 1: complete (commits d39b3c7..bef84a2, review clean)
Task 2: dispatched (BASE bef84a2).
Task 2 implementer (adcb6c00addef2466): DONE_WITH_CONCERNS 2be62f5 — 16 passing, 212 warn, webpack baseline. maxSteps → stopOnStep (same path as main, unconfirmed). Pi: ~4.4k instr/s unlimited in-test.
Task 2 review: spec ✅, Approved, 0 Critical/Important. Trailer verified below.
Task 2: minor (deferred): _maxInstructionsPerSecond field indentation; maxSteps reset not in try/finally (leak on failure); limited-run test ~13 s on Pi (shrink LOOP/raise limit).
Task 2: complete (commits bef84a2..2be62f5, review clean)
Task 3: run by controller (measurement only).
Ruling: later phases build on integration/fork = main + all Phase 1 branches + fix/view-update-throttle (+ perf/run-loop after its final review); CHANGELOG union-merged and tidied (6675555). Each phase stays its own branch off integration; at upstream-PR time they are rebased in order — cost if wrong: rebase work at the end.
Task 3 measurement #1 (2be62f5): loop 70.9/72.5/69.1 s (median 70.9, main 87.2); limited 10000: 96.8 s (bug); LED 344.8/413.0/416.0 (median 413.0).
Profile: 59/67 s in Kotlin Instruction.get; mutableText default true → table lookup unused.
Ruling: spec+plan amended (limited mode without 8 ms budget; venus fork perf/instruction-lookup cache + lazy ebreak; .gitmodules → DavidFrings/venus until upstream) — David allowed pushes to his venus fork — cost if wrong: revert submodule bump.
Task 4: dispatched (BASE 2be62f5).
