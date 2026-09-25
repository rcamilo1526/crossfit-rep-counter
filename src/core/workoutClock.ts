// Workout timing state machine: idle → countdown → running → finished.
// Framework-free; the UI calls tick() on an interval and reacts to the returned events.

export type ClockMode =
  | { kind: 'free' }
  | { kind: 'amrap'; durationMs: number }
  | { kind: 'forTime'; targetReps?: number; capMs?: number };

export type ClockStatus = 'idle' | 'countdown' | 'running' | 'finished';

export type FinishReason = 'time' | 'target' | 'cap' | 'stopped';

export type ClockEvent =
  | { type: 'countdown'; secondsLeft: number }
  | { type: 'go' }
  | { type: 'finished'; reason: FinishReason };

export interface RepLogEntry {
  /** Absolute timestamp (ms, same clock as `now`). */
  t: number;
  exerciseId: string;
}

export interface NoRepLogEntry extends RepLogEntry {
  reason: string;
}

export class WorkoutClock {
  mode: ClockMode;
  status: ClockStatus = 'idle';
  reps: RepLogEntry[] = [];
  noReps: NoRepLogEntry[] = [];
  finishReason: FinishReason | null = null;

  private countdownMs: number;
  private countdownStart = 0;
  private goAt: number | null = null;
  private endAt = 0;
  private lastSecondShown = -1;

  constructor(mode: ClockMode = { kind: 'free' }, countdownMs = 3000) {
    this.mode = mode;
    this.countdownMs = countdownMs;
  }

  setMode(mode: ClockMode): void {
    this.mode = mode;
    this.reset();
  }

  reset(): void {
    this.status = 'idle';
    this.reps = [];
    this.noReps = [];
    this.finishReason = null;
    this.goAt = null;
    this.endAt = 0;
    this.lastSecondShown = -1;
  }

  get isTimed(): boolean {
    return this.mode.kind !== 'free';
  }

  /** Free mode counts any time; timed modes only between GO and finish. */
  get acceptsReps(): boolean {
    return this.mode.kind === 'free' ? this.status !== 'finished' : this.status === 'running';
  }

  /** Start of the effort: GO for timed modes, first rep for free counting. */
  get startedAt(): number | null {
    if (this.goAt !== null) return this.goAt;
    return this.reps[0]?.t ?? null;
  }

  start(now: number): void {
    this.reset();
    if (this.mode.kind === 'free') return;
    this.status = 'countdown';
    this.countdownStart = now;
  }

  stop(now: number): ClockEvent | null {
    if (this.status !== 'running' && this.status !== 'countdown') return null;
    return this.finish(now, 'stopped');
  }

  tick(now: number): ClockEvent[] {
    const events: ClockEvent[] = [];
    if (this.status === 'countdown') {
      const goAt = this.countdownStart + this.countdownMs;
      if (now >= goAt) {
        this.status = 'running';
        this.goAt = goAt;
        events.push({ type: 'go' });
      } else {
        const secondsLeft = Math.ceil((goAt - now) / 1000);
        if (secondsLeft !== this.lastSecondShown) {
          this.lastSecondShown = secondsLeft;
          events.push({ type: 'countdown', secondsLeft });
        }
      }
    }
    if (this.status === 'running') {
      const limit = this.mode.kind === 'amrap' ? this.mode.durationMs : this.mode.kind === 'forTime' ? this.mode.capMs : undefined;
      const goAt = this.goAt ?? now;
      if (limit !== undefined && now >= goAt + limit) {
        events.push(this.finish(goAt + limit, this.mode.kind === 'amrap' ? 'time' : 'cap'));
      }
    }
    return events;
  }

  /** Log a rep. Returns whether it was accepted and the finish event if it completed the workout. */
  addRep(now: number, exerciseId: string): { accepted: boolean; finished: ClockEvent | null } {
    if (!this.acceptsReps) return { accepted: false, finished: null };
    this.reps.push({ t: now, exerciseId });
    const target = this.mode.kind === 'forTime' ? this.mode.targetReps : undefined;
    const finished = target !== undefined && this.reps.length >= target ? this.finish(now, 'target') : null;
    return { accepted: true, finished };
  }

  addNoRep(now: number, exerciseId: string, reason: string): void {
    if (this.acceptsReps) this.noReps.push({ t: now, exerciseId, reason });
  }

  /** Programmatic finish, e.g. when a WOD is complete. */
  complete(now: number): ClockEvent | null {
    return this.status === 'running' ? this.finish(now, 'target') : null;
  }

  elapsedMs(now: number): number {
    if (this.status === 'running') return now - (this.goAt ?? now);
    if (this.status === 'finished' && this.goAt !== null) return this.endAt - this.goAt;
    if (this.mode.kind === 'free' && this.reps.length) return (this.status === 'finished' ? this.endAt : now) - this.reps[0].t;
    return 0;
  }

  /** What the big clock shows: time remaining for AMRAP, elapsed otherwise. */
  displayMs(now: number): number {
    if (this.mode.kind === 'amrap') {
      return this.status === 'idle' || this.status === 'countdown'
        ? this.mode.durationMs
        : Math.max(0, this.mode.durationMs - this.elapsedMs(now));
    }
    return this.elapsedMs(now);
  }

  private finish(at: number, reason: FinishReason): ClockEvent {
    this.status = 'finished';
    this.finishReason = reason;
    this.endAt = at;
    this.goAt ??= this.reps[0]?.t ?? at;
    return { type: 'finished', reason };
  }
}
