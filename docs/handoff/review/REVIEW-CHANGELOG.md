# Review-Changelog vscode-riscv-venus

Lokaler Changelog mit Screenshots, nur für David. `review/` steht in `.git/info/exclude` und kommt nicht in PR-Branches.

Screenshots werden automatisch erzeugt mit `node review/tools/shoot.js <dark|light> <prefix>`
(startet VS Code 1.151.1 aus `.vscode-test/` mit der Dev-Extension, führt `review/test-programs/all-views.s` aus, pausiert in der Endlosschleife und fotografiert jede View per Playwright/CDP).
Voraussetzung: `npm run webpack` vorher ausführen, denn die Extension lädt `dist/extension.js`, nicht `out/`.

---

## Phase 0 – Ausgangslage und Backlog-Verifikation

- **Branch:** `main` @ `a5305db` (kein eigener Branch, nur Bestandsaufnahme)
- **Datum:** 2026-12-21
- **Status:** wartet auf Review

### Umgebung

| Was | Stand |
|---|---|
| Superpowers-Plugin | installiert, kein Scan nötig |
| Node | v22.23.4 |
| Java 8 | Temurin `jdk8u514-b01` user-lokal in `~/.jdks/jdk8u514-b01` (System-Java ist 25) |
| venus-Build | `JAVA_HOME=~/.jdks/jdk8u514-b01 npx grunt buildvenus` → BUILD SUCCESSFUL |
| `npm run compile` | Exit 2: `TS1487` in `src/runtime/venus/src/main/frontend/scripts/fernetBrowser.js` (siehe Neue Befunde). JS wird trotzdem emittiert. |
| `npm run eslint` | läuft |
| Tests | `node ./out/test/runTest.js` auf echtem Display (`DISPLAY=:0`): **5 passing** |
| xvfb-run | **fehlt** (`xorg-x11-server-Xvfb` nicht installiert, braucht `sudo dnf install`). Tests und Screenshots laufen ersatzweise sichtbar auf dem Desktop. |

### Backlog gegen `main` verifiziert

Alle Punkte aus Phase 1–7 sind auf `main` noch offen. Abweichungen zur Analyse:

- **1.9 Venus-Options-Tree:** Die Tree-Einträge haben gar kein Icon. `three-bars.svg` hängt nur an den Command-Definitionen in `package.json` (wirkt nur in `view/title`).
- **4.4 Layout:** Die Views landen nicht alle als Tabs in einer Spalte. LED Matrix, Robot und 7-Segment teilen sich eine Gruppe, Memory bekommt eine eigene. Trotzdem sieht man LED/Robot/7-Segment nie gleichzeitig.
- **6.3 Syntax-Highlighting:** Upstream-PR **#119** „Replace `RISC-V Support` with `RISC-V` extension" ist offen und betrifft dasselbe Thema.
- **Issues:** #103, #107 und #84 sind upstream alle noch `OPEN`.

### Neue Befunde (nicht im Backlog)

1. **CI auf `main` ist rot** seit dem Dependabot-Merge #144 (TypeScript 5.9). `tsc -p ./src` hat `allowJs` und prüft deshalb `fernetBrowser.js` aus dem Submodul → `TS1487: Octal escape sequences are not allowed`. Letzter grüner Lauf: `ba9c23b`. Gehört als erster Quick-Win vor alle anderen, sonst ist jeder PR rot.
2. **Fehler im Extension-Host beim Start** (vorbestehend):
   - `ClassCastException: Illegal cast` in `Driver.loadAll` (aus `Driver.initTimeout`)
   - `TypeError: Cannot read properties of undefined (reading 'document')` in `src/assemblyView.ts` (`onDidChangeActiveTextEditor`, `this._editor` ist `undefined`)
