# Squat Counter

A real-time squat rep counter that runs in the browser. It uses MediaPipe Pose Landmarker (lite, GPU)
to find your body in the camera feed, measures your knee angle, and counts a rep each time you
go from standing (> 160°) to below about parallel (< 100°) and back up to standing.
Everything runs on your device, and no video leaves the browser.

## Run

    npm install
    npm run dev          # http://localhost:5173 (laptop webcam)
    npm run dev:phone    # https://<your-lan-ip>:5173 (open on phone, accept the self-signed cert)
    npm test             # unit tests

## Tips
- Place the camera 2–3 m away at hip height. A side or 45° angle works best, and your hips, knees and ankles must be visible.
- Stand tall first. The counter starts once it sees you standing.
- Half squats show a "Go deeper" message and don't count.
- Tune thresholds in `src/core/squat.ts` (`SQUAT_CONFIG`) and use the live knee angle in the side panel to guide you.

See [`docs/PLAN.md`](docs/PLAN.md) for the full roadmap, and [`AGENTS.md`](AGENTS.md) for contributor/agent notes.
