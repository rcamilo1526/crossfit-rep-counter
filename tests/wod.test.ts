import { describe, expect, it } from 'vitest';
import { PRESETS, WodProgress, parseSegments, resolveExercise, type WodDef } from '../src/core/wod';
import { EXERCISES } from '../src/core/exercises';

describe('resolveExercise', () => {
  it.each([
    ['air squats', 'squat'],
    ['Push-ups', 'pushup'],
    ['pull ups', 'pullup'],
    ['AbMat sit-ups', 'situp'],
    ['burpees', 'burpee'],
    ['lunges', 'lunge'],
    ['walking lunges', 'lunge'],
    ['wall balls', 'wallBall'],
    ['thrusters', 'wallBall'],
    ['KB swings', 'kbSwing'],
    ['jumping jacks', 'jumpingJack'],
  ])('%s → %s', (name, id) => {
    expect(resolveExercise(name)).toBe(id);
  });

  it('returns null for unknown movements', () => {
    expect(resolveExercise('muscle-ups')).toBeNull();
  });
});

describe('parseSegments', () => {
  it('parses one movement per line, ignoring blanks', () => {
    expect(parseSegments('5 pull-ups\n\n10 push ups\n15 x air squats')).toEqual({
      segments: [
        { exerciseId: 'pullup', reps: 5 },
        { exerciseId: 'pushup', reps: 10 },
        { exerciseId: 'squat', reps: 15 },
      ],
      errors: [],
    });
  });

  it('reports bad lines', () => {
    const r = parseSegments('ten squats\n5 muscle-ups');
    expect(r.segments).toEqual([]);
    expect(r.errors).toHaveLength(2);
    expect(r.errors[1]).toContain('muscle-ups');
  });

  it('requires at least one movement', () => {
    expect(parseSegments('  ').errors).toEqual(['Add at least one movement']);
  });
});

describe('presets', () => {
  it('only use known movements', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const p of PRESETS) for (const s of p.segments) expect(ids.has(s.exerciseId)).toBe(true);
  });
});

const forTime: WodDef = {
  name: 't',
  type: 'forTime',
  rounds: 2,
  minutes: 10,
  segments: [
    { exerciseId: 'squat', reps: 2 },
    { exerciseId: 'pushup', reps: 1 },
  ],
};

describe('WodProgress', () => {
  it('walks segments and rounds, then finishes a For Time WOD', () => {
    const w = new WodProgress(forTime);
    expect(w.current.exerciseId).toBe('squat');
    expect(w.addRep(1)).toEqual([]);
    expect(w.addRep(2)).toEqual([{ type: 'segmentDone', next: { exerciseId: 'pushup', reps: 1 } }]);
    expect(w.upNext).toEqual({ exerciseId: 'squat', reps: 2 });
    expect(w.addRep(3)).toEqual([
      { type: 'roundDone', round: 1 },
      { type: 'segmentDone', next: { exerciseId: 'squat', reps: 2 } },
    ]);
    expect(w.round).toBe(2);
    w.addRep(4);
    w.addRep(5);
    expect(w.upNext).toBeNull();
    expect(w.addRep(6)).toEqual([{ type: 'roundDone', round: 2 }, { type: 'finished' }]);
    expect(w.finished).toBe(true);
    expect(w.addRep(7)).toEqual([]);
    expect(w.totalReps).toBe(6);
    expect(w.roundTimes).toEqual([3, 6]);
    expect(w.roundsPlusReps()).toBeNull();
  });

  it('keeps looping in an AMRAP and scores rounds + reps', () => {
    const w = new WodProgress({ ...forTime, type: 'amrap', rounds: 1 });
    for (let i = 0; i < 7; i++) w.addRep(i);
    expect(w.finished).toBe(false);
    expect(w.round).toBe(3);
    expect(w.repsIntoRound).toBe(1);
    expect(w.roundsPlusReps()).toBe('2 rounds + 1 rep');
  });
});
