# Feature Specification: Home Page and Distinctive Visual Identity

**Feature Branch**: `001-home-page-redesign`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Keep the app working exactly as it does today, but add a home page that
users see first, before the camera / video recognition screen. Also rewrite the app's text and give
the UI a distinctive visual identity, so it no longer looks like the generic look every other AI app
uses."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Land on a home page before the camera (Priority: P1)

An athlete opens the app and first sees a home page that tells them what the app does, that
everything stays on their device, and how to get started. The camera is not requested yet. When they
choose to start, they move to the existing training screen, where the camera starts and reps are
counted exactly as today.

**Why this priority**: This is the core of the request. Today the app opens straight onto a black
video area with a "Start camera" button, which gives no context and asks for camera access too early.

**Independent Test**: Open the app in a fresh browser tab. Confirm the home page appears, no camera
permission prompt appears, and choosing the start action leads to the training screen where a
squat set is counted correctly.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the app loads, **Then** the home page is shown and the browser
   has not asked for camera permission.
2. **Given** the home page, **When** the athlete chooses the main start action, **Then** the
   training screen appears and the camera starts after the athlete's tap, with no second start tap
   required.
3. **Given** the training screen, **When** the athlete chooses to go back home, **Then** the camera
   stops (its indicator light turns off) and the home page is shown again.
4. **Given** the home page, **When** the athlete reads it, **Then** they can see the supported
   movements, the workout modes (free count, AMRAP, For Time, WOD), and a plain statement that video
   never leaves their device.

---

### User Story 2 - A look and voice of its own (Priority: P2)

Across the home page, training screen and workout summary, the athlete sees a visual identity that
feels like a gym tool rather than a generic AI product: its own colour palette, typography, shapes
and wording. All on-screen text is rewritten in one consistent voice.

**Why this priority**: The user explicitly wants to move away from the look shared by "every other AI
app". It changes no behaviour, so it comes after the home page.

**Independent Test**: Compare before/after screenshots of all three screens. Confirm the new palette,
type and wording are applied everywhere, and that none of the generic patterns listed in FR-010 remain.

**Acceptance Scenarios**:

1. **Given** any screen, **When** it is displayed, **Then** it uses the new palette, typography and
   component style consistently (buttons, picker, fields, tiles, chart, dialogs).
2. **Given** any user-facing text (labels, buttons, hints, no-rep messages, summary insights, spoken
   cues), **When** it is displayed or spoken, **Then** it follows the new voice described in FR-011.
3. **Given** the rep counter seen from 2–3 m away, **When** a rep is counted, **Then** the count is at
   least as large and legible as today.

---

### User Story 3 - Existing training works unchanged (Priority: P1)

Everything the app does today keeps working: the nine movements, auto-detect, free count, AMRAP,
For Time, WOD presets and custom WODs, the 3-2-1 countdown, voice and beeps, skeleton overlay, flip
camera, several-people tracking with tap-to-follow, the debug readout and the workout summary.

**Why this priority**: The user said "building as it is". A redesign that breaks counting would be
worse than no redesign.

**Independent Test**: Run the existing automated tests unchanged, then walk through the regression
checklist in the plan's quickstart on a laptop and a phone.

**Acceptance Scenarios**:

1. **Given** the redesigned app, **When** the existing automated tests run, **Then** they all pass
   without changes to rep-counting logic or thresholds. The only test edits allowed are to expected
   message strings that the copy rewrite changed (hints, insights, WOD parser errors).
2. **Given** each workout mode, **When** a workout is run end to end, **Then** counts, timing, round
   tracking and the summary behave as before.

### Edge Cases

- The athlete denies camera permission after leaving the home page: the training screen shows a clear
  message and a way to retry or return home.
- The device has no camera, or the page is not in a secure context: the home page still loads, and
  the start action explains why the camera cannot start.
- The athlete returns home in the middle of a timed workout: the workout is stopped, with a
  confirmation step so it is not lost by accident.
- The pose model is still loading when the athlete starts: the training screen shows loading progress
  instead of a blank video area.
- Small phone screens in portrait and landscape: the home page fits without horizontal scrolling, and
  the start action is visible without scrolling.
