import { describe, expect, it } from 'vitest';
import { RepCounter, type RepCounterConfig, type RepEvent } from '../src/core/repCounter';
import { feed, ramp } from './helpers';

const cfg: RepCounterConfig = {
  downThreshold: 100,
  upThreshold: 160,
  partialThreshold: 140,
  partialReason: 'Partial',
  topReason: 'No lockout',
  dwellFrames: 2,
  minRepMs: 300,
};

type Frame = number | [number, { bottomOk?: boolean; topOk?: boolean }];
const withGates = (values: number[], gates: { bottomOk?: boolean; topOk?: boolean }): Frame[] =>
  values.map((v) => [v, gates]);

describe('RepCounter gates', () => {
  it('bottomOk=false keeps the bottom from counting and reports a partial rep', () => {
    const c = new RepCounter(cfg);
    const frames: Frame[] = [170, 170, ...withGates([...ramp(170, 80), 80, ...ramp(80, 170)], { bottomOk: false }), 170, 170];
    const events = feed<RepEvent>((v, t, g) => c.update(v, t, g), frames);
    expect(c.count).toBe(0);
    expect(events).toEqual([{ type: 'no-rep', reason: 'Partial' }]);
  });

  it('topOk=false delays the count until the finish is reached', () => {
    const c = new RepCounter(cfg);
    const frames: Frame[] = [
      170, 170, ...ramp(170, 80), 80,
      ...withGates([...ramp(80, 170), 170, 170], { topOk: false }), // stood up, arms not overhead yet
      ...withGates([170, 170], { topOk: true }), // arms overhead → counts
    ];
    feed<RepEvent>((v, t, g) => c.update(v, t, g), frames);
    expect(c.count).toBe(1);
  });

  it('reports the top reason when going back down without the finish', () => {
    const c = new RepCounter(cfg);
    const frames: Frame[] = [
      170, 170, ...ramp(170, 80), 80,
      ...withGates([...ramp(80, 170), 170], { topOk: false }),
      ...withGates([...ramp(170, 80), 80], { topOk: false }),
    ];
    const events = feed<RepEvent>((v, t, g) => c.update(v, t, g), frames);
    expect(c.count).toBe(0);
    expect(events).toEqual([{ type: 'no-rep', reason: 'No lockout' }]);
  });
});
