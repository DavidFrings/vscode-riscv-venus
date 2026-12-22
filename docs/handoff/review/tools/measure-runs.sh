#!/bin/bash
# usage: measure-runs.sh <ext path> <label>
for i in 1 2 3; do
  out=$(EXT_PATH=$1 timeout 600 xvfb-run -a -s "-screen 0 1600x1000x24" node /home/claude/workspace/hm-venus/review/tools/measure.js 2>&1 | grep elapsed_ms)
  echo "$2 run$i: ${out:-> 600 s or failed}"
done
