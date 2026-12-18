---

description: "Task list for the home page and chalkboard redesign"
---

# Tasks: Home Page and Distinctive Visual Identity

**Input**: Design documents from `specs/001-home-page-redesign/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-contract.md,
contracts/copy-deck.md, quickstart.md

**Tests**: The spec asks for no new test suites. Existing Vitest suites MUST keep passing
(constitution IV, spec SC-003); the only test edits are expected-message strings changed by the copy
rewrite (T027). Screen, camera and visual behaviour are validated manually with quickstart.md.

**Organization**: Tasks are grouped by user story. US1 and US3 are both P1. US3 (nothing breaks) is
verified right after US1 lands, before the P2 restyle and copy rewrite.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

## Path Conventions

Single static web app at the repository root: `index.html`, `public/`, `src/`, `tests/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Branch, baseline numbers and font assets

- [ ] T001 Create branch `001-home-page-redesign` from `main`, then record the baseline Pose FPS and Inference ms for an air-squat set on laptop and phone (quickstart.md "Prerequisites") in specs/001-home-page-redesign/baseline.md
- [X] T002 [P] Add self-hosted fonts to public/fonts/: Barlow Condensed 600 and 800, Barlow 400 and 600, Latin-subset WOFF2, named `barlow-condensed-600.woff2`, `barlow-condensed-800.woff2`, `barlow-400.woff2`, `barlow-600.woff2`, plus the SIL `OFL.txt`; check that the Barlow Condensed subset keeps the `tnum` feature (research.md R5)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Design tokens that the home page (US1) and the restyle (US2) both use

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 In src/style.css, add `@font-face` rules for the four files in public/fonts/ (`font-display: swap`) and the `:root` tokens from data-model.md "Visual identity" with values from research.md R4 (`--board`, `--slab`, `--ledge`, `--chalk`, `--dust`, `--orange`, `--yellow`, `--red`, `--green`, `--font-display`, `--font-body`, `--radius`, `--border`, `--chalk-dust`); point the old variables at them (`--bg: var(--board)`, `--panel: var(--slab)`, `--text: var(--chalk)`, `--muted: var(--dust)`, `--accent: var(--orange)`, `--warn: var(--yellow)`, `--bad: var(--red)`) so existing rules keep working; keep the global `[hidden]` rule

**Checkpoint**: The app runs exactly as before, with the new palette and fonts available

---

## Phase 3: User Story 1 - Land on a home page before the camera (Priority: P1) 🎯 MVP

**Goal**: A home page loads first and asks for nothing; one tap starts training with the camera;
Home returns and turns the camera off.

**Independent Test**: quickstart.md §2 (home page), §3 (leaving mid-workout) and §4 (errors and edge
cases) all pass.

### Implementation for User Story 1

