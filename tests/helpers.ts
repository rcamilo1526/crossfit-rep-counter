import type { Point3 } from '../src/core/landmarks';

export const p = (x: number, y: number, z = 0, visibility = 1): Point3 => ({ x, y, z, visibility });

/** 33 landmarks (hidden by default) with overrides. y points down, as in both MediaPipe spaces. */
export function pose(overrides: Record<number, Point3>, defaultVisibility = 0.1): Point3[] {
  return Array.from({ length: 33 }, (_, i) => overrides[i] ?? p(0, 0, 0, defaultVisibility));
}

/** Feed values (with optional gates) at 20 fps and collect events. */
export function feed<E>(
  update: (v: number | null, t: number, gates?: { bottomOk?: boolean; topOk?: boolean }) => E | null,
  frames: Array<number | null | [number, { bottomOk?: boolean; topOk?: boolean }]>,
  frameMs = 50,
): E[] {
  const events: E[] = [];
  frames.forEach((f, i) => {
    const e = Array.isArray(f) ? update(f[0], i * frameMs, f[1]) : update(f, i * frameMs);
    if (e) events.push(e);
  });
  return events;
}

/** Linear ramp from a to b over n frames (inclusive). */
export function ramp(a: number, b: number, n = 10): number[] {
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}
