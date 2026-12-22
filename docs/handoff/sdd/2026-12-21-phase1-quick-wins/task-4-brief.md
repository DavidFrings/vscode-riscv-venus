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