- [X] T004 [US1] In index.html, add `<section id="home">` before `<main id="app">` with the home content from contracts/copy-deck.md "Home page (new)" (wordmark, headline, sub-line, `#home-start` button, privacy line, movement list, modes, setup steps, `#home-unsupported` paragraph with `hidden`); give `<main id="app">` the `hidden` attribute; ids per contracts/ui-contract.md "Added"
- [X] T005 [US1] In index.html, turn the training overlay into a status overlay: remove the `<h1>` from `#start-screen`, relabel `#start-btn` "Retry" (keep its id), add a Home link button in the overlay, add a panel header in `#panel` with `#home-btn` ("← Home"), and add `<dialog id="leave-dialog">` with "End the workout?", `#leave-confirm` ("End workout") and `#leave-cancel` ("Keep going") per contracts/ui-contract.md and contracts/copy-deck.md "Training screen"
- [X] T006 [US1] In src/main.ts, add the screen controller for data-model.md `Screen.screen` (`'home' | 'training'`, `'home'` on every load, never persisted): `showHome()` and `showTraining()` toggle `hidden` on `#home` and `#app` so exactly one is visible; `showHome()` also closes the summary dialog
- [X] T007 [US1] In src/main.ts, add `stopCamera()` and the data-model.md `Screen.paused` flag: stop all stream tracks, set `video.srcObject = null` and `stream = null`, clear the overlay canvas, set `paused = true` and `loopRunning = false`; make `onFrame()` return without rescheduling while `paused`; make `ensureStarted()` clear `paused` and restart the loop; keep `detector` loaded (research.md R3)
- [X] T008 [US1] In src/main.ts, wire `#home-start`: if `!window.isSecureContext || !navigator.mediaDevices?.getUserMedia`, show `#home-unsupported` and stay home; otherwise `showTraining()`, `history.pushState({ screen: 'training' }, '')`, then `ensureStarted()` in the same click handler and `speak('Ready')` on success (research.md R1–R2, ui-contract.md "Behaviour")
- [X] T009 [US1] In src/main.ts, add the leave flow for `#home-btn`, the overlay Home button and `popstate`: if no workout is running or counting down, `stopCamera()` then `showHome()`; otherwise open `#leave-dialog`, where `#leave-confirm` stops the workout through the same path as the Stop button then leaves, and `#leave-cancel` closes the dialog and re-pushes the history state when the trigger was `popstate`, without stacking extra entries (data-model.md "Transitions")
- [X] T010 [US1] In src/main.ts, update the `ensureStarted()` status and error texts to the copy-deck "Status" rows ("Camera on…", "Warming up…", "No camera access. Allow it, then retry.", "Camera failed: {message}") and make sure the overlay with Retry and Home is visible on error
- [X] T011 [P] [US1] In src/style.css, style `#home` with the chalkboard tokens: wordmark and headings in `--font-display`, movement list as a ruled whiteboard, `--chalk-dust` texture behind it, orange primary `#home-start` with `--board` text, no horizontal scroll and the start button visible without scrolling at 360×640 portrait and landscape; style the panel header, the overlay's Retry/Home buttons and `#leave-dialog` (square edges, no shadow)

**Checkpoint**: US1 works end to end; quickstart.md §2–4 pass on laptop and phone

---

## Phase 4: User Story 3 - Existing training works unchanged (Priority: P1)

**Goal**: Prove that adding the home page broke nothing.

**Independent Test**: `npm test` and `npm run build` pass, and the quickstart.md §5 regression
checklist passes.

### Implementation for User Story 3

- [X] T012 [US3] Check that every id under "Preserved" in contracts/ui-contract.md still exists in index.html with the same element type, along with `playsinline muted` on `#video`, `role="radiogroup"` on the picker and the `#mode-select` / `#wod-type` option values; fix any drift in index.html
- [X] T013 [US3] Run `npm test` and `npm run build` and fix any failure in src/main.ts or index.html without touching `config` values, `measure()` logic or src/core/repCounter.ts
- [ ] T014 [US3] Walk the quickstart.md §5 regression checklist on laptop (`npm run dev`) and phone (`npm run dev:phone`), then compare FPS and inference against specs/001-home-page-redesign/baseline.md (quickstart.md §7, pass = within 10%); log results in specs/001-home-page-redesign/baseline.md

**Checkpoint**: MVP (US1 + US3) is shippable: home page live, training unchanged

---

## Phase 5: User Story 2 - A look and voice of its own (Priority: P2)

**Goal**: Gym-chalkboard visuals and coach-voice copy on every screen.

**Independent Test**: quickstart.md §6 passes, with before/after screenshots of home, training and
summary showing none of the patterns forbidden in contracts/ui-contract.md "Visual contract".

### Visual identity for User Story 2

