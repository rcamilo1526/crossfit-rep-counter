# Rep Counter

A real-time CrossFit rep counter that runs in the browser. Pick a movement, then point the camera at yourself:

| Movement | Tracks | Rep = |
|---|---|---|
| Air squat | knee angle | standing (> 160°) → below about parallel (< 100°) → standing |
| Push-up | elbow angle | lockout (> 155°) → chest down (< 90°) → lockout, counted only while your body is horizontal |

It uses MediaPipe Pose Landmarker (lite, GPU) to find your body. Everything runs on your device, and no video leaves the browser.

## Run

    npm install
    npm run dev          # http://localhost:5173 (laptop webcam)
    npm run dev:phone    # https://<your-lan-ip>:5173 (open on phone, accept the self-signed cert)
    npm test             # unit tests

## Tips
- **Squats:** camera 2–3 m away at hip height, to your side or at 45°. Stand tall first. Half squats show "Go deeper" and don't count.
- **Push-ups:** camera on the floor about 2 m away, pointing at your side. Start in the top plank. Shallow reps show "Chest lower".
- Tune thresholds in `src/core/exercises/<movement>.ts` (`config`), using the live angle in the side panel as a guide.

See [`docs/PLAN.md`](docs/PLAN.md) for the full roadmap, and [`AGENTS.md`](AGENTS.md) for contributor/agent notes.
