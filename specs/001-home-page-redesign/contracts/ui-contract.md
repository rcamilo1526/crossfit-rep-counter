# Contract: Screens and DOM

The app's only external interface is its UI. This contract fixes what the redesign MUST keep and
what it adds, so `main.ts` wiring and manual tests stay valid.

## Preserved (MUST NOT be renamed or removed)

Every element id that `src/main.ts` or `src/ui/summaryView.ts` looks up with `$()` today keeps its id
and element type, including: `stage`, `video`, `overlay`, `hint`, `countdown`, `start-screen`,
`setup-hint`, `start-btn`, `status`, `panel`, `exercise-picker`, `wod-status`, `wod-round`,
`wod-current`, `count`, `count-target`, `phase`, `clock`, `wod-next`, `feedback`, `mode-select`,
`minutes-field`, `minutes-input`, `target-field`, `target-input`, `wod-builder`, `wod-preset`,
`wod-type`, `wod-rounds-field`, `wod-rounds`, `wod-minutes-label`, `wod-minutes`, `wod-text`,
`wod-error`, `workout-btn`, `reset-btn`, `flip-btn`, `summary-btn`, `voice-toggle`,
`skeleton-toggle`, `multi-toggle`, `debug`, `dbg-*`, `summary`, `summary-close`, `summary-tiles`,
`chart-title`, `summary-chart`, `chart-tip`, `summary-insights`, `summary-table`.

Also preserved: `playsinline muted` on `#video`; the `.mirrored` class on `#stage`; the global
`[hidden]` rule; `role="radiogroup"` on the picker and `aria-checked` on its buttons; `option`
values of `#mode-select` and `#wod-type` (`free`, `amrap`, `forTime`, `wod`).

`#start-btn` stays in the overlay as the **Retry** button; its click handler is unchanged.

## Added

| Id | Element | Purpose |
|---|---|---|
| `home` | `<section>` | Home screen, sibling of `#app`, visible on load |
| `home-start` | `<button>` | Primary action: show training and call `ensureStarted()` |
| `home-unsupported` | `<p hidden>` | Shown when `navigator.mediaDevices` is missing or not a secure context |
| `home-btn` | `<button>` | In `#panel` header: return home |
| `leave-dialog` | `<dialog>` | Confirm leaving during a workout |
| `leave-confirm` / `leave-cancel` | `<button>` | "End workout" / "Keep going" |

On load: `#home` visible, `#app` `hidden`. Exactly one of them is visible at any time.

## Behaviour

| Trigger | Precondition | Result |
|---|---|---|
| Load | — | `#home` shown, no `getUserMedia` call, no model load |
| Click `#home-start` | supported | `#home` hidden, `#app` shown, `history.pushState`, `ensureStarted()` in the same handler; on success `speak('Ready')` |
| Click `#home-start` | unsupported | Stays home, `#home-unsupported` shown |
| Click `#home-btn` or `popstate` | no workout running | `stopCamera()`, summary closed, `#app` hidden, `#home` shown |
| Click `#home-btn` or `popstate` | workout running or counting down | `#leave-dialog` opens; confirm = stop workout as the Stop button does, then as above; cancel = stay (re-push history state if it came from `popstate`) |
| Click `#start-btn` (Retry) | on training, error shown | `ensureStarted()` as today |
| Tab hidden | training | Inference paused as today |

## Visual contract

- Tokens and contrast: [research.md § R4–R5](../research.md#r4-visual-identity-gym-chalkboard).
- Forbidden on every screen (FR-010): gradients other than the static chalk-dust texture,
  `backdrop-filter`, translucent blurred cards, `box-shadow` glows, border radius > 2 px, sparkle or
  wand icons, purple or blue accents.
- The rep count (`#count`) keeps at least its current size (`clamp(6rem, 18vw, 11rem)`) in the
  display face.
- `prefers-reduced-motion: reduce` disables all transitions and animations on the home page.
- Every interactive element has a visible `:focus-visible` outline (2 px `--orange`).
