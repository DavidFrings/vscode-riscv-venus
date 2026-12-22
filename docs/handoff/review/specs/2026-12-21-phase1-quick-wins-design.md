# Phase 1 – Quick Wins (short design)

**Intent:** Small, independent fixes that make the extension activate correctly, clean up dead config and make the Venus Options tree usable. Each item = own branch = own upstream PR, English commits (`fix:`, `ci:`, `chore:`, `feat:`), CHANGELOG line each.

**Non-goals:** Fixing the red CI on `main` (`TS1487` in submodule `fernetBrowser.js`) – deferred by David. No behavior changes beyond each item. No dependency upgrades.

**Approaches:** Each item has one sensible implementation; no alternatives worth weighing. (Approach decision for the batch: one PR per item, per David's rules.)

| # | Branch | Change | Decision |
|---|---|---|---|
| 1.1 | `fix/activation-glob` | `workspaceContains:**/*.{s, S}` → `**/*.{s,S}` | – |
| 1.2 | `chore/remove-appveyor` | delete `appveyor.yml` | – |
| 1.3 | `chore/gitignore-package-lock` | drop `package-lock.json` line from `.gitignore` | – |
| 1.4 | `ci/lint-test-matrix` | `npm ci`, `npm run eslint`, tests (`xvfb-run -a` on Linux, plain on Windows), matrix `ubuntu-latest` + `windows-latest`, npm cache via `setup-node`, Gradle cache via `setup-java` `cache: gradle` | Packaging + artifact upload stays on one OS only (windows, as today). PR will be red until the TS1487 issue is solved – say so in PR text. |
| 1.5 | `docs/changelog-1.9.3` | add `## 1.9.3` entry | Content from `git log v1.9.2..main` (ask David if tag missing). |
| 1.6 | `chore/vscodeignore` | whitelist `ThirdPartyNotices.txt` (venus is bundled in `dist/`), drop dead `!extension/images/**` | Verify with `vsce ls` before/after. |
| 1.7 | `fix/set-variable-format` | cancel → return silently; target = `Workspace` if `workspaceFolders` non-empty, else `Global` | – |
| 1.8 | `chore/command-category` | remove `riscv-venus.activate` (command, activation event, registration); all commands get `"category": "Venus"`, title without `Venus: ` prefix | Palette text stays identical ("Venus: Open Memory"). |
| 1.9 | `feat/options-tree` | add "Terminal" to Views; `iconPath: new vscode.ThemeIcon(...)` per item (`terminal`, `circuit-board`, `symbol-number`, `book`, `settings-gear`, `file-binary`, `robot`, `dashboard`, `list-flat`); "Views" `Expanded`; remove `view/title` entry for nonexistent `venusAssembly` | Icons only in the tree; command `icon` entries in `package.json` stay untouched. |
| 1.10 | – | Triage text for #103 (done per CHANGELOG 1.7.3) for David to post; no action on GitHub | – |

**Verification per item:** `npm run eslint`, `npm run webpack`, tests; UI items (1.8, 1.9) get before/after screenshots dark + light via `review/tools/shoot.js`. Item 1.1 tested by opening a folder with only a `.S` file.

**Left to builder:** exact codicon per item if one above doesn't exist; CHANGELOG wording.
