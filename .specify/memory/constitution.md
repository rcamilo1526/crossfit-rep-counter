# CrossFit Rep Counter Constitution

## Core Principles

### I. On-Device Privacy (NON-NEGOTIABLE)

- All pose inference, rep counting, workout timing and analysis MUST run in the user's browser.
- The app MUST NOT send camera frames, landmarks, rep logs or any other user data to a server.
  There is no backend, and features MUST NOT introduce one.
- The model (`public/models/`) and MediaPipe WASM (`public/wasm/`) MUST be served from the app's
  own origin; no runtime fetches from third-party CDNs for inference assets.
- Analytics, telemetry or remote logging MUST NOT be added without a constitution amendment.

**Rationale**: Users point a camera at themselves, often in shared gyms. "No video leaves the
browser" is the product's core promise and the reason a backend-free architecture was chosen.

### II. Pure, Testable Core

- `src/core/` MUST stay free of DOM, browser and UI-framework APIs so it runs in Node under Vitest.
- Browser concerns (camera, canvas, audio, speech, DOM) MUST live in `src/main.ts` or `src/ui/`.
- Each movement MUST be declared as data: an `ExerciseDef` (name, setup hint, `config`
  thresholds, `measure()`) registered in `src/core/exercises/index.ts`. Adding a movement MUST NOT
  require changes to `main.ts`.
- `measure()` MUST return `{ ok: false, hint }` when the metric cannot be trusted (joints not
  visible, body in the wrong position), so the counter holds state instead of counting noise.

**Rationale**: Rep logic is the part most likely to regress and the hardest to verify by hand in
front of a camera. Keeping it pure makes it verifiable with synthetic data.

### III. Explainable Geometry Over Learned Models

- Rep counting MUST be derived from pose landmarks through explicit geometry (joint angles, body
  measures in `body.ts`), a One Euro filter, and the hysteresis state machine in `repCounter.ts`.
- Each exercise MUST reduce to one primary metric plus optional `bottomOk` / `topOk` gates; no
  per-exercise counting engines.
- `RepCounter` assumes the metric is high at the top/lockout and low at the bottom. Inverted
  movements MUST transform their metric; changing the engine instead requires new engine tests.
- Angles MUST use world landmarks (metric 3D). Visibility, drawing and above/below checks MUST use
  image landmarks (y grows downward). Landmark math MUST never be mirrored.
- Trained classifiers MAY be added only where geometry cannot do the job (e.g. movement
  recognition), and MUST NOT replace the geometric rep count.

**Rationale**: Geometry is explainable, tunable live from the debug panel, and needs no training
data. Thresholds stay readable in each exercise's `config`.

### IV. Tested Counting Logic

- Every new or changed `ExerciseDef`, gate, counter, detector or workout rule MUST ship with Vitest
  tests in `tests/` using synthetic landmarks or angle sequences (no camera required).
- Counter tests for a movement MUST cover: clean reps, partial reps (no count), jitter near
  thresholds, and missing/untrusted frames.
- Bug fixes in `src/core/` MUST add a test that fails without the fix.
- `npm test` and `npm run build` (type-check + production build) MUST both pass before any commit.

**Rationale**: A miscounted rep is the product's most visible failure. Synthetic tests are the only
repeatable way to guard thresholds and state transitions.

### V. Real-Time Performance Budget

- Camera input MUST stay at 640×480 and use the MediaPipe Pose Landmarker **lite** model unless an
  amendment justifies a heavier one.
- Inference MUST be throttled (`TARGET_INFERENCE_FPS`, currently 20 Hz) and paused while the tab is
  hidden.
- The per-frame path (`processFrame`) MUST avoid allocations and heavy work.
- Costlier modes (e.g. `numPoses: 4` for several people in view) MUST be opt-in.
- Targets: ≥ 20 FPS tracking on a mid-range laptop, ≥ 15 FPS on a recent phone, inference
  ≤ 30 ms/frame. Changes that measurably regress these MUST be justified in the plan.

**Rationale**: Athletes use the app on phones mid-workout; dropped frames cause missed reps,
and heat or battery drain make it unusable.

### VI. Simplicity & Minimal Dependencies

- The stack is plain TypeScript + Vite with no UI framework. New runtime or dev dependencies MUST
  state a clear need that existing code or the platform cannot meet.
- TypeScript MUST compile with `erasableSyntaxOnly`: no enums, namespaces or constructor parameter
  properties; fields are declared explicitly.
- Comments MUST be sparse and explain *why*, not *what*.
- Prefer the smallest change that satisfies the spec (YAGNI); speculative abstraction requires
  justification in the plan's Complexity Tracking.

**Rationale**: A small, dependency-light codebase is easy for humans and agents to reason about,
builds fast, and ships as static files.

## Platform & Technical Constraints

- **Runtime**: modern browsers (desktop and mobile), WASM + WebGL GPU delegate with automatic CPU
  fallback. Output is a static build; no server-side code.
- **Secure context**: camera access requires HTTPS or `localhost`. Phone testing uses
  `npm run dev:phone` (self-signed HTTPS).
- **iOS Safari**: `<video>` MUST keep `playsinline muted`; speech and audio MUST start from a user
  gesture (the Start button).
- **MediaPipe**: `detectForVideo` requires strictly increasing timestamps; `processFrame` MUST keep
  enforcing this. The front camera is mirrored with CSS only (`.mirrored`).
- **Assets**: `public/models/pose_landmarker_lite.task` is committed; `public/wasm/` is generated by
  `postinstall` and git-ignored.
- **Styling**: the global `[hidden] { display: none !important }` rule MUST be kept.
- **License**: MIT. Added dependencies and assets MUST be license-compatible.

## Development Workflow & Quality Gates

- Work happens on feature branches; `main` is the integration branch.
- Spec Kit flow for non-trivial features: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks`
  → `/speckit-implement`. Each plan MUST include a Constitution Check against Principles I–VI.
- New movements follow the "Adding a new exercise" checklist in `AGENTS.md`, including registration
  in `DEFAULT_PRIORITY` in `src/core/autoDetect.ts` (movements that contain others go first).
  Starting thresholds come from `docs/PLAN.md` §6 and are tuned with the debug panel.
- Gates before merge: `npm test` passes, `npm run build` passes, new core logic has tests, and
  `AGENTS.md` / `README.md` / `docs/PLAN.md` are updated when layout, commands, movements or
  constraints change.
- Commits MUST NOT include secrets or generated artifacts (`public/wasm/`, `dist/`).

## Governance

- This constitution supersedes conflicting guidance elsewhere in the repo. `AGENTS.md` is the
  runtime development guide and MUST stay consistent with it; on conflict, this document wins
  and `AGENTS.md` is corrected.
- **Amendments**: proposed through `/speckit-constitution` on a branch, with a Sync Impact Report,
  and merged by the maintainer. Amendments that relax a principle MUST state the reason and any
  migration needed for existing code.
- **Versioning** (semantic): MAJOR for removing or redefining a principle in a backward-incompatible
  way; MINOR for adding a principle or section or materially expanding guidance; PATCH for
  clarifications and wording.
- **Compliance**: every plan's Constitution Check and every code review MUST verify Principles I–VI.
  Any deviation MUST be recorded with justification in the plan's Complexity Tracking table;
  unjustified deviations block merge.

**Version**: 1.0.0 | **Ratified**: 2026-12-18 | **Last Amended**: 2026-12-18
