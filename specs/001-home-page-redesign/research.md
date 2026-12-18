# Research: Home Page and Distinctive Visual Identity

All Technical Context unknowns are resolved below. Each entry lists the decision, why, and what was
rejected.

## R1. How to add a second screen without a framework

- **Decision**: Keep one `index.html`. Add a `<section id="home">` next to the existing `<main id="app">`
  (renamed in copy only, the id stays) and toggle the two with the `hidden` attribute from a small
  screen controller in `src/main.ts`. Going to training calls `history.pushState({ screen: 'training' })`;
  a `popstate` listener returns home, so the phone's back gesture works.
- **Rationale**: Two screens don't justify a router or framework (Principle VI). The global
  `[hidden] { display: none !important }` rule already makes this reliable. Using history state, not
  a URL hash, keeps "home on every load" (FR-001): a reload drops the state and shows home.
- **Alternatives rejected**: a hash router (`#/train`) would reopen training on reload and request the
  camera without a tap, breaking FR-002; a second HTML page (multi-page Vite build) would reload the
  model on every visit and duplicate the shell; a UI framework adds a dependency for no gain.

## R2. Starting the camera from the home page tap

- **Decision**: The home page's primary button switches to training and calls the existing
  `ensureStarted()` inside the same click handler, then `speak()` as today. The old in-stage
  `#start-screen` stays as the loading/error overlay (status text plus a Retry button and a Home
  link); it no longer carries the app title.
- **Rationale**: iOS Safari needs a user gesture before audio and speech, and camera prompts are
  best tied to a clear action. Reusing `ensureStarted()` keeps one start path for both the home
  button and the workout button.
- **Alternatives rejected**: auto-starting the camera when training appears (no gesture on iOS,
  violates FR-002 intent); keeping a second "Start camera" tap (fails SC-002, single tap).

## R3. Stopping the camera when going home

- **Decision**: Add `stopCamera()`: stop all tracks, set `video.srcObject = null`, clear the overlay
  canvas, and set a `paused` flag that `onFrame()` checks so the frame loop stops rescheduling.
  Keep the loaded `detector` in memory so the next start skips the model load. If a workout is
  running or counting down, ask with a `<dialog>` confirm ("End the workout?") and call the same
  stop path as the Stop button before leaving.
- **Rationale**: FR-006 needs the camera light off. Keeping the model avoids a second 3–5 MB WASM/GPU
  init and makes re-entry fast. A native `<dialog>` matches the existing summary dialog and avoids
  `window.confirm`, which blocks the page.
- **Alternatives rejected**: `detector.close()` on leave (slower re-entry for no user benefit);
  `window.confirm` (blocking, unstyled, breaks the visual identity).

## R4. Visual identity: gym chalkboard

- **Decision**: Flat, hard-edged surfaces in charcoal greys with chalk-white text and one
  safety-orange accent. Square corners (radius 0–2 px), 2 px solid borders, no shadows, no gradients
  except one static chalk-dust texture (inline SVG `feTurbulence` data URI at low opacity) on the
  home page and panel backgrounds, never over the video. Headings and numbers use a condensed bold
  display face in uppercase with wide tracking; the WOD list on the home page is styled like a
  whiteboard (hand-ruled lines, chalk text).
- **Palette** (WCAG ratios computed with the WCAG 2.1 relative-luminance formula):

  | Token | Hex | Role | On `board` | On `slab` | On `ledge` |
  |---|---|---|---|---|---|
  | `--board` | #1c1e1f | page background | — | — | — |
  | `--slab` | #26292b | panel, cards, dialog | — | — | — |
  | `--ledge` | #33373a | inputs, raised buttons, borders | — | — | — |
  | `--chalk` | #ece8df | primary text | 13.7 | 12.0 | 9.8 |
  | `--dust` | #a8a399 | secondary text | 6.7 | 5.8 | 4.8 |
  | `--orange` | #ff6b1a | accent, primary button, active pick, rep flash | 5.9 | 5.1 | 4.2 (large only) |
  | `--yellow` | #f2c94c | warnings, "down" phase | 10.6 | 9.2 | 7.6 |
  | `--red` | #ff5a4e | no-rep, errors | 5.4 | 4.8 | 3.9 (large only) |
  | `--green` | #7bd88f | "up" phase on skeleton only | 9.6 | 8.4 | 6.9 |

  Text on an orange button uses `--board` (5.9:1). Orange and red text are never placed on `--ledge`
  at body size.
