#!/usr/bin/env bash
# Standard check, run from a worktree root. Prints lint summary, webpack status, test summary.
cd "${1:-.}"
npm run eslint 2>&1 | tail -3
npm run webpack 2>&1 | grep -E "compiled"
npm run compile >/dev/null 2>&1
xvfb-run -a node ./out/test/runTest.js 2>&1 | grep -E "passing|failing|✔|[0-9]+\) " | sed 's/\x1b\[[0-9;]*m//g'
