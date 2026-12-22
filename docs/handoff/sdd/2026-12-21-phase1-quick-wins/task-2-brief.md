### Task 2: Remove AppVeyor (`chore/remove-appveyor`)

**Files:** Delete `appveyor.yml`; modify `CHANGELOG.md`

- [ ] Step 1: `git rm appveyor.yml`; `grep -rn appveyor --exclude-dir=node_modules .` → no hits outside `.git`.
- [ ] Step 2: CHANGELOG line: `* Remove unused AppVeyor configuration`.
- [ ] Step 3: Commit `chore: remove unused appveyor config`.

