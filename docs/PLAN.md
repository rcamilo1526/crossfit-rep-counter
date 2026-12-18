# CrossFit Rep Counter — Real-time Pose-based Rep Counting (Web)

## 1. Goal
A web app that opens your camera, tracks your body in real time, and counts reps for CrossFit movements
(air squats, push-ups, sit-ups, pull-ups, jumping jacks, KB swings, wall balls/thrusters, lunges, later burpees).
Everything runs **on-device in the browser**, so there's no server, no video upload, and CPU/GPU load stays low.

Chalkline opens on a home screen with setup guidance. **Start training** starts the camera, and
**Home** stops it while keeping the model ready for the next session. See [Spec 001](../specs/001-home-page-redesign/spec.md).

### Success criteria (v1)
- ≥ 20 FPS pose tracking on a mid-range laptop, ≥ 15 FPS on a recent phone.
- Inference ≤ 30 ms/frame (lite model, GPU delegate).
- Rep-count accuracy ≥ 95% on recorded test sets for squat, push-up, sit-up, jumping jack.
- Big, readable counter from 2–3 m away and optional voice count.

---

## 2. How it works (pipeline)

    Camera (getUserMedia, 640x480 @ 30fps)
       │
       ▼
    Frame scheduler (requestVideoFrameCallback, throttled to ~15–20 inferences/s)
       │
       ▼
    Pose model (MediaPipe Pose Landmarker lite, GPU delegate) → 33 landmarks (x,y,z,visibility)
       │
       ▼
    Smoothing (One Euro filter / EMA) + visibility gating
       │
       ▼
    Feature extraction (joint angles, relative positions: e.g. knee angle, hip below knee)
       │
       ▼
    Rep state machine per exercise (UP ↔ DOWN with hysteresis + min dwell time)
       │
       ▼
    UI: counter, phase indicator, skeleton overlay, voice feedback, "no rep" hints

**Why not train a model to "recognize reps" directly?** Pose estimation plus geometry is enough for
cyclic movements. It's explainable, easy to tune, and needs no training data. ML classification is only
useful later to **auto-detect which exercise** you are doing (see §11).

---

## 3. Technology choices

### Pose estimation model: comparison
| Option | Keypoints | Speed (browser) | Notes |
|---|---|---|---|
| **MediaPipe Pose Landmarker – lite** (recommended) | 33 (incl. heels, feet, hands) + 3D world coords | Very fast, WASM + WebGL/GPU | Official Google Tasks API, `VIDEO` mode has built-in temporal tracking, ~3–5 MB model |
| MediaPipe Pose Landmarker – full / heavy | 33 | Slower | Use only if lite is inaccurate (e.g. pull-ups at distance) |
| TF.js MoveNet Lightning | 17 | Very fast (WebGL) | Good fallback. No feet/heel points, 2D only |
| TF.js MoveNet Thunder | 17 | Medium | More accurate, heavier |
| YOLOv8/11-pose via ONNX Runtime Web | 17 | Medium–slow | Multi-person, heavier. Overkill here |
| Server-side Python (OpenCV + MediaPipe) | — | Network latency | Needs a backend and streaming video. Avoid for v1 |

**Pick:** `@mediapipe/tasks-vision` → `PoseLandmarker` with `pose_landmarker_lite.task`,
`runningMode: 'VIDEO'`, `numPoses: 1`, `delegate: 'GPU'` (automatic fallback to `'CPU'`).

### App stack
- **Vite + TypeScript** for fast dev and simple static builds.
- **React** for the UI only. The pose and counting core is framework-free TS in `src/core/`.
- **Vitest** for unit and fixture tests.
- **@vitejs/plugin-basic-ssl** so `vite --host` serves HTTPS on your LAN (phones require HTTPS for the camera).
- **Web Speech API** (`speechSynthesis`) for voice counting. Built into the browser, no dependency.
- **vite-plugin-pwa** (later) for "install on phone" and offline use.
- Deploy: any static host (Vercel / Netlify / GitHub Pages / Cloudflare Pages). HTTPS is required.