3. **`dist/` veraltet nach `npm run compile`:** `package.json` → `"main": "./dist/extension.js"` (webpack). Die im Auftrag genannte Build-Kette `npx grunt buildvenus && npm run compile` reicht nicht für einen manuellen Test, es braucht `npm run webpack` (F5 im Repo nutzt `compileAll`, das ist korrekt).
4. **Memory-View** zeigt im Startzustand Adressen `0x0`–`0x18`, darüber nur `----------`-Zeilen (negative Adressen werden als Strich dargestellt).

### Vorher-Screenshots

Testprogramm: `review/test-programs/all-views.s` (LED-Logo, Roboter-Gesicht, 7-Segment, Terminal-Ausgabe, Werte auf dem Stack, dann Endlosschleife).

| View | Dark | Light |
|---|---|---|
| Gesamtlayout + Venus Options | ![](screenshots/phase0-before-layout-dark.png) | ![](screenshots/phase0-before-layout-light.png) |
| LED-Matrix | ![](screenshots/phase0-before-ledmatrix-dark.png) | ![](screenshots/phase0-before-ledmatrix-light.png) |
| Robot | ![](screenshots/phase0-before-robot-dark.png) | ![](screenshots/phase0-before-robot-light.png) |
| 7-Segment | ![](screenshots/phase0-before-sevenseg-dark.png) | ![](screenshots/phase0-before-sevenseg-light.png) |
| Memory | ![](screenshots/phase0-before-memory-dark.png) | ![](screenshots/phase0-before-memory-light.png) |
| Terminal | ![](screenshots/phase0-before-terminal-dark.png) | ![](screenshots/phase0-before-terminal-light.png) |

Auffällig schon jetzt: ausgeschaltete LEDs sind reines Schwarz (im Dark Theme kein Raster sichtbar), Memory-View ignoriert das Theme (weiße Controls), „Views" im Options-Tree zugeklappt, „Terminal" fehlt dort.

### Selbst prüfen

