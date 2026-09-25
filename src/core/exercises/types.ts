import type { Point3 } from '../landmarks';
import type { RepCounterConfig } from '../repCounter';

export type Side = 'left' | 'right' | 'both';

export type Measurement =
  | { ok: true; value: number; side: Side; bottomOk?: boolean; topOk?: boolean }
  | { ok: false; hint: string };

export interface ExerciseDef {
  id: string;
  name: string;
  /** Label for the tracked metric in the debug panel. */
  metricLabel: string;
  /** Camera placement advice shown before starting. */
  setupHint: string;
  /** Phase label shown before the first lockout is detected. */
  startLabel: string;
  config: RepCounterConfig;
  /** `image` = normalized landmarks (carry visibility), `world` = metric 3D landmarks. */
  measure(image: Point3[], world: Point3[]): Measurement;
}