### Hardware / environment requirements
- A laptop webcam or phone camera. Phone on a tripod gives the best angle.
- Chrome / Edge / Safari 17+ (WebGL2 and WASM SIMD).
- Space: whole body visible, 2–3 m from the camera, decent lighting, avoid backlight (windows behind you).

---

## 4. Project structure

    crossfit-rep-counter/
    ├── public/
    │   └── models/pose_landmarker_lite.task      # self-hosted model (no CDN dependency)
    ├── src/
    │   ├── core/                                  # framework-free, unit-testable
    │   │   ├── pose/
    │   │   │   ├── landmarks.ts                   # index constants (L_SHOULDER=11, ...)
    │   │   │   ├── PoseDetector.ts                # wraps PoseLandmarker (init, detect, dispose)
    │   │   │   └── pose.worker.ts                 # (phase 6) inference off main thread
    │   │   ├── geometry/
    │   │   │   ├── angles.ts                      # angle3D(a,b,c), distance, midpoint
    │   │   │   └── features.ts                    # per-frame feature vector (all angles)
    │   │   ├── filters/
    │   │   │   └── oneEuro.ts                     # One Euro filter for landmarks/angles
    │   │   ├── counting/
    │   │   │   ├── RepCounter.ts                  # generic hysteresis state machine
    │   │   │   ├── types.ts                       # ExerciseDef, RepEvent, Phase
    │   │   │   └── exercises/
    │   │   │       ├── squat.ts
    │   │   │       ├── pushup.ts
    │   │   │       ├── situp.ts
    │   │   │       ├── pullup.ts
    │   │   │       ├── jumpingJack.ts
    │   │   │       ├── kbSwing.ts
    │   │   │       ├── wallBall.ts                # also thruster
    │   │   │       ├── lunge.ts
    │   │   │       └── index.ts                   # registry
    │   │   └── recording/
    │   │       └── sessionRecorder.ts             # dump landmarks+timestamps to JSON
    │   ├── ui/
    │   │   ├── hooks/useCamera.ts
    │   │   ├── hooks/usePoseLoop.ts
    │   │   ├── components/CameraView.tsx          # <video> + <canvas> overlay
    │   │   ├── components/SkeletonOverlay.ts
    │   │   ├── components/RepDisplay.tsx          # giant counter
    │   │   ├── components/DebugPanel.tsx          # live angles, FPS, inference ms
    │   │   ├── components/ExercisePicker.tsx
    │   │   └── components/WorkoutTimer.tsx        # AMRAP / EMOM / For Time
    │   ├── audio/voice.ts
    │   ├── App.tsx
    │   └── main.tsx
    ├── tests/
    │   ├── fixtures/                              # recorded sessions: squat_10reps.json, ...
    │   ├── angles.test.ts
    │   ├── repCounter.test.ts
    │   └── fixtures.test.ts                       # replays fixtures, asserts rep counts
    ├── vite.config.ts
    └── package.json

---

## 5. Core concepts

### 5.1 Landmarks you'll use (MediaPipe indices)
| Joint | Left | Right |
|---|---|---|
| Shoulder | 11 | 12 |
| Elbow | 13 | 14 |
| Wrist | 15 | 16 |
| Hip | 23 | 24 |
| Knee | 25 | 26 |
| Ankle | 27 | 28 |
| Nose | 0 | — |

- `result.landmarks`: normalized image coords (x,y ∈ [0,1], y grows **downward**). Use these for
  "is A above B" checks and drawing.
- `result.worldLandmarks`: 3D in meters, hip-centered. **Use these for angles** because they are much
  less sensitive to camera distance and perspective.
- `visibility` per landmark: ignore frames where the key joints are < 0.5.

### 5.2 Joint angle

    angle(a, b, c) = acos( (a-b)·(c-b) / (|a-b| |c-b|) )   // angle at joint b, in degrees

### 5.3 Side selection
From a side view, one side is often occluded. Per frame, use the side (left/right) with the higher summed
visibility of its key joints. From a front view, average both sides.

### 5.4 Smoothing
Raw landmarks jitter. Without smoothing you'll double-count at the thresholds.
- **One Euro filter** (min_cutoff ≈ 1.0, beta ≈ 0.007) on each angle signal. It adapts to speed, so
  fast reps don't lag.
