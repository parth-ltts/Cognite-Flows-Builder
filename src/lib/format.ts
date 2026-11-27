const EMPTY = '—';

export function formatTimestamp(epochMs: number | null): string {
  if (epochMs === null) return EMPTY;
  return new Date(epochMs).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function formatText(value: string | null): string {
  return value && value.length > 0 ? value : EMPTY;
}

export type AxisTimeStyle = 'time' | 'day' | 'month';

const AXIS_FORMATS: Record<AxisTimeStyle, Intl.DateTimeFormat> = {
  time: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }),
  day: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  month: new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
};

/** Short time-axis label in UTC: `03:04`, `Jan 2` or `Jan 2024`, depending on the span being plotted. */
export function formatAxisTime(epochMs: number, style: AxisTimeStyle): string {
  return AXIS_FORMATS[style].format(epochMs);
}

const NUMBER_FORMAT =new Intl.NumberFormat('en', { maximumSignificantDigits: 4 });
const COUNT_FORMAT = new Intl.NumberFormat('en');

/** An exact whole number with thousands separators (1,234,567): for counts, never rounded. */
export function formatCount(value: number): string {
  return COUNT_FORMAT.format(value);
}

const COMPACT_FORMAT =new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });

/** Readable value with at most four significant digits (1,235 / 42.5 / 0.0001235). */
export function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(value);
}

/** Short form for axis ticks (1.5K / 2M). */
export function formatCompactNumber(value: number): string {
  return COMPACT_FORMAT.format(value);
}
