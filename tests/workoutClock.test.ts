import { describe, expect, it } from 'vitest';
import { WorkoutClock } from '../src/core/workoutClock';

describe('WorkoutClock', () => {
  it('free mode accepts reps immediately and measures from the first rep', () => {
    const c = new WorkoutClock({ kind: 'free' });
    expect(c.acceptsReps).toBe(true);
    c.addRep(1000, 'squat');
    c.addRep(3000, 'squat');
    expect(c.reps).toHaveLength(2);
    expect(c.elapsedMs(5000)).toBe(4000);
  });

  it('counts down 3-2-1 then GO, ignoring reps during the countdown', () => {
    const c = new WorkoutClock({ kind: 'amrap', durationMs: 60_000 });
    c.start(0);
    expect(c.tick(0)).toEqual([{ type: 'countdown', secondsLeft: 3 }]);
    expect(c.tick(500)).toEqual([]);
    expect(c.addRep(900, 'squat').accepted).toBe(false);
    expect(c.tick(1000)).toEqual([{ type: 'countdown', secondsLeft: 2 }]);
    expect(c.tick(2000)).toEqual([{ type: 'countdown', secondsLeft: 1 }]);
    expect(c.tick(3000)).toEqual([{ type: 'go' }]);
    expect(c.status).toBe('running');
    expect(c.addRep(4000, 'squat').accepted).toBe(true);
  });

  it('AMRAP finishes when time is up and shows remaining time', () => {
    const c = new WorkoutClock({ kind: 'amrap', durationMs: 10_000 }, 0);
    c.start(0);
    c.tick(0);
    expect(c.displayMs(4000)).toBe(6000);
    c.addRep(2000, 'squat');
    expect(c.tick(10_500)).toEqual([{ type: 'finished', reason: 'time' }]);
    expect(c.addRep(11_000, 'squat').accepted).toBe(false);
    expect(c.reps).toHaveLength(1);
    expect(c.elapsedMs(20_000)).toBe(10_000);
  });

  it('For Time finishes on the target rep and freezes the clock', () => {
    const c = new WorkoutClock({ kind: 'forTime', targetReps: 3 }, 0);
    c.start(0);
    c.tick(0);
    c.addRep(1000, 'squat');
    c.addRep(2000, 'squat');
    const r = c.addRep(3500, 'squat');
    expect(r.finished).toEqual({ type: 'finished', reason: 'target' });
    expect(c.elapsedMs(9999)).toBe(3500);
  });

  it('For Time respects the time cap', () => {
    const c = new WorkoutClock({ kind: 'forTime', targetReps: 100, capMs: 5000 }, 0);
    c.start(0);
    c.tick(0);
    expect(c.tick(6000)).toEqual([{ type: 'finished', reason: 'cap' }]);
  });

  it('can be stopped manually', () => {
    const c = new WorkoutClock({ kind: 'forTime', targetReps: 10 }, 0);
    c.start(0);
    c.tick(0);
    expect(c.stop(2000)).toEqual({ type: 'finished', reason: 'stopped' });
    expect(c.status).toBe('finished');
  });

  it('reset clears the log', () => {
    const c = new WorkoutClock({ kind: 'free' });
    c.addRep(1, 'squat');
    c.addNoRep(2, 'squat', 'Go deeper');
    c.reset();
    expect(c.reps).toHaveLength(0);
    expect(c.noReps).toHaveLength(0);
  });
});
