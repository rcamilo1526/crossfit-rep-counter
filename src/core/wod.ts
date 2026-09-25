import { EXERCISES } from './exercises';

export interface WodSegment {
  exerciseId: string;
  reps: number;
}

export interface WodDef {
  name: string;
  type: 'forTime' | 'amrap';
  /** For Time only: rounds to complete. AMRAP repeats until time is up. */
  rounds: number;
  /** AMRAP duration, or the For Time cap. */
  minutes: number;
  segments: WodSegment[];
}

export const PRESETS: WodDef[] = [
  {
    name: 'Cindy',
    type: 'amrap',
    rounds: 1,
    minutes: 20,
    segments: [
      { exerciseId: 'pullup', reps: 5 },
      { exerciseId: 'pushup', reps: 10 },
      { exerciseId: 'squat', reps: 15 },
    ],
  },
  {
    name: 'Quick test',
    type: 'forTime',
    rounds: 2,
    minutes: 5,
    segments: [
      { exerciseId: 'squat', reps: 5 },
      { exerciseId: 'pushup', reps: 5 },
    ],
  },
  {
    name: 'Burpee ladder',
    type: 'forTime',
    rounds: 3,
    minutes: 12,
    segments: [
      { exerciseId: 'burpee', reps: 10 },
      { exerciseId: 'situp', reps: 15 },
      { exerciseId: 'jumpingJack', reps: 20 },
    ],
  },
];

/** Letters-only, lowercase, singular name → exercise id. */
const ALIASES: Record<string, string> = {
  squat: 'squat', airsquat: 'squat', bodyweightsquat: 'squat',
  pushup: 'pushup', pressup: 'pushup',
  situp: 'situp', abmatsitup: 'situp',
  pullup: 'pullup', chinup: 'pullup', kippingpullup: 'pullup',
  lunge: 'lunge', walkinglunge: 'lunge',
  jumpingjack: 'jumpingJack', jack: 'jumpingJack',
  kbswing: 'kbSwing', kettlebellswing: 'kbSwing', americanswing: 'kbSwing', swing: 'kbSwing',
  wallball: 'wallBall', wallballshot: 'wallBall', thruster: 'wallBall',
  burpee: 'burpee',
};

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** Map a free-text movement name ("Air squats", "pull-ups", "thrusters") to an exercise id. */
export function resolveExercise(name: string): string | null {
  const n = letters(name);
  for (const c of [n, n.replace(/s$/, ''), n.replace(/es$/, '')]) {
    if (ALIASES[c]) return ALIASES[c];
    const match = EXERCISES.find((e) => letters(e.id) === c || letters(e.name) === c);
    if (match) return match.id;
  }
  return null;
}

/** Parse "10 pull-ups" style lines. Blank lines are ignored. */
export function parseSegments(text: string): { segments: WodSegment[]; errors: string[] } {
  const segments: WodSegment[] = [];
  const errors: string[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = /^(\d+)\s*(?:x\s+)?(.+)$/i.exec(line);
    if (!m) {
      errors.push(`Line ${i + 1}: write it as "<reps> <movement>", e.g. "10 push-ups"`);
      return;
    }
    const exerciseId = resolveExercise(m[2]);
    const reps = Number(m[1]);
    if (!exerciseId) errors.push(`Line ${i + 1}: unknown movement "${m[2]}"`);
    else if (reps < 1) errors.push(`Line ${i + 1}: reps must be at least 1`);
    else segments.push({ exerciseId, reps });
  });
  if (!segments.length && !errors.length) errors.push('Add at least one movement');
  return { segments, errors };
}

export function formatSegments(segments: WodSegment[], nameOf: (id: string) => string): string {
  return segments.map((s) => `${s.reps} ${nameOf(s.exerciseId)}`).join('\n');
}

export type WodEvent =
  | { type: 'segmentDone'; next: WodSegment }
  | { type: 'roundDone'; round: number }
  | { type: 'finished' };

/** Walks through a WOD's segments and rounds as reps come in. */
export class WodProgress {
  readonly def: WodDef;
  /** 1-based current round. */
  round = 1;
  segIndex = 0;
  repsInSegment = 0;
  totalReps = 0;
  finished = false;
  /** Timestamps at which each round was completed. */
  roundTimes: number[] = [];

  constructor(def: WodDef) {
    this.def = def;
  }

  get current(): WodSegment {
    return this.def.segments[this.segIndex];
  }

  /** The segment after the current one, or null when the For Time WOD ends after it. */
  get upNext(): WodSegment | null {
    if (this.segIndex + 1 < this.def.segments.length) return this.def.segments[this.segIndex + 1];
    if (this.def.type === 'forTime' && this.round >= this.def.rounds) return null;
    return this.def.segments[0];
  }

  get repsPerRound(): number {
    return this.def.segments.reduce((s, seg) => s + seg.reps, 0);
  }

  /** Reps done in the current (unfinished) round. */
  get repsIntoRound(): number {
    return this.def.segments.slice(0, this.segIndex).reduce((s, seg) => s + seg.reps, 0) + this.repsInSegment;
  }

  addRep(t: number): WodEvent[] {
    if (this.finished) return [];
    const events: WodEvent[] = [];
    this.repsInSegment++;
    this.totalReps++;
    if (this.repsInSegment < this.current.reps) return events;

    this.repsInSegment = 0;
    this.segIndex++;
    if (this.segIndex >= this.def.segments.length) {
      this.segIndex = 0;
      this.roundTimes.push(t);
      events.push({ type: 'roundDone', round: this.round });
      if (this.def.type === 'forTime' && this.round >= this.def.rounds) {
        this.finished = true;
        events.push({ type: 'finished' });
        return events;
      }
      this.round++;
    }
    events.push({ type: 'segmentDone', next: this.current });
    return events;
  }

  /** "3 rounds + 12 reps" for AMRAP (or a capped For Time); null for a finished For Time (score = time). */
  roundsPlusReps(): string | null {
    if (this.def.type === 'forTime' && this.finished) return null;
    const rounds = this.round - 1;
    const reps = this.repsIntoRound;
    return `${rounds} ${rounds === 1 ? 'round' : 'rounds'} + ${reps} ${reps === 1 ? 'rep' : 'reps'}`;
  }
}
