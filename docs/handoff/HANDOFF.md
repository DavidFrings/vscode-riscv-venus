# Handoff hm-venus – Container → Laptop (2026-12-22)

Stand bei Abbruch. Im Container wurde zuletzt **nichts** mehr gebaut, gelintet oder getestet (nur gesichert).

## Wichtig vorab: Hashes haben sich geändert

Auf Davids Wunsch wurde die Zeile `Claude-Session:` aus allen Commits entfernt (`filter-branch`, Code-Bäume identisch, force-push auf `fork`). Alte Hashes aus dem Phase-1-Ledger gelten nicht mehr:

| Task | Branch | alter Hash | **aktueller Hash** |
|---|---|---|---|
| 1 | `fix/activation-glob` | a7c9dcb | **dc3efc6** |
| 2 | `chore/remove-appveyor` | 6192c6e | **26ea41e** |
| 3 | `chore/gitignore-package-lock` | 6002c57 | **7da6f1c** |
| 4 | `ci/lint-test-matrix` | d30ba06 → 3a862b7 | **7c9f764** |
| 5 | `docs/changelog-1.9.3` | e85da13 → 68ec7b6 | **8ffdd45** |
| 6 | `chore/vscodeignore` | 98d1759 | **c99cb36** |
| 7 | `fix/set-variable-format` | d340900 | **bd709b6** |
| 8 | `chore/command-category` | d0d166b | **7eb753e** |
| 9 | `feat/options-tree` | a9c3f00 → dcadc4e | **e2353f3** |

Alle Phase-1-Branches: genau ein Commit auf `main` @ `d39b3c7`.

## Phase 1 – Abschluss-Review „With fixes“: alle drei Fixes **umgesetzt**

| Fix | Status | Wo |
|---|---|---|
| (1) Falscher 1.9.3-Eintrag „Take the release version from the git tag“ (`6ec2c20` ist nur in `v1.10.0-rc*`, nicht in `v1.9.3`) | **erledigt** – Zeile entfernt | `docs/changelog-1.9.3` @ 8ffdd45 |
| (2) Lint-Reihenfolge in der CI (Lint jetzt direkt nach `npm ci`, vor Java/Build) | **erledigt** | `ci/lint-test-matrix` @ 7c9f764 |
| (3) Fehlendes Semikolon in Task 9 (Terminal-Zeile in `venusMenu.ts`) | **erledigt** | `feat/options-tree` @ e2353f3 |

Die Fixes wurden per `--amend` in den jeweils einzigen Commit gefaltet (vor dem ersten Push). Fork-CI auf `ci/lint-test-matrix` lief grün auf ubuntu + windows (Run 50882290973) → der TS1487-Hinweis „CI bleibt rot“ entfällt.
Geparkt als Follow-up: unquoted eslint-Glob `./src/**/*.ts`; `engines.vscode` ≥ 1.74.

## Weitere Branches

