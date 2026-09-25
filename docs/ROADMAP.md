# Roadmap: v3 features

This file extends [`PLAN.md`](PLAN.md), which covers the original phases. The features are listed in the
order they get implemented, because each one builds on the previous. Each feature is one commit.

| # | Feature | Status |
|---|---|---|
| 1 | Workout timer: 3-2-1 countdown, AMRAP (reps in N minutes), For Time (N reps as fast as possible) | ✅ Done |
| 2 | More CrossFit movements (sit-up, jumping jack, lunge, KB swing, wall ball/thruster, pull-up, burpee) | ✅ Done |
| 3 | Automatic movement recognition | ✅ Done |
| 4 | Follow a single athlete when several people are in view | ✅ Done |
| 5 | Workout metrics: time between reps, pace, breaks, short written analysis | ✅ Done |
| 6 | Full WOD mode: define a WOD, and the app tracks movements, reps, rounds and time | ✅ Done |

---

## 1. Workout timer

**Goal.** Count reps inside a timed frame instead of only free counting.

**Modes**
- **Free**: counts continuously with no timer (current behaviour).
- **AMRAP / time cap**: a countdown of N minutes, where the score is the reps done when time runs out.
- **For Time**: a stopwatch that stops automatically when the target of N reps is reached. The score is the time.

**Design**
- `src/core/workoutClock.ts` is a framework-free state machine: `idle → countdown → running → finished`.
  - It only accepts reps while `running` (or in Free mode), so reps done during the 3-2-1 countdown are ignored.
  - It stores every accepted rep's timestamp, which feature 5 reuses.
  - `tick(now)` emits `countdown` / `go` / `finished` events. The UI turns them into voice, beeps and display updates.
- The rep counter keeps tracking pose during the countdown, so the athlete can already be in the start position.
- UI: a mode select, minutes/reps inputs, Start/Stop, a big clock under the counter, and a full-screen 3-2-1 overlay.

**Tests.** Countdown timing, reps ignored before GO, AMRAP finishes at time, For Time finishes at target.

## 2. More movements

**Engine change.** `RepCounter` gains two optional per-frame *gates* returned by `measure()`:
- `bottomOk`: the bottom only counts when this is true. Examples: chin over bar for pull-ups, feet apart for jumping jacks, split stance for lunges.
- `topOk`: the rep is only counted at lockout when this is true. Examples: arms overhead for thrusters and wall balls, jump-and-clap for burpees, hip hinge for KB swings.
- When the athlete reaches the top position with `topOk` false and goes down again, the engine emits a configurable no-rep reason.

**Movements.** Each gets its own file in `src/core/exercises/`.

| Movement | Camera | Metric (high = start) | Gates |
|---|---|---|---|
| Sit-up | side | hip angle (shoulder-hip-knee) | top: torso horizontal (lying) |
| Jumping jack | front | 180 − arm raise (hip-shoulder-wrist) | bottom: feet wider than shoulders |
| Lunge | side | knee angle | bottom: split stance |
| KB swing (American) | side | 180 − arm raise | top: hips hinged |
| Wall ball / Thruster | side/45° | knee angle | top: wrists above head |
| Pull-up | front | elbow angle, only while hanging | bottom: nose above wrists |
| Burpee | side | torso tilt from horizontal | top: hips open and wrists above shoulders |

**Tests.** Synthetic landmark poses for each gate, plus counter sequences with gates on and off.

## 3. Automatic movement recognition

**Approach (v1, no training data needed).** Run every movement's `measure()` and a *shadow* `RepCounter`
in parallel on each frame, which is cheap because pose inference is shared.
- When any shadow counter reaches **2 reps**, pick the most *specific* movement among those that have
  counted at least 1 rep. The order is burpee > thruster > lunge > pull-up > KB swing > jumping jack > push-up > sit-up > squat,
  because a thruster also looks like a squat and a burpee contains a push-up.
- Lock onto the chosen movement and keep its counter, so the reps done during detection count too.
- The UI shows **Auto** in the picker and "Detecting… do 2 reps". Reset returns to detection.

**Later (v2).** Train a small classifier (kNN or a tiny TF.js dense net) on recorded pose windows, so the
movement can be recognised from its first rep and switching mid-set can be detected.

## 4. Follow one athlete

**Problem.** In a box, other people walk through the frame, and MediaPipe with `numPoses: 1` may jump between people.

**Design**
- A "Several people in view" toggle calls `landmarker.setOptions({ numPoses: 4 })`. This costs more CPU, so it's opt-in.
- `src/core/subjectTracker.ts`:
  - It locks onto the **largest** person (closest to the camera), measured by torso size.
  - It then follows the pose whose torso centre is nearest the previous one, and rejects jumps that are too large.
  - After about 1.5 s without a match, it re-acquires.
  - **Tap a person** on the video to lock onto them. The tap handles mirroring and letterboxing.
- Other people are drawn in grey, and the tracked athlete in colour.

## 5. Metrics and analysis

- `src/core/analysis.ts` works on the clock's rep log:
  - total reps and time, average and median time between reps, fastest and slowest rep
  - reps per time bucket (15 s for short efforts, 1 min for long ones)
  - **breaks**, meaning gaps longer than max(2.5× the median gap, 4 s)
  - pace change from the first third to the last third
  - no-rep count
  - a few plain-language sentences summarising the effort
- A **summary panel** opens when a timed workout ends. It shows stat tiles, a reps-per-bucket bar chart and the text analysis.

## 6. Full WOD mode

- `src/core/wod.ts`:
  - **Definition**: `{ name, type: 'forTime' | 'amrap', rounds, minutes, segments: [{ exerciseId, reps }] }`.
  - **Parser** for a simple text format, one movement per line, e.g. `10 pull-ups`, `15 air squats`, with
    aliases such as "squat", "pushups" and "wallball".
  - **`WodProgress`** walks through the segments and rounds, switches the active movement, and reports
    segment, round and finish events. It computes the score (time for For Time, rounds + reps for AMRAP).
- **Presets**: *Cindy* (AMRAP 20: 5 pull-ups, 10 push-ups, 15 squats), a *Quick test* (For Time, 2 rounds: 5 squats, 5 push-ups) and a *Burpee ladder* (3 rounds: 10 burpees, 15 sit-ups, 20 jumping jacks).
- UI: a WOD builder (type, rounds, minutes, movement list), the current movement with a "next up" line, round
  progress, and voice cues ("Next: 10 push-ups").
- The analysis adds **per-movement splits**: time and reps per segment.

---

## Future (not in this batch)
- EMOM and Tabata interval timers.
- Learned movement classifier (see 3).
- Save workout history in IndexedDB, and export or share results.
- Rep-quality scoring (depth, lockout) and a velocity/tempo chart per rep.
