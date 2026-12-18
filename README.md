# Chalkline

A real-time CrossFit rep counter with a gym chalkboard layout. Open the home page for supported movements, workout modes and camera setup. Tap **Start training** to turn on the camera. Tap **Home** to turn it off. During a timed workout, confirm before leaving.

Pick a movement or choose **Auto** to lock in after 2 reps. Count freely or start a timed workout (**AMRAP** or **For time**) with a 3-2-1 countdown. For a **WOD**, pick a preset like *Cindy* or type one movement per line ("10 push-ups"). Chalkline switches movements, counts rounds and times the workout.

| Movement | Tracks | Rep = |
|---|---|---|
| Air squat | knee angle | standing (> 160°) → below about parallel (< 100°) → standing |
| Push-up | elbow angle | lockout (> 155°) → chest down (< 90°) → lockout, counted only while your body is horizontal |
| Sit-up | hip angle | lying back → sitting up (< 70°) → shoulders back on the floor |
| Pull-up | elbow angle | dead hang → chin over the bar → dead hang |
| Lunge | knee angle | standing → split-stance bottom (< 100°) → standing, each leg counts |
| Jumping jack | arm raise | arms down → arms overhead with feet apart → arms down |
| KB swing (American) | arm raise | hinge → bell overhead → back into the hinge |
| Wall ball / Thruster | knee angle | squat below parallel → stand with arms overhead |
| Burpee | torso tilt | chest to the floor → stand up, jump and clap overhead |

It uses MediaPipe Pose Landmarker (lite, GPU) to find your body. Everything runs on your device, and no video leaves the browser.

## Run

    npm install
    npm run dev          # http://localhost:5173 (laptop webcam)
    npm run dev:phone    # https://<your-lan-ip>:5173 (open on phone, accept the self-signed cert)
    npm test             # unit tests

## Tips
- **Squats.** Set the camera 2–3 m away at hip height, side-on or at 45°. Stand tall first. If you see “Go deeper,” lower your hips.
- **Push-ups.** Set the camera on the floor, 2 m away, side-on. Start in plank. If you see “Chest lower,” go lower.
- **Summary.** Open **The board** to check reps, time, pace, breaks and no-reps. Use **Show as table** for the numbers behind the chart.
- **Crowd mode.** Turn it on when several athletes are in frame. Tap the athlete you want to follow.
- **Tuning.** Use the live angle in the side panel to tune `config` in `src/core/exercises/<movement>.ts`.

See [`docs/PLAN.md`](docs/PLAN.md) for the full roadmap, and [`AGENTS.md`](AGENTS.md) for contributor/agent notes.
