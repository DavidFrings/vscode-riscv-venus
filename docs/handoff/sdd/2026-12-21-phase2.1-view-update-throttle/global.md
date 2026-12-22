## Global Constraints (Phase 2.1, binding)

- Worktree: /home/claude/workspace/hm-venus-wt/fix-view-update-throttle, branch fix/view-update-throttle off main d39b3c7. Never push.
- Update interval: 16 ms. Flush on runtime events stopOnEntry, stopOnStep, stopOnBreakpoint, stopOnDataBreakpoint, stopOnException, end (there is no stopOnPause; pause emits stopOnStep).
- ecall semantics and return values unchanged; 0x122 still returns {a0: pressed} synchronously.
- No new dependencies, no CSS/theme changes, no base class (that is Phase 4.1).
- English code/comments/commits. Commit prefix `fix:`. One CHANGELOG line under `## Unreleased` (Task 4).
- Never commit `.vsix`, `review/`, `.superpowers/`, `venus-claude-code-prompt.md`.
- Commit messages end with:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
- Standard check (run from worktree root): `bash /home/claude/workspace/hm-venus/review/tools/check.sh`
  Baseline on main d39b3c7: eslint 0 errors / 212 warnings, webpack "compiled with 2 warnings", tests 5 passing (VS Code host prints MCP/DEP0169 noise — environment, ignore).
  Expected: no new eslint errors and no new warnings in touched lines, webpack unchanged, all tests passing.
- MEMORY: container has 1.5 GB. Run the standard check at most once at a time, never in parallel with another eslint/webpack/test run. For iteration, lint only touched files (`npx eslint <files>`).