1. `git checkout main && git submodule update --init --recursive`
2. `JAVA_HOME=~/.jdks/jdk8u514-b01 npx grunt buildvenus && npm run webpack`
3. Im Repo F5 („Run Extension"), im Dev-Host den Ordner `review/test-programs` öffnen, Launch-Config „All views" starten, Continue, nach 2 s Pause.
4. Vergleichen mit den Screenshots oben.

---

## Phase 1.1–1.9 – Quick Wins

- **Branches:** neun einzelne Branches von `main` @ `d39b3c7`, je ein Commit, alle auf `fork` gepusht (PRs erst ganz am Ende)
- **Datum:** 2026-12-21
- **Status:** Abschluss-Review „With fixes“, Fixes eingearbeitet, wartet auf Abnahme

| # | Branch | Commit | CHANGELOG-Zeile |
|---|---|---|---|
| 1.1 | `fix/activation-glob` | `dc3efc6` | Fix activation for workspaces containing only .S files |
| 1.2 | `chore/remove-appveyor` | `26ea41e` | Remove unused AppVeyor configuration |
| 1.3 | `chore/gitignore-package-lock` | `7da6f1c` | Stop ignoring the committed package-lock.json |
| 1.4 | `ci/lint-test-matrix` | `7c9f764` | CI: run lint and tests on Linux and Windows, cache npm and Gradle |
| 1.5 | `docs/changelog-1.9.3` | `8ffdd45` | `## 1.9.3`: Publish to Open VSX via trusted publishing |
| 1.6 | `chore/vscodeignore` | `c99cb36` | Ship ThirdPartyNotices.txt in the extension package |
| 1.7 | `fix/set-variable-format` | `bd709b6` | Set Variable Format: ignore cancel, work without an open folder |
| 1.8 | `chore/command-category` | `7eb753e` | Group commands under the Venus category, remove template "Activate Extension" command |
| 1.9 | `feat/options-tree` | `e2353f3` | Venus Options: add Terminal, icons, expand Views by default |

### Prüfung

- Standard-Check je Branch: eslint 0 Fehler, keine neuen Warnungen; webpack „compiled with 2 warnings“ (wie `main`); Tests grün (1.9: 7 passing mit 2 neuen Tests).
- **CI auf dem Fork** (`ci/lint-test-matrix`, Run 50882290973): ubuntu und windows grün – Lint, Build, Test, Package. Der in Phase 0 gemeldete TS1487 bricht die CI also nicht mehr; der geplante PR-Hinweis „Build bleibt rot“ entfällt.

### Abschluss-Review und Fixes

- 1.5: Zeile „Take the release version from the git tag“ entfernt – `6ec2c20` ist erst in `v1.10.0-rc*`, nicht in `v1.9.3` (Planfehler).
- 1.4: Lint läuft jetzt direkt nach `npm ci`, vor Java und Build (schneller Fehler).
- 1.9: Semikolon an der neuen Terminal-Zeile (sonst +1 Lint-Warnung).
- Geparkt als Follow-up: unquoted eslint-Glob `./src/**/*.ts` (Linux-`sh` ohne globstar lintet weniger Dateien); `engines.vscode` ≥ 1.74, um `activationEvents` weiter aufzuräumen.

### Manuell zu prüfen (deine Abnahme)

- 1.1: Workspace nur mit `.S`-Dateien → Extension aktiviert (Extension Development Host).
- 1.7: Esc im Quick Pick ändert nichts, keine Meldung; einzelne Datei ohne Ordner → schreibt in User-Settings, kein Fehler.
- 1.8: Command Palette zeigt weiter „Venus: Open Memory“ usw.
- 1.6: `.vsix` enthält `dist/extension.js`, Webview-Assets und `images/`.
- 1.9: Icon `hubot` statt `robot` (Codicon in `^1.63` nicht sicher verifiziert).

### Screenshots

| Was | Dark | Light |
|---|---|---|
| 1.8 Command Palette | ![](screenshots/phase1-command-category-after-dark.png) | ![](screenshots/phase1-command-category-after-light.png) |
| 1.9 Venus Options | ![](screenshots/phase1-options-tree-after-layout-dark.png) | ![](screenshots/phase1-options-tree-after-layout-light.png) |

---

## Phase 1.10 – Triage-Vorschlag #103 „Breakpoint on Labels"

- **Branch:** keiner (nur Text)
- **Datum:** 2026-12-21
- **Status:** wartet auf Review

Issue #103 (wallento, 2023-01-10): „Breakpoints on labels should point to the next assembly line". Commit `076691b` (2023-11-23, „Implemented stopping on label breakpoint") kam danach, CHANGELOG 1.7.3: „Debugger now also uses breakpoints on labels". Keine Kommentare im Issue.

Vorschlag zum Posten (nicht gepostet):

> This looks resolved by 076691b ("Implemented stopping on label breakpoint", released in 1.7.3): a breakpoint set on a label line now stops at the next instruction. Can this be closed, or is there a remaining case (e.g. a label followed by a directive or an empty line)?

Selbst prüfen vor dem Posten: In `review/test-programs/all-views.s` einen Breakpoint auf Zeile `led_outer:` setzen, Launch „All views", Continue → Stopp muss auf `li s1, 0` erfolgen.

---

## Phase 2.1 – View-Updates drosseln (#107)

- **Branch:** `fix/view-update-throttle` von `main` @ `d39b3c7`, 5 Commits, HEAD `c915e8c`
- **Datum:** 2026-12-21
- **Status:** Abschluss-Review „With fixes“, Fixes eingearbeitet, wartet auf Abnahme

### Was sich ändert

- Neuer Helper `src/throttledUpdate.ts`: sammelt Updates, sendet höchstens alle 16 ms einmal; `flush()` sendet sofort.
- LED-Matrix, 7-Segment und Robot schicken bei `ecall` nicht mehr jedes Mal den ganzen Zustand, sondern planen ein Update ein.
- LED-Farben als gepackte `0xRRGGBB`-Zahlen; die Webview setzt nur LEDs neu, deren Farbe sich geändert hat.
- Bei jedem Stopp (Entry, Step, Breakpoint, Ende) wird sofort geflusht, damit der Endzustand nie veraltet ist. Reset schickt den leeren Zustand sofort.
- Nebenbei: `setLed` prüfte x nicht gegen die Breite – ein zu großes x landete in der nächsten Zeile. Jetzt ignoriert.
- 0x122 (Button lesen) bleibt synchron, Rückgabewerte unverändert.

### Messung

`review/test-programs/led-stress.s`: 32×32-Matrix, 100 Durchläufe = 102 400 LED-`ecall`s, LED-Matrix-View offen. `review/tools/measure.js` (via `@vscode/test-electron`, VS Code 1.151.1 unter xvfb auf dem Pi) misst von `startDebugging` bis Session-Ende, je 3 Läufe.

| | Lauf 1 | Lauf 2 | Lauf 3 | Median |
|---|---|---|---|---|
| vorher (`main`) | 405,0 s | 401,0 s | 406,5 s | **405,0 s** |
| nachher (Branch) | 286,7 s | 286,6 s | 283,5 s | **286,6 s** |

≈ −29 %. Der Rest ist vermutlich Interpreter/ecall-Overhead (Phase 2.2). Ob VS Code während des Laufs jetzt bedienbar bleibt, ist **nicht** gemessen – deshalb lautet die CHANGELOG-Zeile „reduce UI freezes“ statt „Fix freeze“.

### Prüfung

- Standard-Check: 20 passing (15 neue Tests), eslint 0 Fehler / 202 Warnungen (vorher 212), webpack wie `main`.
- Review je Task + Abschluss-Review (opus): Reset schickte anfangs nichts (behoben in `2087987`); CHANGELOG-Formulierung entschärft; toter `setLedRow`-Handler im Robot entfernt.

### Manuell zu prüfen (deine Abnahme)

- `all-views.s` debuggen, über einen einzelnen LED-`ecall` steppen → LED ändert sich sofort.
- `led-stress.s` laufen lassen (Launch „LED stress“) → bleibt VS Code bedienbar? Davon hängt ab, ob der PR „Fixes #107“ oder „Refs #107“ sagt.
- ~~`Claude-Session:`-Zeile~~ – auf deinen Wunsch aus allen Commits entfernt (Phase 1 + 2.1), Branches neu gepusht.

### PR-Entwurf (nicht geöffnet)

**Titel:** Throttle LED matrix, 7-segment and robot view updates (#107)

> Programs that write the LED matrix in a loop posted the full matrix state to the webview on every `ecall`, and the webview repainted every LED. This coalesces view updates to at most one per 16 ms per view and flushes immediately whenever execution stops (entry, step, breakpoint, end), so the final state is never stale.
>
> - New `ThrottledUpdate` helper (schedule / flush / dispose)
> - LED colors are sent as packed `0xRRGGBB` numbers; the webview only touches LEDs whose color changed
> - 7-segment and robot views use the same throttle; `0x122` button reads stay synchronous
> - Fixes an out-of-range `x` in `setLed` wrapping into the next row
>
> Measured on a 32×32 matrix written 100 times (102,400 ecalls), LED view open: 405 s → 287 s (median of 3).
>
> Refs #107

### Screenshots (nachher, LED-Logo identisch zu Phase 0)

| View | Dark | Light |
|---|---|---|
| Gesamtlayout | ![](screenshots/phase2-throttle-after-layout-dark.png) | ![](screenshots/phase2-throttle-after-layout-light.png) |
| LED-Matrix | ![](screenshots/phase2-throttle-after-ledmatrix-dark.png) | ![](screenshots/phase2-throttle-after-ledmatrix-light.png) |
| Robot | ![](screenshots/phase2-throttle-after-robot-dark.png) | ![](screenshots/phase2-throttle-after-robot-light.png) |
| 7-Segment | ![](screenshots/phase2-throttle-after-sevenseg-dark.png) | ![](screenshots/phase2-throttle-after-sevenseg-light.png) |

---

## Phase 2.2 – Run-Loop: Issue-Entwurf an den Maintainer

- **Branch:** keiner (laut Backlog erst Issue, dann bauen)
- **Datum:** 2026-12-21
- **Status:** wartet auf Review

### Befund

`src/venusRuntime.ts` `runStart()`: 100 Instruktionen (`_timeoutCycles`), dann `setTimeout(…, 10)` (`_timeoutTime`). Obergrenze damit ~10 000 Instr./s. Upstream gibt es dazu kein Issue (Suche nach speed/slow/performance: nur #107).

**Messung auf `main` (`d39b3c7`), Raspberry Pi, VS Code 1.151.1 unter xvfb:** `review/test-programs/loop-stress.s` – 100 000 × `addi`/`bne` ≈ 200 000 Instruktionen, keine ecalls, keine Views. Launch „Loop stress“, gemessen mit `MEASURE_CONFIG='Loop stress' node review/tools/measure.js` (Start Debugging bis Session-Ende).

| Lauf 1 | Lauf 2 | Lauf 3 | Median |
|---|---|---|---|
| 88,8 s | 87,2 s | 87,2 s | **87,2 s ≈ 2 300 Instr./s** |

Davon sind nur ~20 s (2 000 Pausen × 10 ms) reines Warten im Timer. Der Rest (~0,33 ms pro Instruktion) ist Arbeit pro Schritt. Verdacht (nicht profiliert): `updateStack()` ruft bei **jedem** Schritt `driver.getCurrentInstruction()` auf, das die Instruktion zu einem String disassembliert, und testet sie per Regex (neues `RegExp` pro Schritt).

**Folgerung:** Ein Zeitbudget statt fester 100 Instruktionen bringt auf dem Pi höchstens ~25 %. Mehr bringt vermutlich, den Call-Stack nur bei Sprüngen (`jal`/`jalr`) statt bei jedem Schritt zu pflegen. **Beides** macht Busy-Wait-Animationen schneller – deshalb Setting mit Default = heutiges Verhalten, wie im Backlog gefordert.

### Issue-Entwurf (nicht gepostet)

**Title:** Execution speed is capped at ~10k instructions/s (run loop timer + per-step overhead)

> When running a program (Continue), `VenusRuntime.runStart()` executes 100 instructions and then yields with `setTimeout(…, 10)`. That caps execution at roughly 10,000 instructions per second, and in practice it is lower: on a Raspberry Pi, a plain loop of ~200,000 instructions (no ecalls, no views open) takes about 87 s, i.e. ~2,300 instructions/s. Only ~20 s of that is the timer; the rest appears to be per-step work in `updateStack()`, which disassembles the current instruction to a string and runs a regex on every single step.
>
> Programs that loop for a while (e.g. LED animations, see #107) therefore run noticeably slow.
>
> **Proposal** (happy to send PRs, one topic each):
> 1. Replace the fixed 100-instruction chunk with a time budget (run for ~8 ms, then yield with `setImmediate`), so the event loop stays responsive while the simulator uses most of the time.
> 2. Only maintain the call stack on jumps (`jal`/`jalr`) instead of disassembling every instruction.
>
> **Compatibility concern:** both changes make existing exercise programs faster, including busy-wait delay loops that students tuned to the current speed. To avoid changing behaviour silently, I would add a setting such as `riscv-venus.maxInstructionsPerSecond` whose default keeps today's pacing, and only lift the cap when the user opts in. Would you prefer that, or is a faster default acceptable for your courses?
>
> Measured with VS Code 1.151.1, extension at d39b3c7.

### Offene Fragen an dich

1. Issue so posten (du oder ich, nach deinem Okay)?
2. Punkt 2 (Call-Stack nur bei Sprüngen) mit in dasselbe Issue oder getrennt?
