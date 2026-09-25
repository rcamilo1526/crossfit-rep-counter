import type { NoRepLogEntry, RepLogEntry } from './workoutClock';

export interface Bucket {
  startMs: number;
  endMs: number;
  reps: number;
}

export interface Break {
  /** When the break started, relative to the workout start. */
  atMs: number;
  durationMs: number;
}

export interface ExerciseSplit {
  exerciseId: string;
  reps: number;
  /** Sum of the time leading up to each of this movement's reps. */
  timeMs: number;
}

export interface Analysis {
  totalReps: number;
  durationMs: number;
  noReps: number;
  repsPerMinute: number;
  /** Time between consecutive reps (the first rep, which includes setup, is excluded). */
  gapsMs: number[];
  avgGapMs: number | null;
  medianGapMs: number | null;
  fastestGapMs: number | null;
  slowestGapMs: number | null;
  bucketMs: number;
  buckets: Bucket[];
  breaks: Break[];
  /** Rep rate in the last third vs the first third, in %; null when too short to say. */
  paceChangePct: number | null;
  splits: ExerciseSplit[];
  insights: string[];
}

export const MIN_BREAK_MS = 4000;

export function analyze(
  reps: RepLogEntry[],
  noReps: NoRepLogEntry[],
  startAt: number,
  endAt: number,
  nameOf: (exerciseId: string) => string = (id) => id,
): Analysis {
  const durationMs = Math.max(0, endAt - startAt);
  const times = reps.map((r) => r.t - startAt);
  const gapsMs = times.slice(1).map((t, i) => t - times[i]);
  const sortedGaps = [...gapsMs].sort((a, b) => a - b);
  const medianGapMs = sortedGaps.length ? median(sortedGaps) : null;
  const avgGapMs = gapsMs.length ? gapsMs.reduce((a, b) => a + b, 0) / gapsMs.length : null;

  const bucketMs = durationMs <= 3 * 60_000 ? 15_000 : 60_000;
  const buckets: Bucket[] = [];
  for (let s = 0; s < durationMs; s += bucketMs) {
    const e = Math.min(s + bucketMs, durationMs);
    buckets.push({ startMs: s, endMs: e, reps: times.filter((t) => t >= s && (t < e || (e === durationMs && t <= e))).length });
  }

  const breakThreshold = Math.max(MIN_BREAK_MS, 2.5 * (medianGapMs ?? 0));
  const breaks: Break[] = [];
  gapsMs.forEach((g, i) => {
    if (g > breakThreshold) breaks.push({ atMs: times[i], durationMs: g });
  });

  const splitMap = new Map<string, ExerciseSplit>();
  reps.forEach((r, i) => {
    const split = splitMap.get(r.exerciseId) ?? { exerciseId: r.exerciseId, reps: 0, timeMs: 0 };
    split.reps++;
    split.timeMs += i === 0 ? times[0] : times[i] - times[i - 1];
    splitMap.set(r.exerciseId, split);
  });

  const a: Analysis = {
    totalReps: reps.length,
    durationMs,
    noReps: noReps.length,
    repsPerMinute: durationMs > 0 ? (reps.length / durationMs) * 60_000 : 0,
    gapsMs,
    avgGapMs,
    medianGapMs,
    fastestGapMs: sortedGaps[0] ?? null,
    slowestGapMs: sortedGaps.at(-1) ?? null,
    bucketMs,
    buckets,
    breaks,
    paceChangePct: paceChange(times, durationMs),
    splits: [...splitMap.values()],
    insights: [],
  };
  a.insights = insights(a, noReps, nameOf);
  return a;
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function paceChange(times: number[], durationMs: number): number | null {
  if (durationMs < 30_000 || times.length < 6) return null;
  const third = durationMs / 3;
  const first = times.filter((t) => t < third).length;
  const last = times.filter((t) => t >= 2 * third).length;
  if (first === 0) return null;
  return ((last - first) / first) * 100;
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const clockTime = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function insights(a: Analysis, noReps: NoRepLogEntry[], nameOf: (id: string) => string): string[] {
  if (a.totalReps === 0) return ['No reps recorded yet.'];
  const out: string[] = [];

  out.push(
    `${a.totalReps} reps in ${clockTime(a.durationMs)}, ${a.repsPerMinute.toFixed(1)} reps/min` +
      (a.avgGapMs !== null ? `, one rep every ${secs(a.avgGapMs)} on average.` : '.'),
  );

  if (a.fastestGapMs !== null && a.slowestGapMs !== null && a.gapsMs.length >= 2) {
    out.push(`Fastest rep ${secs(a.fastestGapMs)}, slowest ${secs(a.slowestGapMs)}.`);
  }

  if (a.paceChangePct !== null) {
    const pct = Math.round(Math.abs(a.paceChangePct));
    if (a.paceChangePct <= -15) {
      out.push(`Your pace dropped ${pct}% from the first third to the last third. Starting a little slower could keep it steadier.`);
    } else if (a.paceChangePct >= 10) {
      out.push(`You finished ${pct}% faster than you started, a strong negative split.`);
    } else {
      out.push(`Steady pace: the last third was within ${pct}% of the first.`);
    }
  }

  if (a.breaks.length) {
    const longest = a.breaks.reduce((m, b) => (b.durationMs > m.durationMs ? b : m));
    const rest = a.breaks.reduce((s, b) => s + b.durationMs, 0);
    out.push(
      `${a.breaks.length} ${a.breaks.length === 1 ? 'break' : 'breaks'} longer than ${secs(Math.max(MIN_BREAK_MS, 2.5 * (a.medianGapMs ?? 0)))} ` +
        `(longest ${secs(longest.durationMs)} at ${clockTime(longest.atMs)}), ${secs(rest)} of rest in total.`,
    );
  } else if (a.totalReps >= 5) {
    out.push('No breaks: an unbroken effort.');
  }

  if (noReps.length) {
    const byReason = new Map<string, number>();
    for (const n of noReps) byReason.set(n.reason, (byReason.get(n.reason) ?? 0) + 1);
    const detail = [...byReason].map(([r, c]) => `${r} ×${c}`).join(', ');
    out.push(`${noReps.length} no-${noReps.length === 1 ? 'rep' : 'reps'} (${detail}).`);
  }

  if (a.splits.length > 1) {
    out.push(
      'By movement: ' +
        a.splits.map((s) => `${nameOf(s.exerciseId)} ${s.reps} reps in ${clockTime(s.timeMs)}`).join(', ') +
        '.',
    );
  }
  return out;
}