- [X] T015 [US2] In src/style.css, restyle the training screen: panel with `--chalk-dust` texture (never over `#stage`), buttons, picker (active = `--orange` fill, `--board` text), fields, select, textarea, controls and debug list with `--radius`, `--border`, no shadows; `#count`, `.clock`, `.countdown` and `.phase` in `--font-display` with `tabular-nums`, `#count` at least `clamp(6rem, 18vw, 11rem)`; feedback in `--red`, never on `--ledge` at body size
- [X] T016 [US2] In src/style.css, restyle the summary dialog: tiles, chart bars and peak label, tooltip, insights list and table with the same tokens; headings in `--font-display`
- [X] T017 [US2] In src/style.css, add a 2 px `--orange` `:focus-visible` outline for every interactive element and a `prefers-reduced-motion: reduce` block that turns off all transitions and animations; remove any remaining `gradient` (except `--chalk-dust`), `backdrop-filter`, `box-shadow` and `border-radius` above 2 px
- [X] T018 [P] [US2] In src/main.ts `drawSkeletons()`, switch the skeleton colours to the palette: tracked athlete `#7bd88f` when up and `#f2c94c` when down, other people a translucent `#a8a399`, joints `#ece8df` (research.md R4); keep them as constants, with no per-frame allocation
- [X] T019 [P] [US2] Redraw public/favicon.svg in the new identity: orange mark on `--board`, square edges

### Copy rewrite for User Story 2

- [X] T020 [P] [US2] In index.html, apply contracts/copy-deck.md to all static text: `<title>`, mode options, field labels, the workout button's initial label, control labels, the Crowd mode tooltip, summary title "The board", "Coach's notes", "Show as table"
- [X] T021 [US2] In src/main.ts, apply contracts/copy-deck.md to all dynamic text: auto setup hint, "Auto" / "Auto: {name}" picker label, "READING…", "Step into frame", "Tap your athlete", workout button labels ("Start the clock" / "Stop" / "Go again"), finish and WOD finish messages, "Next: …" / "Last one"; spoken cues reuse the same strings
- [X] T022 [P] [US2] In src/ui/summaryView.ts, check every label and aria-label against contracts/copy-deck.md "Summary dialog" and change only those it lists
- [X] T023 [P] [US2] In src/core/exercises/squat.ts, pushup.ts, situp.ts, pullup.ts, lunge.ts, jumpingJack.ts, kbSwing.ts, wallBall.ts and burpee.ts, change only the `setupHint`, `hint`, `partialReason` and `topReason` strings to contracts/copy-deck.md "Movement hints and no-rep reasons"; do not touch `name`, `startLabel`, `config` numbers or `measure()` logic
- [X] T024 [P] [US2] In src/core/analysis.ts, rewrite the insight strings to contracts/copy-deck.md "Insights", keeping the same conditions and numbers
- [X] T025 [P] [US2] In src/core/wod.ts, rewrite the parser error strings to contracts/copy-deck.md "WOD parser errors", keeping the same validation
- [X] T026 [US2] Review every live cue (hints, no-rep reasons, phase labels, spoken cues) and confirm each is 6 words or fewer (spec FR-012); fix any that aren't in its source file
- [X] T027 [US2] Update only the expected message strings in tests/analysis.test.ts, tests/exercises.test.ts, tests/movements.test.ts and tests/wod.test.ts to match T023–T025, then run `npm test`; no logic assertion may change

**Checkpoint**: All three stories work together; quickstart.md §6 passes

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Docs, final audits and the app name

