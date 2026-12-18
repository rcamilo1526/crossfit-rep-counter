# Camera and redesign validation

## Live-device baseline and comparison

The performance scenario uses the same athlete, air-squat set, camera setup, browser and device on
`main` and the feature branch. Read **Pose FPS** and **Inference** from the debug panel during
each set. The target is within 10% for both metrics.

| Device | Baseline FPS | Baseline inference | Redesign FPS | Redesign inference |
|---|---:|---:|---:|---:|
| Laptop with a live camera | Pending | Pending | Pending | Pending |
| Phone via `npm run dev:phone` | Pending | Pending | Pending | Pending |

The browser checks used Chromium's simulated camera feed. No live squat measurements were taken.

## Verified

- **Automated gates.** `npm test` passed all 85 tests in 10 suites. `npm run build` passed.
  Tests changed only where they assert revised copy. Core diffs are limited to copy.
- **DOM contract.** All 58 original IDs retain their element types. Video playback attributes,
  the picker role and select option values were checked against `main`.
- **Home and camera lifecycle.** Home renders without camera or model requests. Starting opens
  training and runs MediaPipe. Going home ends all tracks and clears the video source. Starting
  again reuses the model. Reload opens home. Delaying the model request kept “Warming up…” visible.
- **Leave and recovery.** Home and browser Back confirm during a timed workout. Cancelling Back
  twice keeps the same history length. Ending the workout stops the camera and suppresses the
  delayed summary. Permission denial supports Retry. The unsupported browser action stays home.
  Leaving during a pending camera request stops tracks when the request resolves.
- **Responsive and visual checks.** Checked 360 × 640 portrait and 640 × 360 landscape for
  horizontal overflow and the first-screen Start training button. Confirmed the local font
  requests, tabular figures in both display font weights, reduced motion and the square
  chalkboard styling. Captured screenshots of the original start overlay, training and summary
  and compared them with the production build.
- **Accessibility.** axe-core reported zero violations on home, training, camera denial and
  summary in Chromium. Tab reached Start training and each control on the free-count training
  screen with an orange focus ring. Enter started the camera.
- **Training smoke checks.** Simulated camera flip, Crowd mode toggle, AMRAP controls and summary
  opening and table disclosure worked in Chromium.

## Pending physical checks

- Complete the live laptop and phone regression from [quickstart](quickstart.md#5-regression-walk-through-us3-fr-007),
  with the nine movements, auto lock, end-to-end workouts, crowd selection and speech.
- Check time to first rep, count legibility at 3 m and the phone's native Back gesture.
- Record the live-device measurements above and compare them using [quickstart](quickstart.md#7-performance-sc-004).
