# Quickstart: validate the home page and redesign

## Prerequisites

- `npm install` (copies MediaPipe WASM into `public/wasm`)
- A laptop with a webcam, and a phone on the same network for `dev:phone`
- Before starting, note today's numbers for comparison: run `git stash` (or check out `main`),
  `npm run dev`, start an air-squat set and write down **Pose FPS** and **Inference** from the debug
  panel. These are the baseline for SC-004.

## 1. Automated gates

```bash
npm test         # all suites pass; only expected-message strings changed (see copy deck)
npm run build    # type-check + production build pass
git diff --stat main -- src/core | grep -v exercises   # only analysis.ts and wod.ts (copy), no logic
```

Expected: both commands exit 0. In `src/core/exercises/*.ts`, diffs touch only string fields
(`setupHint`, `hint`, `partialReason`, `topReason`), never `config` numbers or `measure()` logic.

## 2. Home page (US1, FR-001–FR-005)

1. `npm run dev`, open http://localhost:5173 in a fresh private window.
   - Home page shows; the browser shows **no** camera prompt; Network panel shows no request for
     `pose_landmarker_lite.task` or `public/wasm/*`.
2. Check content against [contracts/copy-deck.md](contracts/copy-deck.md#home-page-new): headline,
   movement list, four modes, setup steps, privacy line.
3. Tap **Start training** once. The camera prompt appears; after allowing, the training screen shows
   video and the count, with no second tap. "Ready" is spoken.
4. Tap **← Home**. The camera light turns off; home shows. Tap **Start training** again: training
   resumes quickly (model not reloaded; no new `.task` request).
5. Reload while on training: home shows (FR-001).

## 3. Leaving mid-workout (FR-006)

1. Training → mode **AMRAP**, 1 min → **Start the clock**.
2. During the countdown, tap **← Home**: the "End the workout?" dialog opens. **Keep going**: still
   counting. Repeat and choose **End workout**: clock stops, camera off, home shows.
3. On a phone, repeat step 1, then use the system back gesture: same dialog.

## 4. Errors and edge cases

| Case | How | Expected |
|---|---|---|
| Permission denied | Block camera for localhost, tap Start training | Overlay: "No camera access. Allow it, then retry." with **Retry** and Home |
| Insecure context | Open `http://<lan-ip>:5173` with plain `npm run dev` on a phone | Home shows the unsupported note; no crash |
| Model still loading | Throttle network to "Slow 4G", tap Start training | Overlay shows "Warming up…" until ready |
| Small phone | DevTools 360×640 portrait and landscape | Home has no horizontal scroll; **Start training** visible without scrolling |
| Reduced motion | Emulate `prefers-reduced-motion: reduce` | No transitions on home |

## 5. Regression walk-through (US3, FR-007)

On the laptop, then on a phone via `npm run dev:phone`:

- [ ] Each of the 9 movements counts 3 clean reps and shows its no-rep cue on a partial rep.
- [ ] Auto: 2 squats lock to "Auto: Air squat".
- [ ] Free count, AMRAP, For time and the Cindy WOD run end to end; rounds and "Next:" update.
- [ ] Countdown 3-2-1-GO with beeps and voice; Voice and Skeleton toggles work.
- [ ] Flip camera works; mirroring correct on the front camera.
- [ ] Crowd mode with 2 people: tap one to follow.
- [ ] Summary opens after a timed workout: tiles, chart, coach's notes, table.

## 6. Visual identity (US2, FR-009–FR-014, SC-005–SC-006)

- [ ] Screenshot home, training and summary. None of: gradients (other than chalk texture), blur,
      glow shadows, rounded pills, sparkles, purple/blue.
- [ ] Barlow Condensed / Barlow load from our own origin (Network panel: `/fonts/*.woff2`, no
      third-party font host).
- [ ] Lighthouse or axe accessibility audit on home and training: no contrast failures.
- [ ] Keyboard only: Tab reaches every control with a visible orange focus ring; Enter on
      **Start training** starts the camera.
- [ ] Count readable from 3 m on the laptop.
- [ ] Every string matches [contracts/copy-deck.md](contracts/copy-deck.md); no live cue over 6 words.

## 7. Performance (SC-004)

With the air-squat set from the prerequisites, compare **Pose FPS** and **Inference** against the
baseline. Pass: FPS within 10%, inference within 10%.
