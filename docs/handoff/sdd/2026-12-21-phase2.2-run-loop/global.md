## Global Constraints (Phase 2.2, binding)
- Worktree /home/claude/workspace/hm-venus-wt/perf-run-loop, branch perf/run-loop off main d39b3c7. Never push (controller pushes to fork).
- Setting riscv-venus.maxInstructionsPerSecond: number, default 0 (= no limit), minimum 0; description says 10000 matches earlier versions' pacing.
- Slice budget 8 ms; limited mode max(1, Math.round(limit/100)) instructions per slice, 10 ms pause; keep setTimeout (0 ms unlimited), no setImmediate.
- Call-stack frames (name, file, line) identical to today; with mutableText always use driver.getCurrentInstruction().
- No venus submodule changes, no new dependencies, no breaking settings/launch.json changes.
- English; commit prefix perf:/test:/fix:. Commit message ends with exactly one trailer line:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  (NO Claude-Session line.)
- CHANGELOG under `## Unreleased` (create if absent): `* Run programs much faster by default; new setting riscv-venus.maxInstructionsPerSecond restores the old pacing`
- Never commit .vsix, review/, .superpowers/.
- Standard check: `bash /home/claude/workspace/hm-venus/review/tools/check.sh` from worktree root. Baseline main: eslint 0 errors / 212 warnings, webpack "compiled with 2 warnings", 5 passing (MCP/DEP0169 host noise is environment).
- MEMORY 1.5 GB: one heavy run at a time; iterate with `npx eslint <files>`.
