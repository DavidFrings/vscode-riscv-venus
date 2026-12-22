# Phase 1 Quick Wins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nine small, independent upstream PRs (plus one triage text) that fix activation, clean dead config, extend CI and make the Venus Options tree usable.

**Architecture:** Each task = own branch off `main` (`a5305db`) = own worktree = own PR. Tasks do not depend on each other. No shared code.

**Tech Stack:** TypeScript 5.9, VS Code extension API (`engines.vscode ^1.48.0`), webpack, mocha via `@vscode/test-electron`, GitHub Actions.

**Spec:** `review/specs/2026-12-21-phase1-quick-wins-design.md`

## Global Constraints

- One topic = one branch = one PR. Never push, open PRs or comment on GitHub without asking David.
- English code, comments, commits, PR text. Commit prefixes: `fix:`, `ci:`, `chore:`, `feat:`, `docs:`.
- Every PR adds one line to `CHANGELOG.md` under a new top section `## Unreleased` (create it if absent on that branch).
- No breaking changes to settings or `launch.json` fields. No dependency upgrades.
- Never commit `.vsix`, `review/`, or `venus-claude-code-prompt.md`.
- Known: `npm run compile` / `npm run webpack` report `TS1487` in `src/runtime/venus/src/main/frontend/scripts/fernetBrowser.js`. This is pre-existing and out of scope; output is still emitted. Do not fix it.
- Commit messages end with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01TwiXJ71J18RD5V2oeKrR75
  ```

## Worktree setup (every task, step 0)

```bash
B=<branch>; W=~/Projects/GitHub/hm-venus-wt/${B//\//-}
git -C ~/Projects/GitHub/hm-venus worktree add -b $B $W main
cd $W && git submodule update --init --recursive
ln -s ~/Projects/GitHub/hm-venus/node_modules node_modules
cp -r ~/Projects/GitHub/hm-venus/src/runtime/venus/build src/runtime/venus/build
```
Verification command used by every task ("standard check"):
```bash
npm run eslint && npm run webpack 2>&1 | tail -1 && npm run compile >/dev/null; node ./out/test/runTest.js 2>&1 | grep -E "passing|failing"
```
Expected: eslint no new errors vs `main`, webpack prints `compiled with 2 errors` (the known TS1487 pair only), tests `N passing`, no `failing`.

## Review Focus

- A workspace containing only uppercase `.S` files must activate the extension (1.1) — checked manually via Extension Development Host.
- Cancelling the "Set Variable Format" quick pick (Esc) must change nothing and show no message (1.7).
- "Set Variable Format" with a single file open and no folder must not throw (1.7) — writes to Global.
- Command palette must still show "Venus: Open Memory" etc. after removing the prefix from titles (1.8).
- `.vsix` must still contain `dist/extension.js`, webview assets under `src/{ledmatrix,memoryui,robot,sevensegboard}` and `images/` after `.vscodeignore` edit (1.6).

---

### Task 1: Activation glob (`fix/activation-glob`)

**Files:** Modify `package.json:90`, `CHANGELOG.md`

- [ ] Step 1: Change `"workspaceContains:**/*.{s, S}"` to `"workspaceContains:**/*.{s,S}"`.
- [ ] Step 2: CHANGELOG line: `* Fix activation for workspaces containing only .S files`.
- [ ] Step 3: Standard check.
- [ ] Step 4: Commit `fix: activate extension for .S files`.

### Task 2: Remove AppVeyor (`chore/remove-appveyor`)

**Files:** Delete `appveyor.yml`; modify `CHANGELOG.md`

- [ ] Step 1: `git rm appveyor.yml`; `grep -rn appveyor --exclude-dir=node_modules .` → no hits outside `.git`.
- [ ] Step 2: CHANGELOG line: `* Remove unused AppVeyor configuration`.
- [ ] Step 3: Commit `chore: remove unused appveyor config`.

### Task 3: `.gitignore` package-lock (`chore/gitignore-package-lock`)

**Files:** Modify `.gitignore`, `CHANGELOG.md`

- [ ] Step 1: Delete the line `package-lock.json`. `git status` must not show `package-lock.json` as newly tracked/changed.
- [ ] Step 2: CHANGELOG line: `* Stop ignoring the committed package-lock.json`.
- [ ] Step 3: Commit `chore: stop ignoring committed package-lock.json`.

### Task 4: CI lint + test matrix (`ci/lint-test-matrix`)

**Files:** Modify `.github/workflows/build.yml`, `CHANGELOG.md`

Target job shape:
- `strategy.matrix.os: [ubuntu-latest, windows-latest]`, `fail-fast: false`, `runs-on: ${{ matrix.os }}`.
- `actions/setup-node@v7` with `node-version: '22'`, `cache: npm`.
- `actions/setup-java@v6` with `distribution: temurin`, `java-version: '8'`, `cache: gradle`. Keep the existing "Gradle 4.9 only runs on Java 8-10" comment.
- Steps in order: checkout (submodules recursive) → setup-node → `npm ci` → setup-java → `npx grunt buildvenus` → `npm run compile` → `npm run eslint` → test (`xvfb-run -a npm test` if `runner.os == 'Linux'`, `npm test` otherwise) → package + rename + upload-artifact **only** `if: matrix.os == 'windows-latest'`.
- Keep `permissions: contents: read` and existing action versions.

- [ ] Step 1: Edit workflow as above.
- [ ] Step 2: Validate YAML: `python3 -c "import yaml,sys;yaml.safe_load(open('.github/workflows/build.yml'))"` → no output.
- [ ] Step 3: Local dry check of the new steps: `npm ci && npm run eslint` (in the worktree with a real `node_modules`, not the symlink: remove symlink first, restore after).
- [ ] Step 4: CHANGELOG line: `* CI: run lint and tests on Linux and Windows, cache npm and Gradle`.
- [ ] Step 5: Commit `ci: lint and test on ubuntu and windows`.
- [ ] Step 6: Note for PR text (to David): build stays red until the TS1487 issue in `fernetBrowser.js` is solved.

### Task 5: CHANGELOG 1.9.3 (`docs/changelog-1.9.3`)

**Files:** Modify `CHANGELOG.md`

`git log v1.9.2..v1.9.3` contains only release-pipeline commits (Open VSX trusted publishing, version from tag).

- [ ] Step 1: Insert above `## 1.9.2`:
  ```
  ## 1.9.3
  * Publish to Open VSX via trusted publishing
  * Take the release version from the git tag
  ```
- [ ] Step 2: Commit `docs: add changelog entry for 1.9.3`. (No `## Unreleased` line for this task.)

### Task 6: `.vscodeignore` (`chore/vscodeignore`)

**Files:** Modify `.vscodeignore`, `CHANGELOG.md`

- [ ] Step 1: Record baseline: `npx vsce ls > /tmp/claude-1000/s/457315956302/scratchpad/vsce-before.txt`.
- [ ] Step 2: Remove line `!extension/images/**`; add `!ThirdPartyNotices.txt` after `!LICENSE.txt`.
- [ ] Step 3: `npx vsce ls > .../vsce-after.txt; diff .../vsce-before.txt .../vsce-after.txt` → exactly one added line `ThirdPartyNotices.txt`, nothing removed.
- [ ] Step 4: CHANGELOG line: `* Ship ThirdPartyNotices.txt in the extension package`.
- [ ] Step 5: Commit `chore: ship third party notices, drop dead vscodeignore entry`.

### Task 7: Set Variable Format (`fix/set-variable-format`)

**Files:** Modify `src/extension.ts:43-49`, `CHANGELOG.md`

- [ ] Step 1: After `showQuickPick`: `if (result === undefined) { return; }`.
- [ ] Step 2: Target: `vscode.workspace.workspaceFolders?.length ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global` instead of `false`.
- [ ] Step 3: Standard check.
- [ ] Step 4: Manual check in Extension Development Host (record for David's checklist): Esc → no message; pick `binary` with folder open → `.vscode/settings.json` gets it; single file without folder → user settings get it.
- [ ] Step 5: CHANGELOG line: `* Set Variable Format: ignore cancel, work without an open folder`.
- [ ] Step 6: Commit `fix: handle cancel and missing workspace in set variable format`.

### Task 8: Command category (`chore/command-category`)

**Files:** Modify `package.json` (commands, activationEvents), `src/extension.ts` (remove `riscv-venus.activate` registration), `CHANGELOG.md`

- [ ] Step 1: `grep -rn "riscv-venus.activate" src package.json` to find all uses.
- [ ] Step 2: Remove the command entry, the `onCommand:riscv-venus.activate` activation event and its `registerCommand` block.
- [ ] Step 3: For every remaining command: add `"category": "Venus"`, strip `Venus: ` from `title`.
- [ ] Step 4: Standard check; screenshot command palette filtered by `Venus` (dark + light) to `review/screenshots/phase1-command-category-after-{dark,light}.png`.
- [ ] Step 5: CHANGELOG line: `* Group commands under the Venus category, remove template "Activate Extension" command`.
- [ ] Step 6: Commit `chore: use command category, drop activate command`.

### Task 9: Venus Options tree (`feat/options-tree`)

**Files:** Modify `src/menu/venusMenu.ts`, `package.json` (`menus.view/title`), `CHANGELOG.md`; Create `src/test/suite/venusMenu.test.ts`

**Interfaces:** `VenusMenuItem` gains optional constructor param `icon?: string` → sets `this.iconPath = new vscode.ThemeIcon(icon)`.

- [ ] Step 1: Write failing test `src/test/suite/venusMenu.test.ts`:
  ```ts
  suite('VenusMenuProvider', () => {
    test('root items have icons and Views is expanded', async () => {
      const p = new VenusMenuProvider();
      const root = await p.getChildren();
      const views = root.find(i => i.label === 'Views')!;
      assert.strictEqual(views.collapsibleState, vscode.TreeItemCollapsibleState.Expanded);
      root.forEach(i => assert.ok(i.iconPath instanceof vscode.ThemeIcon, i.label));
    });
    test('Views lists Terminal and every view has an icon', async () => {
      const p = new VenusMenuProvider();
      const views = (await p.getChildren()).find(i => i.label === 'Views')!;
      const children = await p.getChildren(views);
      assert.ok(children.some(c => c.label === 'Terminal' && c.command?.command === 'riscv-venus.openTerminal'));
      children.forEach(c => assert.ok(c.iconPath instanceof vscode.ThemeIcon, c.label));
    });
  });
  ```
- [ ] Step 2: Run tests → both fail.
- [ ] Step 3: Implement. Icons: Views `list-flat`, Assembly `file-binary`, Led Matrix `circuit-board`, Memory `symbol-number`, Seven Segment Board `dashboard`, Robot UI `robot` (fallback `hubot` if `robot` codicon missing in VS Code 1.48 – check `codicon` list), Terminal `terminal`, Open Settings `settings-gear`, Set Variable Format `symbol-variable`, Open Documentation `book`. "Views" uses `TreeItemCollapsibleState.Expanded`. Remove the `view/title` menu entry with `when: view == venusAssembly` (leave `"menus": {}` out entirely if it becomes empty).
- [ ] Step 4: Standard check → new tests pass.
- [ ] Step 5: Screenshots via `node review/tools/shoot.js {dark,light} phase1-options-tree-after` (layout shot shows the tree).
- [ ] Step 6: CHANGELOG line: `* Venus Options: add Terminal, icons, expand Views by default`.
- [ ] Step 7: Commit `feat: improve venus options tree`.

### Task 10: Triage text #103 (no branch)

- [ ] Step 1: Append to `review/REVIEW-CHANGELOG.md` a ready-to-post comment for issue #103: breakpoints on labels were addressed in 1.7.3 ("Debugger now also uses breakpoints on labels"); ask reporter to confirm on current version and close if fixed. Do not post.

---

After each task: REVIEW-CHANGELOG entry (status `wartet auf Review`, files, screenshots for 8/9, David's test checklist) and stop for David's acceptance (Phase 1 items may be presented together, each with own checklist).
