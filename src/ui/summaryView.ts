import type { Analysis } from '../core/analysis';
import { formatSeconds, formatTime } from './format';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface SummaryElements {
  tiles: HTMLElement;
  chartTitle: HTMLElement;
  chart: HTMLElement;
  tip: HTMLElement;
  table: HTMLTableElement;
  insights: HTMLElement;
}

export function renderSummary(a: Analysis, els: SummaryElements, nameOf: (id: string) => string): void {
  renderTiles(a, els.tiles);
  const unit = a.bucketMs === 60_000 ? 'minute' : '15 s';
  els.chartTitle.textContent = `Reps per ${unit}`;
  renderChart(a, els.chart, els.tip);
  renderTable(a, els.table, nameOf);
  els.insights.replaceChildren(
    ...a.insights.map((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }),
  );
}

function renderTiles(a: Analysis, host: HTMLElement): void {
  const tiles: Array<[string, string]> = [
    ['Reps', String(a.totalReps)],
    ['Time', formatTime(a.durationMs)],
    ['Reps / min', a.repsPerMinute.toFixed(1)],
    ['Avg per rep', a.avgGapMs !== null ? formatSeconds(a.avgGapMs) : '—'],
    ['Breaks', String(a.breaks.length)],
    ['No-reps', String(a.noReps)],
  ];
  host.replaceChildren(
    ...tiles.map(([label, value]) => {
      const div = document.createElement('div');
      div.className = 'tile';
      div.innerHTML = `<div class="tile-value"></div><div class="tile-label"></div>`;
      div.querySelector('.tile-value')!.textContent = value;
      div.querySelector('.tile-label')!.textContent = label;
      return div;
    }),
  );
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** Bar with a 4px rounded data-end, square at the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

function niceMax(v: number): number {
  if (v <= 5) return 5;
  const step = v <= 20 ? 5 : 10;
  return Math.ceil(v / step) * step;
}

function renderChart(a: Analysis, host: HTMLElement, tip: HTMLElement): void {
  const W = 600;
  const H = 200;
  const m = { top: 20, right: 8, bottom: 24, left: 30 };
  const plotW = W - m.left - m.right;
  const plotH = H - m.top - m.bottom;
  const n = Math.max(1, a.buckets.length);
  const max = niceMax(Math.max(0, ...a.buckets.map((b) => b.reps)));
  const band = plotW / n;
  const barW = Math.max(2, Math.min(band - 2, 36));
  const y = (v: number) => m.top + plotH - (v / max) * plotH;

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Reps over time' });

  for (const v of [0, max / 2, max]) {
    root.append(svg('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v), class: v === 0 ? 'axis' : 'grid' }));
    const label = svg('text', { x: m.left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' });
    label.textContent = String(v);
    root.append(label);
  }

  const labelEvery = Math.ceil(n / 8);
  const peak = Math.max(...a.buckets.map((b) => b.reps));
  let peakLabeled = false;
  a.buckets.forEach((b, i) => {
    const x = m.left + i * band + (band - barW) / 2;
    if (b.reps > 0) root.append(svg('path', { d: barPath(x, y(b.reps), barW, y(0) - y(b.reps)), class: 'bar' }));

    if (i % labelEvery === 0) {
      const t = svg('text', { x: m.left + i * band + band / 2, y: H - 6, 'text-anchor': 'middle', class: 'tick' });
      t.textContent = formatTime(b.startMs);
      root.append(t);
    }
    // Selective direct label: the peak bucket only.
    if (b.reps === peak && peak > 0 && !peakLabeled) {
      peakLabeled = true;
      const t = svg('text', { x: x + barW / 2, y: y(b.reps) - 6, 'text-anchor': 'middle', class: 'value' });
      t.textContent = String(b.reps);
      root.append(t);
    }

    // Hit target: the whole column, bigger than the bar.
    const hit = svg('rect', { x: m.left + i * band, y: m.top, width: band, height: plotH, class: 'hit' });
    const partial = b.endMs - b.startMs < a.bucketMs;
    const text = `${formatTime(b.startMs)}–${formatTime(b.endMs)}${partial ? ' (partial)' : ''}: ${b.reps} ${b.reps === 1 ? 'rep' : 'reps'}`;
    hit.addEventListener('pointerenter', () => {
      tip.textContent = text;
      tip.hidden = false;
      const box = host.getBoundingClientRect();
      const scale = box.width / W;
      tip.style.left = `${(m.left + i * band + band / 2) * scale}px`;
      tip.style.top = `${y(b.reps) * scale}px`;
    });
    hit.addEventListener('pointerleave', () => (tip.hidden = true));
    root.append(hit);
  });

  host.replaceChildren(root);
}

function renderTable(a: Analysis, table: HTMLTableElement, nameOf: (id: string) => string): void {
  const rows = a.buckets.map((b) => [`${formatTime(b.startMs)}–${formatTime(b.endMs)}`, String(b.reps)]);
  const splitRows = a.splits.map((s) => [nameOf(s.exerciseId), `${s.reps} reps · ${formatTime(s.timeMs)}`]);
  const section = (head: [string, string], body: string[][]) =>
    `<thead><tr><th>${head[0]}</th><th>${head[1]}</th></tr></thead><tbody>${body
      .map(([c1, c2]) => `<tr><td>${escape(c1)}</td><td>${escape(c2)}</td></tr>`)
      .join('')}</tbody>`;
  table.innerHTML = section(['Interval', 'Reps'], rows) + (splitRows.length > 1 ? section(['Movement', 'Split'], splitRows) : '');
}

function escape(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
