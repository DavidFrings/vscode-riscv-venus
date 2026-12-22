# Task 4 report: CI lint + test matrix

Status: DONE_WITH_CONCERNS
Commit: d30ba06 ci: lint and test on ubuntu and windows (branch ci/lint-test-matrix, not pushed)

## Changes
- .github/workflows/build.yml: matrix os [ubuntu-latest, windows-latest], fail-fast false, runs-on matrix.os; setup-node cache npm; npm ci; setup-java cache gradle (Java 8 comment kept); steps in brief order: checkout, node, npm ci, java, grunt buildvenus, compile, eslint, test (xvfb-run -a on Linux, plain npm test otherwise), package + rename + upload-artifact only when matrix.os == 'windows-latest'. permissions and action versions unchanged.
- CHANGELOG.md: new top section "## Unreleased" with the line from the brief.

## Verification
- YAML: python3 yaml module missing on this machine; parsed with js-yaml from main node_modules instead: "jsyamlok".
- Real node_modules in worktree: npm ci OK; npm run eslint: "212 problems (0 errors, 212 warnings)" = baseline. Real node_modules deleted, symlink restored. Main repo node_modules untouched.
- npm test not run (no xvfb/VS Code runner).

## Files changed
.github/workflows/build.yml, CHANGELOG.md. No node_modules/.vscode-test committed (both remain untracked).

## Self-review
Package step was split into three named steps (package, rename, upload) so each carries its own `if`. Job name now includes the matrix os.

## PR note (for David)
Build stays red until the TS1487 issue in fernetBrowser.js is solved.

## Concerns
- PyYAML absent, js-yaml used for the check.
- Windows `mv` relies on the default Git Bash shell on windows runners (same as before).
- Release workflow still uses npm install (out of scope).