| Branch | Head | Inhalt / Stand |
|---|---|---|
| `fix/view-update-throttle` | c915e8c | **Phase 2.1 (#107)**, 5 Commits, Task-Reviews + Abschluss-Review (opus) durch, Fixes eingearbeitet. Messung LED stress 405 s → 287 s. Wartet auf Davids Abnahme. |
| `perf/run-loop` | 9eef303 | **Phase 2.2 Run-Loop**, in Arbeit – siehe unten. |
| `integration/fork` | 6675555 | `main` + alle 9 Phase-1-Branches + `fix/view-update-throttle` gemergt, CHANGELOG aufgeräumt. Basis für Phasen ab „Testing“. `perf/run-loop` ist noch **nicht** gemergt. |
| `handoff/2026-12-22` | (dieser) | = `integration/fork` + `docs/handoff/` |

### Phase 2.2 (`perf/run-loop`) – unterbrochen

- Task 1 `084c0f3`+`bef84a2` (Call-Stack aus Instruktionstabelle) – reviewt ✅
- Task 2 `2be62f5` (Zeitscheiben, Setting `riscv-venus.maxInstructionsPerSecond`, Default 0 = unbegrenzt) – reviewt ✅
- Task 3 Messung #1: Loop stress 87,2 s (main) → 70,9 s; **mit Limit 10000: 96,8 s = Bug** (8-ms-Budget schneidet Limit-Modus ab). LED stress 413 s (ohne 2.1-Throttle).
- CPU-Profil: 59 von 67 s in Kotlin `Instruction.get(mcode)` (lineare Suche pro Aufruf); `mutableText` ist per Default **true** → Task-1-Lookup greift praktisch nie. Spec + Plan wurden um Task 4/5 ergänzt (siehe `review/specs/…phase2.2…` „Amendment“).
- **Task 4 (venusbackend-Cache):** Code fertig, gebaut, 16 passing, **nicht reviewt, nicht gepusht**. Liegt im verschachtelten Submodul `src/runtime/venus/src/main/kotlin/venusbackend` (Origin `hm-riscv/venusbackend`, **nicht** `venus`!). `DavidFrings/venusbackend` existiert nicht → Commit `02ee14c` als Patch gesichert: `docs/handoff/venusbackend-perf-instruction-lookup.patch` (auf `perf/run-loop` im Commit 9eef303, Anleitung `docs/handoff/README-venusbackend-patch.md`). Offen: Fork `DavidFrings/venusbackend` anlegen, pushen, Gitlinks venus → venusbackend und hm-venus → venus anpassen.
- **Task 5** (Limit-Modus ohne 8-ms-Budget, Helper `sliceShouldStop`) – nicht begonnen.
- Danach: Messung wiederholen, Abschluss-Review, REVIEW-CHANGELOG-Eintrag.

## Nächste Phasen (geplant, nicht begonnen)

- **Testing-Phase:** Spec `review/specs/2026-12-21-phase-t-testing-design.md`, Plan `review/plans/2026-12-21-phase-t-testing.md` (Branch `test/suite` von `integration/fork`).
- Phasen 3–7 gemäß `venus-claude-code-prompt.md`. Davids Entscheidungen (21.12.): durcharbeiten ohne Einzelabnahme; Views öffnen sich standardmäßig bei erstem ecall; Layout = Editor-Spalte wählbar + Wiederherstellen (keine WebviewViews); Memory-View: höchste Adresse oben bleibt Default; Labels über Davids Fork; Syntax-Highlighting entfällt (zweite Extension). Upstream (hm-riscv) erst ganz am Ende – bis dahin nur Fork.

## Wo liegt was

- `docs/handoff/sdd/` – SDD-Ledger (`progress.md`), Briefs, Reports, Review-Diffs je Phase (Original lag in `.superpowers/sdd/`, git-ignoriert). Phase-1-Ledger: `sdd/2026-12-21-phase1-quick-wins/progress.md`.
- `docs/handoff/review/` – Kopie von `review/` (lag in `.git/info/exclude`): `REVIEW-CHANGELOG.md`, `plans/`, `specs/`, `tools/`, `test-programs/` (inkl. `.vscode/launch.json`), `screenshots/`. Auf dem Laptop zurück nach `review/` kopieren und `review/` wieder in `.git/info/exclude` eintragen.
- `docs/handoff/main-uncommitted-package.json.diff` – uncommittete `allowScripts`-Ergänzung im Haupt-Checkout auf `main` (nicht Teil eines Branches).

## Tools: Playwright / shoot.js / Messung – containerspezifisch

- Screenshots: `review/tools/shoot.js` mit **playwright-core 1.66.1**, im Container installiert unter `~/.local/lib/playwright` (`--ignore-scripts`, kein Browser – steuert VS Code/Electron per CDP). Aufruf: `EXT_PATH=<worktree> xvfb-run -a -s "-screen 0 1600x1000x24" node review/tools/shoot.js <dark|light> <prefix>`; vorher `npm run webpack` (Extension lädt `dist/extension.js`).
- **Containerspezifische Pfade** in `shoot.js`: `require(homedir + '/.local/lib/playwright/node_modules/playwright-core')`, VS Code unter `.vscode-test/vscode-linux-arm64-1.151.1/code` (ARM!). Auf dem Laptop (x64) anpassen.
- `measure.js` / `profile.js` / `measure-runs.sh` / `wt.sh`: hartkodiert `/home/claude/workspace/hm-venus…`; Launch-Configs `LED stress`, `Loop stress` in `test-programs/.vscode/launch.json`, Auswahl per `MEASURE_CONFIG`.
- Tests liefen mit `xvfb-run -a` (`review/tools/check.sh`). Java 8 für venus-Build: Temurin `jdk8u514-b01` unter `~/.jdks/`, Gradle 4.9.
- Worktrees haben `node_modules` und `.vscode-test` als Symlinks auf den Haupt-Checkout und eine Kopie von `src/runtime/venus/build`.
