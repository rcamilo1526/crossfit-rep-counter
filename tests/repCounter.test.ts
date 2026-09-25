import { describe, expect, it } from 'vitest';
import { RepCounter, type RepEvent } from '../src/core/repCounter';
import { squat as squatDef } from '../src/core/exercises/squat';

const SQUAT_CONFIG = squatDef.config;

const FRAME_MS = 50; // 20 fps

/** Feed a sequence of knee angles; returns emitted events. */
function run(counter: RepCounter, angles: (number | null)[], start = 0): RepEvent[] {
  const events: RepEvent[] = [];
  angles.forEach((a, i) => {
    const e = counter.update(a, start + i * FRAME_MS);
    if (e) events.push(e);
  });
  return events;
}

/** One squat: stand → descend to `bottom` → stand. ~1.5 s at 20 fps. */
function squat(bottom = 80): number[] {
  const down = Array.from({ length: 12 }, (_, i) => 175 - ((175 - bottom) * i) / 11);
  return [175, 175, 175, ...down, bottom, bottom, ...[...down].reverse(), 175, 175, 175];
}

describe('RepCounter (squat)', () => {
  it('waits for a standing position before counting', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    run(c, [80, 80, 80, 80]);
    expect(c.phase).toBe('waiting');
    expect(c.count).toBe(0);
  });

  it('counts clean reps', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    const seq = [...squat(), ...squat(), ...squat()];
    const events = run(c, seq);
    expect(c.count).toBe(3);
    expect(events.filter((e) => e.type === 'rep')).toHaveLength(3);
  });

  it('flags shallow squats as no-rep', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    const events = run(c, [...squat(120), ...squat(80)]);
    expect(c.count).toBe(1);
    expect(events[0]).toEqual({ type: 'no-rep', reason: 'Go deeper' });
  });

  it('ignores small wobbles while standing', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    const events = run(c, [175, 175, 170, 165, 158, 162, 168, 175]);
    expect(c.count).toBe(0);
    expect(events).toHaveLength(0);
  });

  it('does not double count jitter around the bottom threshold', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    const jittery = [175, 175, 150, 120, 101, 99, 102, 98, 101, 97, 99, 120, 150, 170, 175, 175];
    run(c, jittery);
    expect(c.count).toBe(1);
  });

  it('holds state through missing frames', () => {
    const c = new RepCounter(SQUAT_CONFIG);
    const seq = squat();
    seq.splice(15, 0, null as unknown as number, null as unknown as number);
    run(c, seq);
    expect(c.count).toBe(1);
  });

  it('rejects reps faster than minRepMs', () => {
    const c = new RepCounter({ ...SQUAT_CONFIG, minRepMs: 5000 });
    run(c, squat());
    expect(c.count).toBe(0);
  });
});
