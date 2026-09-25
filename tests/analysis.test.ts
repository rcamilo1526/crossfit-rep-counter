import { describe, expect, it } from 'vitest';
import { analyze } from '../src/core/analysis';

const reps = (times: number[], id = 'squat') => times.map((t) => ({ t, exerciseId: id }));

describe('analyze', () => {
  it('handles an empty log', () => {
    const a = analyze([], [], 0, 60_000);
    expect(a.totalReps).toBe(0);
    expect(a.avgGapMs).toBeNull();
    expect(a.insights).toEqual(['No reps recorded yet.']);
    expect(a.buckets).toHaveLength(4);
  });

  it('computes gaps, rate and buckets', () => {
    const a = analyze(reps([2000, 4000, 6000, 8000, 10_000]), [], 0, 60_000);
    expect(a.gapsMs).toEqual([2000, 2000, 2000, 2000]);
    expect(a.avgGapMs).toBe(2000);
    expect(a.medianGapMs).toBe(2000);
    expect(a.repsPerMinute).toBeCloseTo(5);
    expect(a.buckets.map((b) => b.reps)).toEqual([5, 0, 0, 0]);
  });

  it('finds breaks longer than max(4 s, 2.5× median)', () => {
    const a = analyze(reps([2000, 4000, 6000, 16_000, 18_000, 20_000]), [], 0, 30_000);
    expect(a.breaks).toEqual([{ atMs: 6000, durationMs: 10_000 }]);
    expect(a.insights.some((s) => s.includes('1 break longer than'))).toBe(true);
  });

  it('detects a pace drop between the first and last third', () => {
    // 60 s: 10 reps in the first 20 s, 4 in the last 20 s.
    const first = Array.from({ length: 10 }, (_, i) => 1000 + i * 1900);
    const middle = [25_000, 30_000, 35_000];
    const last = [42_000, 48_000, 54_000, 59_000];
    const a = analyze(reps([...first, ...middle, ...last]), [], 0, 60_000);
    expect(a.paceChangePct).toBeCloseTo(-60);
    expect(a.insights.some((s) => s.includes('pace dropped 60%'))).toBe(true);
  });

  it('summarises no-reps by reason and splits by movement', () => {
    const log = [...reps([1000, 3000], 'squat'), ...reps([6000, 8000], 'pushup')];
    const noReps = [
      { t: 2000, exerciseId: 'squat', reason: 'Go deeper' },
      { t: 2500, exerciseId: 'squat', reason: 'Go deeper' },
    ];
    const a = analyze(log, noReps, 0, 10_000, (id) => id.toUpperCase());
    expect(a.splits).toEqual([
      { exerciseId: 'squat', reps: 2, timeMs: 3000 },
      { exerciseId: 'pushup', reps: 2, timeMs: 5000 },
    ]);
    expect(a.insights).toContain('2 no-reps (Go deeper ×2).');
    expect(a.insights.at(-1)).toBe('By movement: SQUAT 2 reps in 0:03, PUSHUP 2 reps in 0:05.');
  });

  it('uses 1-minute buckets for longer workouts', () => {
    const a = analyze(reps([30_000, 90_000]), [], 0, 5 * 60_000);
    expect(a.bucketMs).toBe(60_000);
    expect(a.buckets).toHaveLength(5);
  });
});