- Reduced-motion preference: any decorative animation on the home page is turned off.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST show a home page as the first screen on every load.
- **FR-002**: The home page MUST NOT request camera access or load the pose model before the athlete
  chooses to start.
- **FR-003**: The home page MUST explain in a few lines what the app does, list the supported
  movements and workout modes, and state that video stays on the device.
- **FR-004**: The home page MUST offer one primary action that opens the training screen and starts
  the camera with that same tap.
- **FR-005**: The home page MUST include short setup guidance (camera distance and angle) before the
  athlete starts.
- **FR-006**: The training screen MUST offer a way back to the home page. Leaving MUST stop the
  camera and inference; leaving during a running workout MUST ask for confirmation first.
- **FR-007**: All current training behaviour MUST be preserved: movements, auto-detect, workout modes,
  WOD presets and parser, countdown, voice and beeps, skeleton, flip camera, multi-person tracking,
  debug readout and summary.
- **FR-008**: Rep-counting logic, thresholds and gates MUST NOT change as part of this feature.
- **FR-009**: The app MUST apply one visual identity across the home page, training screen and
  summary: a defined palette, type scale, spacing and component styles.
- **FR-010**: The visual identity MUST avoid the generic AI-app look, specifically: purple/blue
  gradients, glassmorphism or blurred translucent cards, sparkle or "magic" icons, soft glowing
  shadows, and generic system-font-only styling. The chosen direction is **gym chalkboard**: raw and
  industrial, with charcoal and concrete greys, chalk-white text, one safety-orange accent, a
  condensed bold display typeface, hard square edges and flat surfaces, like the WOD written on a
  box's whiteboard.
- **FR-011**: All user-facing text MUST be rewritten in a **coach voice**: short, direct, imperative
  cues like a coach calling from the floor ("Lower.", "Lock out.", "Time."), never chatty or
  promotional. The app MUST get a new name, used consistently in the page title, home page and
  summary; the working name is "Chalkline" until the user approves a final one.
- **FR-012**: Text MUST stay short enough to read mid-workout: hints and no-rep messages of at most
  6 words, and spoken cues no longer than today's.
- **FR-013**: Text contrast MUST meet WCAG 2.1 AA (4.5:1 for body text, 3:1 for large text), and all
  controls MUST remain keyboard and screen-reader accessible.
- **FR-014**: The live rep count MUST remain readable from 2–3 m away (at least today's size).

### Key Entities

- **Screen**: which view is active — home or training (the summary stays a dialog over training).
  Moving from home to training starts the camera; moving back stops it.
- **Visual identity**: the named palette, type scale and component styles shared by every screen.
- **Copy set**: all user-facing strings (on-screen and spoken), written in one voice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of fresh loads show the home page first, with no camera permission prompt until
  the athlete taps start.
- **SC-002**: An athlete can get from opening the app to counting their first rep in under 30
  seconds, with a single start tap.
- **SC-003**: All existing automated tests pass (with only expected-message strings updated), and
  every item on the regression checklist (each
  movement, each workout mode, summary) behaves as before.
- **SC-004**: Rep-tracking frame rate on the training screen stays within 10% of today's on the same
  laptop and phone.
- **SC-005**: Every text/background pair in the new palette meets WCAG 2.1 AA contrast.
- **SC-006**: A review of all three screens finds none of the generic patterns listed in FR-010.

## Assumptions

- The app stays a single-page, offline-capable, on-device app; the home page adds no server, account,
  analytics or network calls (constitution Principle I).
- English stays the only language; no translation work is included.
- No new pages beyond home and training (no about, settings or history pages).
- No persistence is added: the home page shows on every load, and no "skip next time" setting is
  stored.
- Movement selection and workout setup stay on the training screen; the home page does not duplicate
  them.
- Exercise names in the picker may be restyled but keep their meaning (e.g. "Air squat" stays
  recognisable).
- The final app name is confirmed by the user during planning; "Chalkline" is a placeholder that is
  easy to swap.
- The display typeface is bundled with the app (no third-party font service), in line with the
  on-device principle.
- Docs that describe the UI (README tips, AGENTS.md layout) are updated to match.
