import type { AxisTimeStyle } from '@/lib/format';

export type RangePreset = '1h' | '24h' | '7d' | '30d' | '90d' | '1y';

type PresetDefinition = {
  value: RangePreset;
  /** Short label for the range control. */
  label: string;
  /** Reads naturally after "the last", e.g. "the last 24 hours". */
  description: string;
  /** The length of the window, e.g. "24 hours". */
  span: string;
  ms: number;
  /** Aggregate bucket size, chosen so each preset plots a readable number of points. */
  granularity: string;
  /** How the time axis is labelled for this span. */
  axis: AxisTimeStyle;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const RANGE_PRESETS: readonly PresetDefinition[] = [
  { value: '1h', label: '1h', description: 'the last hour', span: '1 hour', ms: HOUR, granularity: '1m', axis: 'time' },
  { value: '24h', label: '24h', description: 'the last 24 hours', span: '24 hours', ms: DAY, granularity: '15m', axis: 'time' },
  { value: '7d', label: '7d', description: 'the last 7 days', span: '7 days', ms: 7 * DAY, granularity: '2h', axis: 'day' },
  { value: '30d', label: '30d', description: 'the last 30 days', span: '30 days', ms: 30 * DAY, granularity: '6h', axis: 'day' },
  { value: '90d', label: '90d', description: 'the last 90 days', span: '90 days', ms: 90 * DAY, granularity: '1d', axis: 'day' },
  { value: '1y', label: '1y', description: 'the last year', span: '1 year', ms: 365 * DAY, granularity: '3d', axis: 'month' },
];

export const DEFAULT_RANGE: RangePreset = '24h';

export function isRangePreset(value: unknown): value is RangePreset {
  return RANGE_PRESETS.some((preset) => preset.value === value);
}

const FALLBACK_PRESET: PresetDefinition = { value: '24h', label: '24h', description: 'the last 24 hours', span: '24 hours', ms: DAY, granularity: '15m', axis: 'time' };

export function getPreset(value: RangePreset): PresetDefinition {
  return RANGE_PRESETS.find((preset) => preset.value === value) ?? FALLBACK_PRESET;
}

/** The time window of a preset, ending at `end` (epoch milliseconds). */
export function windowFor(value: RangePreset, end: number): { start: number; end: number } {
  return { start: end - getPreset(value).ms, end };
}

