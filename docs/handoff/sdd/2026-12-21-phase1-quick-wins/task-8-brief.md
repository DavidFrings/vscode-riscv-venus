### Task 8: Command category (`chore/command-category`)

**Files:** Modify `package.json` (commands, activationEvents), `src/extension.ts` (remove `riscv-venus.activate` registration), `CHANGELOG.md`

- [ ] Step 1: `grep -rn "riscv-venus.activate" src package.json` to find all uses.
- [ ] Step 2: Remove the command entry, the `onCommand:riscv-venus.activate` activation event and its `registerCommand` block.
- [ ] Step 3: For every remaining command: add `"category": "Venus"`, strip `Venus: ` from `title`.
- [ ] Step 4: Standard check; screenshot command palette filtered by `Venus` (dark + light) to `review/screenshots/phase1-command-category-after-{dark,light}.png`.
- [ ] Step 5: CHANGELOG line: `* Group commands under the Venus category, remove template "Activate Extension" command`.
- [ ] Step 6: Commit `chore: use command category, drop activate command`.

