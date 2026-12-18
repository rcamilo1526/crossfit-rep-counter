# Implementation Plan: Home Page and Distinctive Visual Identity

**Branch**: `001-home-page-redesign` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-home-page-redesign/spec.md`

## Summary

Add a home screen that loads first and asks for nothing, and move camera start to its single
"Start training" tap. Training keeps today's behaviour, gains a Home button that stops the camera
(with a confirm during a workout), and the old start overlay becomes a status/retry overlay.
Restyle everything in a gym-chalkboard identity (charcoal greys, chalk text, one safety-orange
accent, self-hosted Barlow Condensed/Barlow, hard edges) and rewrite all copy in a short coach voice
under the working name "Chalkline". No rep-counting logic or thresholds change.

## Technical Context

**Language/Version**: TypeScript ~6.0 (`erasableSyntaxOnly`), ES2023 target

**Primary Dependencies**: Vite 8, `@mediapipe/tasks-vision` (unchanged); no new npm dependencies.
Two self-hosted OFL font families (WOFF2 files, not packages)

**Storage**: None added. Existing `localStorage` settings (`loadSetting`/`saveSetting`) unchanged

**Testing**: Vitest (`npm test`) for core; manual validation in [quickstart.md](./quickstart.md) for
screens, camera lifecycle, visuals and accessibility

**Target Platform**: Modern desktop and mobile browsers (Chrome, Safari incl. iOS, Firefox), secure
context for camera

**Project Type**: Static single-page web app, no backend

**Performance Goals**: Training FPS and inference within 10% of today (≥ 20 FPS laptop, ≥ 15 FPS
phone); home page interactive without loading the model

**Constraints**: All assets same-origin; WCAG 2.1 AA contrast; live cues ≤ 6 words; camera starts
only from a user tap; home on every load

**Scale/Scope**: 2 screens + 2 dialogs; ~1 HTML file, 1 stylesheet, `main.ts` wiring, ~80 strings

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Pre-design | Post-design |
|---|---|---|---|
| I. On-Device Privacy | Home adds no network calls; fonts self-hosted in `public/fonts/`; no analytics | Pass | Pass (R5 rejects Google Fonts) |
| II. Pure, Testable Core | No DOM in `src/core/`; screen logic lives in `main.ts`; exercises stay data-only | Pass | Pass (only string fields edited in core) |
| III. Explainable Geometry | Metrics, gates, thresholds, `RepCounter` untouched | Pass | Pass |
| IV. Tested Counting Logic | Existing suites must pass; only expected strings updated, no logic assertions changed; `npm test` + `npm run build` gate | Pass | Pass (R7 lists affected tests) |
| V. Real-Time Budget | No texture/blur/animation over video; per-frame path unchanged except a `paused` check; camera fully stopped on home | Pass | Pass (R8; SC-004 measured in quickstart §7) |
| VI. Simplicity | No router/framework/dependency; `hidden` toggle + `history.pushState`; no copy module | Pass | Pass (R1, R7) |
| Platform constraints | `playsinline muted` kept; camera/audio from user gesture; `[hidden]` rule kept; CSS-only mirroring | Pass | Pass (ui-contract "Preserved") |
| Licence | Barlow fonts are SIL OFL 1.1, compatible with MIT; ship `OFL.txt` | Pass | Pass |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-home-page-redesign/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R8
├── data-model.md        # Phase 1: screen state, design tokens, copy set
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── ui-contract.md   # Preserved/added DOM ids, screen behaviour, visual rules
│   └── copy-deck.md     # Every user-facing string, old → new
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
index.html                    # + #home section, #home-btn, #leave-dialog; new copy; title
public/
├── favicon.svg               # redrawn in the new identity
└── fonts/                    # NEW: barlow-condensed-{600,800}.woff2, barlow-{400,600}.woff2, OFL.txt
src/
├── main.ts                   # screen controller (showHome/showTraining), stopCamera(), paused flag,
│                             #   popstate + leave confirm, new copy in dynamic messages, skeleton colours
├── style.css                 # rewritten: tokens, @font-face, home layout, chalkboard components
├── ui/summaryView.ts         # copy only (headings/labels per copy deck)
└── core/
    ├── analysis.ts           # insight strings only
    ├── wod.ts                # parser error strings only
    └── exercises/*.ts        # setupHint / hint / partialReason / topReason strings only
tests/
├── analysis.test.ts          # expected strings updated
├── exercises.test.ts         # expected hint updated
├── movements.test.ts         # expected hint updated (if changed)
└── wod.test.ts               # expected error text updated (if changed)
README.md, AGENTS.md          # name, screenshots/tips, layout note for public/fonts and home screen
```

**Structure Decision**: Single static web app as today. All new behaviour sits in the existing UI
layer (`index.html`, `src/main.ts`, `src/style.css`); `src/core/` only receives string edits. No new
source modules are needed.

## Implementation notes for /speckit-tasks

Suggested order, each step leaving the app working:

1. **Fonts and tokens**: add `public/fonts/`, `@font-face`, `:root` tokens (research R4–R5).
2. **Home screen + camera lifecycle** (P1): markup, `showHome/showTraining`, `stopCamera()`,
   `paused` flag in `onFrame`, history/popstate, leave dialog, unsupported check, overlay as
   status/retry.
3. **Restyle training and summary** (P2): panel, picker, fields, buttons, count, clock, dialogs,
   skeleton colours (`--green`/`--yellow` up/down, chalk for others).
4. **Copy rewrite** (P2): apply the copy deck everywhere; update the expected strings in tests.
5. **Docs**: README and AGENTS.md.
6. **Validate**: quickstart §1–7, including the FPS comparison.

Risks:

- `requestVideoFrameCallback` never fires once the stream is stopped, so the loop must restart
  through `ensureStarted()` (`loopRunning` reset in `stopCamera()`).
- `popstate` while the leave dialog is open must not stack history entries.
- The final app name is still a working name; it's isolated to the title, wordmark, favicon and
  summary header.

## Complexity Tracking

No constitution violations to justify.
