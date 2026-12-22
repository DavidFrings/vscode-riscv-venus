### Task 7: Set Variable Format (`fix/set-variable-format`)

**Files:** Modify `src/extension.ts:43-49`, `CHANGELOG.md`

- [ ] Step 1: After `showQuickPick`: `if (result === undefined) { return; }`.
- [ ] Step 2: Target: `vscode.workspace.workspaceFolders?.length ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global` instead of `false`.
- [ ] Step 3: Standard check.
- [ ] Step 4: Manual check in Extension Development Host (record for David's checklist): Esc → no message; pick `binary` with folder open → `.vscode/settings.json` gets it; single file without folder → user settings get it.
- [ ] Step 5: CHANGELOG line: `* Set Variable Format: ignore cancel, work without an open folder`.
- [ ] Step 6: Commit `fix: handle cancel and missing workspace in set variable format`.