- Simpler alternative: EMA with α ≈ 0.4.

### 5.5 Rep state machine (the heart of the app)
Each exercise defines one or more **metrics** and two thresholds with a gap between them (hysteresis):

    state = UP
    on each frame:
      if keyLandmarksNotVisible: skip (hold state)
      if state == UP   and metric crosses downThreshold for ≥ N frames (N≈2–3): state = DOWN
      if state == DOWN and metric crosses upThreshold   for ≥ N frames:          state = UP; reps++
      reject rep if duration < minRepMs (≈ 400 ms) → noise
      optionally: reject rep if a form check failed during the rep → emit "no rep: <reason>"

The gap between thresholds (e.g. 100° vs 160°) prevents flicker. Counting on the **return** to the start
position matches CrossFit judging: the rep counts at lockout.

### 5.6 Exercise definition as data

    interface ExerciseDef {
      id: string;
      name: string;
      cameraView: 'side' | 'front';
      requiredLandmarks: number[];
      metric: (f: FrameFeatures) => number;     // e.g. knee angle
      startIs: 'high' | 'low';                   // is the start position a high or low metric value
      downThreshold: number;                     // "bottom reached"
      upThreshold: number;                       // "lockout reached" → count
      extraBottomCheck?: (f: FrameFeatures) => boolean;  // e.g. hip below knee
      extraTopCheck?: (f: FrameFeatures) => boolean;     // e.g. wrists overhead
      minRepMs: number;
      noRepHints?: Array<(rep: RepTrace) => string | null>;
    }

Adding a new movement then only needs a new config file and no engine changes.

---

## 6. Exercise rules (starting thresholds, tune with DebugPanel)

| Exercise | Camera | Metric | Bottom / "down" | Top / count | Form check (no-rep hint) |
|---|---|---|---|---|---|
| Air squat | side | knee angle (hip-knee-ankle) | < 90° **and** hip.y > knee.y (below parallel) | > 160° (hips/knees open) | "Go deeper" if min knee angle > 95° |
| Push-up | side | elbow angle (shoulder-elbow-wrist) | < 90° | > 160° | body line (shoulder-hip-ankle) < 160° → "Keep hips in line" |
| Sit-up (AbMat) | side | hip angle (shoulder-hip-knee) | > 130° (shoulders down) | < 70° (torso up) | — |
| Pull-up | front | nose.y vs wrist.y (image) + elbow angle | elbow > 155° (dead hang) | nose.y < wrists' mean y (chin over bar) | "Full extension" if bottom elbow < 150° |
| Jumping jack | front | wrist height + ankle spread / shoulder width | wrists below shoulders, ankles ≈ hip width | wrists above head **and** ankle spread > 1.5× shoulder width | — |
| KB swing (American) | side | wrist height vs head | wrists below hips | wrists above nose | Russian variant: wrists ≥ shoulder |
| Wall ball / Thruster | front/side | knee angle then wrist height | knee < 90° | knees > 160° **and** wrists above nose | "Full squat" |
| Lunge | side | front knee angle | < 100° + back knee near floor | > 160° | alternate legs counted separately or total |
| Burpee (phase 2) | side | multi-stage sequence | chest down: shoulders & hips at near-same y, body horizontal | standing + wrists overhead / feet off ground | sequence state machine: STAND → PLANK/FLOOR → STAND+JUMP |
| Double-unders (stretch) | front | ankle y oscillation | peak detection on ankle y at ≥ 30 FPS | — | needs higher FPS, may not be reliable with lite model |

---

## 7. Keeping CPU / GPU usage low

1. **Lite model + GPU delegate.** The model downsamples to ~256×256 internally, so feeding 4K is waste.
2. **Camera at 640×480** (`getUserMedia({ video: { width: 640, height: 480, frameRate: 30 } })`).
3. **Throttle inference** to 15–20 Hz. Most CrossFit reps take ≥ 0.5 s, so 15 samples/s is plenty.
   Use `video.requestVideoFrameCallback` so you never process the same frame twice.
