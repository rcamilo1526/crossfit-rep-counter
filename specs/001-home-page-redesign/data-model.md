# Data Model: Home Page and Distinctive Visual Identity

This feature adds no stored data. Its "data" is UI state and design tokens, all in the browser.

## Screen (UI state, `src/main.ts`)

| Field | Type | Notes |
|---|---|---|
| `screen` | `'home' \| 'training'` | Starts as `'home'` on every load (FR-001). Not persisted. |
| `paused` | `boolean` | True while on home; the frame loop stops rescheduling. |

Existing state it touches: `stream`, `detector` (kept across visits), `loopRunning`, `clock.status`.

### Transitions

```text
          tap "Start training"                       camera + model ready
 home ───────────────────────────▶ training(starting) ─────────────────────▶ training(live)
  ▲                                     │ error (denied / no camera / insecure)        │
  │                                     ▼                                              │
  │                              training(error) ── Retry ──▶ training(starting)       │
  │                                     │ Home                                         │
  ├─────────────────────────────────────┘                                              │
  │        tap Home / back gesture, no workout running                                 │
  ├────────────────────────────────────────────────────────────────────────────────────┤
  │        tap Home / back gesture, workout running or counting down                   │
  │                       ▼                                                            │
  │              confirm dialog ── "Keep going" ──▶ stays in training(live) ◀───────────┘
  │                       │ "End workout"
  └───────────────────────┘ (workout stopped as with Stop, then camera stopped)
```

Rules:

- Entering `training(starting)` MUST happen inside the tap handler (user gesture for camera, audio,
  speech).
- Leaving `training` for `home` MUST stop all camera tracks and the frame loop; `detector` is kept.
- The summary dialog only opens over `training`; going home closes it.
- Movement choice, mode and WOD settings are left as they were, so returning to training restores
  them (existing `loadSetting`/`saveSetting` behaviour is unchanged).

## Visual identity (design tokens, `src/style.css` `:root`)

| Group | Tokens | Rule |
|---|---|---|
| Surfaces | `--board`, `--slab`, `--ledge` | Flat fills, no gradients or shadows |
| Text | `--chalk`, `--dust` | Body text ≥ 4.5:1 on its surface |
| Signal | `--orange`, `--yellow`, `--red`, `--green` | One accent (orange); others only for state |
| Type | `--font-display`, `--font-body` | Barlow Condensed / Barlow, system fallbacks |
| Shape | `--radius` (2px), `--border` (2px solid `--ledge`) | Hard edges everywhere |
| Texture | `--chalk-dust` | Static SVG noise, home + panel only, never over video |

Values and contrast ratios: [research.md § R4](research.md#r4-visual-identity-gym-chalkboard).

## Copy set

Every user-facing string, on screen or spoken, with its old and new text and the 6-word limit for
live cues: [contracts/copy-deck.md](contracts/copy-deck.md).
