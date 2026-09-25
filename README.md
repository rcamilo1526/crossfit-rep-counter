# Rep Counter

A real-time CrossFit rep counter that runs in the browser. Pick a movement, then point the camera at yourself. Or choose **Auto detect**, which recognises the movement after 2 reps. Optionally run it as a timed workout (AMRAP or For Time) with a 3-2-1 countdown, or as a full **WOD**. Pick a preset like *Cindy*, or type your own ("10 push-ups", one per line), and the app switches movements, counts rounds and times the workout.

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
- **Squats:** camera 2–3 m away at hip height, to your side or at 45°. Stand tall first. Half squats show "Go deeper" and don't count.
- **Push-ups:** camera on the floor about 2 m away, pointing at your side. Start in the top plank. Shallow reps show "Chest lower".
- **Summary:** when a timed workout ends, or any time you tap *Summary*, you get reps, time, reps/min, time per rep, breaks, no-reps, a reps-over-time chart and a short written analysis of your pacing.
- **Busy gym?** Turn on *Several people in view*. The app follows the closest person, and you can tap someone on the video to follow them instead.
- Tune thresholds in `src/core/exercises/<movement>.ts` (`config`), using the live angle in the side panel as a guide.

See [`docs/PLAN.md`](docs/PLAN.md) for the full roadmap, and [`AGENTS.md`](AGENTS.md) for contributor/agent notes.
