import { angleDeg } from './angles';
import type { Point3 } from './landmarks';

// Body measurements shared by exercise definitions. World landmarks: meters, y points down, x/z horizontal.

/** Torso tilt from horizontal in degrees: ~0 lying/plank, ~90 standing. */
export function torsoTiltDeg(shoulder: Point3, hip: Point3): number {
  const dy = Math.abs(shoulder.y - hip.y);
  const dxz = Math.hypot(shoulder.x - hip.x, shoulder.z - hip.z);
  return (Math.atan2(dy, dxz) * 180) / Math.PI;
}

/** Arm raise: angle between torso (shoulder→hip) and arm (shoulder→wrist). ~15° arms down, ~170° overhead. */
export function armRaiseDeg(hip: Point3, shoulder: Point3, wrist: Point3): number {
  return angleDeg(hip, shoulder, wrist);
}

/** Hip angle (shoulder-hip-knee): ~180° standing tall, small when folded. */
export function hipAngleDeg(shoulder: Point3, hip: Point3, knee: Point3): number {
  return angleDeg(shoulder, hip, knee);
}

/** Horizontal (x/z) distance between two points. */
export function horizontalDist(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** In image coordinates y grows downward, so "above" means smaller y. */
export function isAbove(a: Point3, b: Point3): boolean {
  return a.y < b.y;
}