- **Rationale**: Matches the user's chosen direction and avoids every pattern FR-010 lists. A single
  accent keeps the screen readable mid-workout. All pairs used for body text clear 4.5:1 (SC-005).
- **Alternatives rejected**: real chalkboard photo textures (weight, noise behind small text); green
  chalkboard colour (reads as school, clashes with the green "up" state).

## R5. Typography

- **Decision**: Self-host two OFL-licensed families as Latin-subset WOFF2 files in `public/fonts/`:
  **Barlow Condensed** (600, 800) for display text, the rep count, the clock and buttons, and
  **Barlow** (400, 600) for body text. Add the OFL licence text next to them. Load with `@font-face`
  and `font-display: swap`, with `system-ui` fallbacks. Numbers use `font-variant-numeric:
  tabular-nums` so the count and clock don't jitter.
- **Rationale**: A condensed sports face is the strongest single move away from the generic look,
  and fits the huge count in a narrow panel. Self-hosting keeps all assets on our origin
  (Principle I) and adds no npm dependency (Principle VI). About 100 KB total, loaded once.
- **Alternatives rejected**: Google Fonts CDN (third-party request, violates Principle I);
  `@fontsource/*` packages (a dependency just to copy four files); Oswald (similar, but Barlow's
  matching body family keeps the system to one superfamily).
- **Verify during implementation**: that the chosen Barlow Condensed subset includes the `tnum`
  feature. If it doesn't, keep the count readable with a fixed-width container instead.

## R6. Name and voice

- **Decision**: Working name **Chalkline**, in the page title, home page header, favicon and summary
  header. Coach voice: imperative, 1–6 words for live cues, no exclamation marks except "Go!" and
  "Time!", no emoji, no "AI" or "smart" wording. Every string is listed in
  [contracts/copy-deck.md](contracts/copy-deck.md), the single reference for the rewrite.
- **Rationale**: The user chose a new name with a coach voice. Short cues are easier to read and hear
  between reps (FR-012).
- **Alternatives considered for the name** (for the user to pick from): Chalkline, No Rep, Rep Board,
  Box Count. Swapping it is one find-and-replace across `index.html`, `favicon.svg` and the copy deck.

## R7. Where strings live

- **Decision**: Edit strings in place: `index.html` for static labels, `src/main.ts` for dynamic
  messages, `src/ui/summaryView.ts` for tile labels, and the `ExerciseDef` files, `analysis.ts` and
  `wod.ts` for hints, insights and parser errors. No i18n/copy module.
- **Rationale**: English only, no translation planned (spec assumption). A copy module would add
  indirection for one language. The copy deck is the review artefact instead.
- **Impact on tests**: tests in `tests/analysis.test.ts`, `tests/exercises.test.ts`,
  `tests/movements.test.ts` and `tests/wod.test.ts` assert on message text. Only those expected
  strings change; logic assertions stay as they are (spec SC-003).

## R8. Performance

- **Decision**: The training screen keeps today's layout mechanics: no texture or blur over the video,
  no animation in the per-frame path, skeleton colours remain constants. Home-page motion is limited
  to one CSS transition on the start button and is disabled under `prefers-reduced-motion`.
- **Rationale**: Principle V and SC-004 (FPS within 10%). Fonts and texture load before the camera
  starts, so they cost nothing during tracking.