- [X] T028 [P] Update README.md: new name, the home-page flow (Start training, Home), the chalkboard look, and the tips rewritten in the new voice
- [X] T029 [P] Update AGENTS.md: add `public/fonts/` and the home screen to "Layout", mention the screen controller and `stopCamera()` in `main.ts`, and add a gotcha that the camera is fully stopped on the home screen and the model is kept loaded
- [X] T030 Run the visual and accessibility audit in quickstart.md §6 (axe or Lighthouse on home and training, keyboard-only pass, forbidden-pattern grep of src/style.css) and fix findings in src/style.css or index.html
- [ ] T031 Run the full quickstart.md §1–7 plus `npm test` and `npm run build` on the final build and record results in specs/001-home-page-redesign/baseline.md
- [X] T032 Confirm the app name with the user. The user approved Chalkline as used in index.html, public/favicon.svg, README.md and specs/001-home-page-redesign/contracts/copy-deck.md.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none; T001 first, T002 any time in Phase 1
- **Foundational (Phase 2)**: T003 needs T002 (font files) and blocks all stories
- **US1 (Phase 3)**: needs T003
- **US3 (Phase 4)**: needs US1 complete (it verifies US1 didn't break training)
- **US2 (Phase 5)**: needs T003; can start in parallel with US1, but T020 and T021 touch the same files as T004–T010, so run them after US1 unless one person owns each file
- **Polish (Phase 6)**: needs all stories

### Within each story

- US1: T004 → T005 (same file) → T006 → T007 → T008 → T009 → T010 (all src/main.ts, in order); T011 in parallel with T006–T010
- US3: T012 → T013 → T014
- US2: T015 → T016 → T017 (same file); T018, T019, T020, T022, T023, T024 and T025 in parallel; T021 after T018 (both in src/main.ts); T026 after T020–T025; T027 after T023–T025

### Parallel Opportunities

- T002 alongside T001
- T011 alongside the src/main.ts chain T006–T010
- In US2: T018 (main.ts), T019 (favicon), T020 (index.html), T022 (summaryView.ts), T023 (exercises), T024 (analysis.ts) and T025 (wod.ts) all touch different files
- T028 and T029 in Polish

---

## Parallel Example: User Story 2

```bash
# After T017, launch together:
Task: "Switch skeleton colours in src/main.ts drawSkeletons()"           # T018
Task: "Redraw public/favicon.svg"                                        # T019
Task: "Apply copy deck to static text in index.html"                     # T020
Task: "Check summary labels in src/ui/summaryView.ts"                    # T022
Task: "Rewrite hint/reason strings in src/core/exercises/*.ts"          # T023
Task: "Rewrite insight strings in src/core/analysis.ts"                 # T024
Task: "Rewrite parser errors in src/core/wod.ts"                         # T025
```

## Parallel Example: User Story 1

```bash
Task: "Wire screen controller, stopCamera, home-start, leave flow in src/main.ts"   # T006–T010, in order
Task: "Style #home, panel header, overlay and #leave-dialog in src/style.css"        # T011
```

---

## Implementation Strategy

### MVP First (US1 + US3)

1. Phase 1 Setup → Phase 2 tokens
2. Phase 3 (US1): home page and camera lifecycle
3. Phase 4 (US3): regression and FPS check
4. **STOP and VALIDATE**: the home page works and training is unchanged. This can ship before
   the full restyle.

### Incremental Delivery

1. Setup + Foundational → palette and fonts available, app unchanged
2. US1 → home page live → validate (quickstart §2–4)
3. US3 → regression proven → MVP
4. US2 → chalkboard look and coach voice → validate (quickstart §6)
5. Polish → docs, audits, final name

### Commits

Commit after each checkpoint. Before each commit, `npm test` and `npm run build` must pass
(constitution, Development Workflow).

---

## Notes

- [P] tasks touch different files and have no dependency on incomplete tasks
- Never change thresholds, gates or counter logic in this feature (spec FR-008)
- Keep the per-frame path (`processFrame`) free of new allocations (constitution V)

---

## Phase 7: Convergence

- [ ] T033 In src/main.ts `startTrainingCamera()`, show a clear message when the device has no usable camera (`NotFoundError` or `OverconstrainedError`), for example "No camera found.", instead of the generic "Camera failed: {message}"; add that row to the "Training screen" status rows in specs/001-home-page-redesign/contracts/copy-deck.md per spec Edge Cases "device has no camera" (partial)
- [ ] T034 In AGENTS.md "Performance constraints", rename "Several people in view" to "Crowd mode" to match index.html and README.md per FR-011 / T029 (partial)
- [ ] T035 Decide whether the Codex integration (`.agents/skills/`, `.specify/integrations/codex.manifest.json`, the `codex` entry in `.specify/integration.json`) and the new `.gitignore` entries (`build/`, `.env*`) belong in this feature; if not, keep them out of the feature commit and commit them separately per plan "Project Structure" scope (unrequested)
