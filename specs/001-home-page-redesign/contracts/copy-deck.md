# Contract: Copy Deck (coach voice)

The single reference for every user-facing string. Implementation MUST use these texts; reviewers
check the app against this file. "Keep" means the current text already fits the voice.

## Voice rules

- Imperative and short, like a coach calling from the floor. Live cues (hints, no-reps, phase
  labels, spoken cues): **1–6 words**.
- Sentence case, except phase labels and the count overlay, which are uppercase.
- No emoji, no "AI", "smart", "magic" or "powered by". Exclamation marks only in "Go!" and "Time!".
- Numbers as digits. Times as `m:ss`.
- App name **Chalkline**, confirmed by the user. See [research.md § R6](../research.md#r6-name-and-voice).

## Home page (new)

| Slot | Text |
|---|---|
| `<title>` | Chalkline — rep counter |
| Wordmark | CHALKLINE |
| Headline | Every rep counted. Every no-rep called. |
| Sub-line | Set up your phone or laptop, move, and Chalkline keeps the count. |
| Primary button | Start training |
| Privacy line | Video stays on this device. Nothing is uploaded. |
| Movements heading | On the board |
| Movement list | Air squat · Push-up · Sit-up · Pull-up · Lunge · Jumping jack · KB swing · Wall ball / Thruster · Burpee |
| Modes heading | How you work |
| Free count | Count reps, no clock. |
| AMRAP | Max reps before time runs out. |
| For time | Hit the target, fastest wins. |
| WOD | Chain movements and rounds. Cindy is ready. |
| Setup heading | Set the camera |
| Setup steps | 1. Prop the camera 2–3 m away, at hip height. · 2. Side-on for squats and push-ups. Facing you for jacks and pull-ups. · 3. Whole body in frame. |
| Unsupported note (no camera / not HTTPS) | This browser can't open the camera here. Use HTTPS or localhost. |

## Training screen

| Where | Old | New |
|---|---|---|
| Overlay title (`#start-screen h1`) | Rep Counter | *(removed; overlay shows status only)* |
| Status: starting | Starting camera… | Camera on… |
| Status: model | Loading pose model… | Warming up… |
| Status: denied | Camera permission denied. Allow camera access and try again. | No camera access. Allow it, then retry. |
| Status: other error | Could not start: {message} | Camera failed: {message} |
| Retry button (new) | — | Retry |
| Home button (new, panel header) | — | ← Home |
| Leave confirm (new) | — | End the workout? · buttons: End workout / Keep going |
| Picker auto button | Auto detect / Auto: {name} | Auto / Auto: {name} |
| Auto setup hint | Auto detect: start moving and the app recognises the movement after 2 reps. Keep your whole body in frame. | Just move. 2 reps and it locks in. Whole body in frame. |
| Phase while detecting | DETECTING… | READING… |
| Phase labels | UP / DOWN | Keep |
| Mode label | Mode | Keep |
| Mode options | Free count / AMRAP: max reps in time / For time: N reps, fastest / WOD: multiple movements | Free count / AMRAP / For time / WOD |
| Minutes / Reps / Preset / Type / Rounds | Keep | Keep |
| Cap label | Cap (min) / Duration (min) | Keep |
| WOD textarea label | Movements, one per line | One movement per line |
| Workout button | Start workout / Stop / Start again | Start the clock / Stop / Go again |
| Controls | Reset / Flip camera / Summary / Voice / Skeleton / Several people in view | Reset / Flip / Summary / Voice / Skeleton / Crowd mode |
| Crowd mode tooltip | Tracks up to 4 people and follows one athlete. Uses more CPU. | Tracks up to 4 people. Tap one to follow. Uses more battery. |
| Debug labels | Angle / Side used / Pose FPS / Inference / Backend | Keep (debug panel) |
| No person | No person detected | Step into frame |
| Lost athlete | Lost the athlete: tap them to follow | Tap your athlete |
| Countdown | 3 / 2 / 1 / GO | Keep |
| Finish: target | Done! {n} reps in {t} | Done. {n} reps, {t} |
| Finish: stopped | Stopped. {n} reps in {t} | Stopped. {n} reps, {t} |
| Finish: time | Time! {n} reps | Keep |
| WOD finish: target | Done! {wod} in {t} | {wod} done. {t} |
| WOD finish: cap | Time cap! {score} | Time! {score} |
| WOD next | Next: {reps} {name} / Last movement! | Next: {reps} {name} / Last one |
| Spoken: ready | Ready | Ready |

## Movement hints and no-rep reasons (`src/core/exercises/*.ts`)

Setup hints may be longer (they're read before moving, not mid-rep), max 2 short sentences.

| Movement | Field | New text |
|---|---|---|
| all | re-detect hint | Hold still. |
| Air squat | setupHint | 2–3 m away, hip height, side-on or 45°. Hips to ankles in view. |
| Air squat | visibility hint | Step back. Show your legs. |
| Air squat | partialReason | Go deeper (keep) |
| Push-up | setupHint | Camera on the floor, 2 m away, side-on. Shoulders to hips in view. |
| Push-up | visibility hint | Turn sideways. Show arms and hips. |
| Push-up | position hint | Get in plank |
| Push-up | partialReason | Chest lower (keep) |
| Sit-up | setupHint | Camera on the floor, 2 m away, side-on. Shoulders to knees in view. |
| Sit-up | visibility hint | Turn sideways. Show hips and knees. |
| Sit-up | partialReason / topReason | Sit all the way up / Shoulders down |
| Pull-up | setupHint | Face the camera, 2–3 m away. Bar, hands and head in view. |
| Pull-up | visibility hint | Face me. Show arms and hands. |
| Pull-up | position hint | Hang from the bar (keep) |
| Pull-up | partialReason | Chin over the bar (keep) |
| Lunge | setupHint | 2–3 m away, hip height, side-on. Hips to ankles in view. |
| Lunge | visibility hint | Step back. Show your legs. |
| Lunge | partialReason | Back knee down |
| Jumping jack | setupHint | Face the camera, 2–3 m away. Arms overhead in frame. |
| Jumping jack | visibility hint | Face me. Whole body in view. |
| Jumping jack | partialReason | Arms all the way up (keep) |
| KB swing | setupHint | 2–3 m away, hip height, side-on. Bell overhead in frame. |
| KB swing | visibility hint | Side-on. Arms to knees in view. |
| KB swing | partialReason / topReason | Bell overhead / Hinge back |
| Wall ball / Thruster | setupHint | 2–3 m away, 45° to your side. Full body and arms in frame. |
| Wall ball / Thruster | visibility hint | Step back. Show arms and legs. |
| Wall ball / Thruster | partialReason / topReason | Go deeper (keep) / Arms overhead |
| Burpee | setupHint | 3 m away, hip height, side-on. Stay in frame lying and jumping. |
| Burpee | visibility hint | Step back. Whole body in view. |
| Burpee | partialReason / topReason | Chest to the floor (keep) / Jump, clap overhead |

Movement names and `startLabel` values are unchanged.

## Summary dialog

| Where | Old | New |
|---|---|---|
| Title | Workout summary | The board |
| Close | Close | Close |
| Tiles | Reps / Time / Reps / min / Avg per rep / Breaks / No-reps | Keep |
| Chart caption | Reps per {unit} | Keep |
| Analysis heading | Analysis | Coach's notes |
| Table toggle | Table view | Show as table |

### Insights (`src/core/analysis.ts`)

| Case | New text |
|---|---|
| Empty | No reps yet. |
| Totals | {n} reps in {t}. {rpm} reps/min, one every {s}. |
| Fastest/slowest | Fastest rep {s}, slowest {s}. |
| Pace dropped | Pace fell {p}% from first third to last. Start a touch slower. |
| Negative split | Finished {p}% faster than you started. Strong negative split. |
| Steady | Steady: last third within {p}% of the first. |
| Breaks | {k} break(s) over {s} (longest {s} at {t}). {s} resting in total. |
| No breaks | Unbroken. No breaks. |
| No-reps | {k} no-rep(s) ({reason} ×{c}). |
| Splits | By movement: {NAME} {n} reps in {t}, … |

## WOD parser errors (`src/core/wod.ts`)

| Case | New text |
|---|---|
| Bad line | Line {i}: write "{reps} {movement}", like "10 push-ups" |
| Unknown movement | Line {i}: don't know "{text}" |
| Reps < 1 | Line {i}: at least 1 rep |
| Empty | Add a movement |
