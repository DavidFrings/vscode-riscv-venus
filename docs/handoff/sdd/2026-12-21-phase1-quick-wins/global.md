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
