# venusbackend patch (Phase 2.2 Task 4, not pushed anywhere)

The instruction-decoding cache lives in the nested submodule
`src/runtime/venus/src/main/kotlin/venusbackend` (origin `hm-riscv/venusbackend`, base `aa96da2`).
`DavidFrings/venusbackend` does not exist, so the commit `02ee14c` could not be pushed.

Restore on the laptop:

    cd src/runtime/venus/src/main/kotlin/venusbackend
    git checkout -b perf/instruction-lookup aa96da2
    git am ../../../../../../docs/handoff/venusbackend-perf-instruction-lookup.patch

Built and tested in the container (buildvenus OK, 16 passing), not yet reviewed, not measured.