4. **Adaptive rate:** if average inference time > budget, skip every other frame automatically.
5. **Web Worker** (phase 6): run `PoseLandmarker` in a worker. Send `createImageBitmap(video)` as a
   transferable. This keeps the UI at 60 FPS even if inference spikes.
6. **Cheap drawing:** one canvas, draw only lines/circles, and let the user disable the overlay entirely.
7. **Pause when hidden:** stop the loop on `document.visibilitychange` and when the workout is paused.
8. **Measure:** DebugPanel shows FPS, inference ms, and backend (GPU/CPU). Also check Chrome Task Manager.
9. Reuse objects and typed arrays in the per-frame hot path to avoid GC stutter.

---

## 8. Step-by-step implementation

### Phase 0: Project setup
1. `npm create vite@latest crossfit-rep-counter -- --template react-ts`
2. `npm i @mediapipe/tasks-vision`
3. `npm i -D vitest @vitejs/plugin-basic-ssl eslint prettier`
4. Download `pose_landmarker_lite.task` into `public/models/`, and copy the WASM files
   (`node_modules/@mediapipe/tasks-vision/wasm`) into `public/wasm/` (or load them from the jsDelivr CDN).
5. Configure `vite.config.ts` with `basicSsl()` and `server.host: true` for phone testing.
- ✅ Milestone: `npm run dev` opens on laptop and on phone via `https://<lan-ip>:5173`.

### Phase 1: Camera + pose + skeleton
1. `useCamera` hook: request camera (facingMode `user`/`environment` toggle), attach it to `<video>`,
   and handle permission errors.
2. `PoseDetector.ts`: `FilesetResolver.forVisionTasks('/wasm')` → `PoseLandmarker.createFromOptions(...)`
   with `runningMode: 'VIDEO'`. Try GPU and fall back to CPU.
3. `usePoseLoop`: `requestVideoFrameCallback` loop → `detectForVideo(video, performance.now())`, with a throttle.
4. `SkeletonOverlay`: draw connections on a `<canvas>` sized to the video. Mirror for the front camera.
5. `DebugPanel`: FPS, inference ms, delegate.
- ✅ Milestone: skeleton follows you smoothly at ≥ 20 FPS on the laptop.

### Phase 2: Geometry, smoothing, live metrics
1. `angles.ts`: `angle3D`, `distance`, `midpoint`, with unit tests (known triangles → known angles).
2. `features.ts`: compute all relevant angles and positions once per frame, with side selection and visibility gating.
3. `oneEuro.ts`: filter each feature, with unit tests on a noisy sine wave.
4. DebugPanel: show live knee/elbow/hip angles plus a tiny sparkline of the last 5 s.
- ✅ Milestone: do slow squats and watch the knee angle move cleanly between about 70° and 175°.

### Phase 3: Rep engine + first exercise (air squat)
1. `types.ts`, `RepCounter.ts`: generic state machine from §5.5, emitting `RepEvent { count, durationMs, noRepReason? }`.
2. `exercises/squat.ts` config.
3. Unit tests: synthetic angle sequences (clean reps, jitter at threshold, partial reps, missing frames).
4. `RepDisplay`: giant number, phase indicator (UP/DOWN), and a flash on each rep.
- ✅ Milestone: 10 real squats → counter shows 10, and 5 half squats → 0 plus a "Go deeper" hint.

### Phase 4: Recording and replay (tuning and regression tests)
1. `sessionRecorder.ts`: record `{ t, worldLandmarks, landmarks }[]` and download as JSON.
2. **Video-file input:** allow uploading an `.mp4`, which goes through the same pipeline (`<video src=file>`).
   Lets you tune thresholds on WOD recordings and YouTube-style clips without redoing reps.
3. `tests/fixtures/*.json` plus `fixtures.test.ts`: replay each fixture through the engine and assert the
   expected rep count (for example, the file name carries the truth, as in `squat_side_12reps.json`).
- ✅ Milestone: a fixture suite runs in CI in seconds and catches regressions when thresholds change.

### Phase 5: More movements
Add in this order (easiest to hardest): push-up → sit-up → jumping jack → lunge → KB swing → wall ball/thruster
→ pull-up → burpee (multi-stage). For each one:
1. Record 2–3 fixtures (different people, angles, speeds, plus one set with deliberate bad reps).
2. Write the config, tune it in DebugPanel, then lock it in with fixture tests.
- ✅ Milestone: ≥ 95% accuracy across all fixtures.

