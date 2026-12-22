#!/usr/bin/env bash
# Usage: review/tools/wt.sh <branch>  -> creates worktree off main, prints its path
set -euo pipefail
R=/home/claude/workspace/hm-venus; B=$1; W=/home/claude/workspace/hm-venus-wt/${B//\//-}
if [ ! -d "$W" ]; then
  git -C $R worktree add -q -b "$B" "$W" main
  cd "$W"; git submodule update --init --recursive -q
  ln -s $R/node_modules node_modules
  ln -s $R/.vscode-test .vscode-test
  cp -r $R/src/runtime/venus/build src/runtime/venus/build
fi
echo "$W"
