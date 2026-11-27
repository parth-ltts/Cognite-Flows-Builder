import type { SeriesKind, SeriesPoint } from './types';

import { formatNumber } from '@/lib/format';

export type SeriesSummary = {
  count: number;
  min: number;
  max: number;
  mean: number;
  first: SeriesPoint;
  last: SeriesPoint;
  /** Last value minus first value. */
  change: number;
};

/** Key figures of the plotted points, or null when there are none. */
export function summarize(points: SeriesPoint[]): SeriesSummary | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;

  let min = first.value;
  let max = first.value;
  let sum = 0;
  for (const { value } of points) {
    min = Math.min(min, value);
    max = Math.max(max, value);
    sum += value;
  }
  return { count: points.length, min, max, mean: sum / points.length, first, last, change: last.value - first.value };
}

type DescribeArgs = {
  name: string;
  unit: string | null;
  kind: SeriesKind;
  summary: SeriesSummary | null;
  /** Reads naturally after "over", e.g. "the last 24 hours". */
  rangeDescription: string;
};

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** A sentence a screen reader (or anyone skimming) can use instead of the picture. */
export function describeSeries({ name, unit, kind, summary, rangeDescription }: DescribeArgs): string {
  if (!summary) return `${name} has no datapoints in ${rangeDescription}.`;

  const withUnit = (value: number) => (unit ? `${formatNumber(value)} ${unit}` : formatNumber(value));
  const heading = `${name} over ${rangeDescription}`;

  if (kind === 'state') {
    const state = summary.last.label ?? formatNumber(summary.last.value);
    return `${heading}: ${plural(summary.count, 'reading')}. Last state ${state}.`;
  }

  const range = `${plural(summary.count, 'point')}, from ${withUnit(summary.min)} to ${withUnit(summary.max)}, average ${withUnit(summary.mean)}`;
  const last = `Last value ${withUnit(summary.last.value)}`;
  if (summary.count === 1) return `${heading}: ${plural(summary.count, 'point')}. ${last}.`;

  const trend =
    summary.change === 0
      ? 'unchanged'
      : `${summary.change > 0 ? 'up' : 'down'} ${withUnit(Math.abs(summary.change))}`;
  return `${heading}: ${range}. ${last}, ${trend} from the first point.`;
}