### Phase 6: Performance hardening
1. Move inference into `pose.worker.ts` (ImageBitmap transfer, results posted back).
2. Adaptive frame skipping based on the rolling average inference time.
3. Pause on hidden tab or paused workout, and add an overlay on/off toggle.
- ✅ Milestone: UI steady at 60 FPS, and CPU in Chrome Task Manager clearly lower than in Phase 1.

### Phase 7: Workout UX
1. `ExercisePicker` with a camera-placement hint per exercise ("place the phone to your side at hip height").
2. **Calibration (optional but valuable):** 2 slow reps → auto-set thresholds from observed min/max
   (for example, down = min + 15% of range, up = max − 10%) to adapt to mobility and camera angle.
3. `WorkoutTimer`: For Time, AMRAP, EMOM, and Tabata, with a 3-2-1 countdown start.
4. Voice (`speechSynthesis`): speak the rep number, "no rep", and time cues. Beep via the WebAudio API.
5. Framing guard: warn "step back, can't see your feet" when required landmarks aren't visible.
6. Session summary: reps, reps/min over time, no-reps. Save history in IndexedDB (or localStorage for v1).
- ✅ Milestone: do a real mini-WOD (e.g. 3 rounds of 10 squats + 10 push-ups) end to end with the phone on a tripod.

### Phase 8: PWA + deploy
1. `vite-plugin-pwa`: manifest, icons, offline cache of the model and WASM.
2. Deploy to Vercel or Netlify (HTTPS). Test on iOS Safari and Android Chrome.
- ✅ Milestone: installable app on the phone that works offline in the gym.

---

## 9. Testing strategy
| Level | What | Tool |
|---|---|---|
| Unit | angle math, One Euro filter, RepCounter transitions (hysteresis, dwell, minRepMs, missing frames) | Vitest |
| Fixture / regression | recorded landmark sessions → expected rep counts per exercise | Vitest |
| Manual accuracy | 3 sets × 10 reps per movement, counted by hand vs app; log results in a table | Human |
| Performance | FPS, inference ms, CPU% on laptop and phone | DebugPanel + Chrome Task Manager |
| Cross-device | Chrome desktop, Safari macOS, iOS Safari, Android Chrome | Manual |

---

## 10. Common pitfalls
- **Mirroring:** the front camera is mirrored, so flip the overlay drawing only, not the landmark math.
- **y-axis direction:** in image coords, "above" means a *smaller* y.
- **Occlusion from the side:** always use visibility-based side selection.
- **Partial body in frame:** gate on required landmarks and show a "step back" hint instead of guessing.
- **iOS Safari:** needs `playsinline` and `muted` on `<video>`, and user interaction before audio and speech.
- **HTTPS:** camera access fails on plain HTTP except `localhost`.
- **Double counting:** caused by missing hysteresis or smoothing. Fix it with the threshold gap, min dwell frames, and minRepMs.

---

## 11. Future ideas
- **Auto exercise detection:** extract normalized pose feature vectors and train a small classifier
  (kNN or a tiny TF.js dense net) on your recorded fixtures. The picker then becomes optional.
- **Velocity and tempo:** time per rep, time under tension, fatigue drop-off over a set.
- **Rep-quality scoring:** depth and lockout scores per rep.
- **Multi-athlete:** `numPoses: 2+`, with a counter per tracked person.
- **Native app:** the same logic ported to React Native with MediaPipe native SDKs, for better battery life.
- **WebGPU backend** when MediaPipe web supports it broadly.

---

## 12. References
- MediaPipe Pose Landmarker (Web): https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js
- `@mediapipe/tasks-vision` on npm: https://www.npmjs.com/package/@mediapipe/tasks-vision
- TF.js pose-detection (MoveNet / BlazePose): https://github.com/tensorflow/tfjs-models/tree/master/pose-detection
- One Euro filter: https://gery.casiez.net/1euro/
- `requestVideoFrameCallback`: https://developer.mozilla.org/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback
