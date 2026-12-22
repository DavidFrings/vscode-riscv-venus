### Task 6: `.vscodeignore` (`chore/vscodeignore`)

**Files:** Modify `.vscodeignore`, `CHANGELOG.md`

- [ ] Step 1: Record baseline: `npx vsce ls > /tmp/claude-1000/s/457315956302/scratchpad/vsce-before.txt`.
- [ ] Step 2: Remove line `!extension/images/**`; add `!ThirdPartyNotices.txt` after `!LICENSE.txt`.
- [ ] Step 3: `npx vsce ls > .../vsce-after.txt; diff .../vsce-before.txt .../vsce-after.txt` → exactly one added line `ThirdPartyNotices.txt`, nothing removed.
- [ ] Step 4: CHANGELOG line: `* Ship ThirdPartyNotices.txt in the extension package`.
- [ ] Step 5: Commit `chore: ship third party notices, drop dead vscodeignore entry`.

