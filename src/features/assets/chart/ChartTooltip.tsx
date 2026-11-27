import type { SeriesPoint } from '@/cdf/types';
import { formatNumber, formatTimestamp } from '@/lib/format';

type ChartTooltipProps = {
  active?: boolean;
  /** Entries recharts passes for the hovered x position; each carries the plotted point. */
  payload?: ReadonlyArray<{ payload?: unknown }>;
  unit: string | null;
  seriesName: string;
};

function isSeriesPoint(value: unknown): value is SeriesPoint {
  return (
    typeof value === 'object' &&
    value !== null &&
    'timestamp' in value &&
    typeof value.timestamp === 'number' &&
    'value' in value &&
    typeof value.value === 'number'
  );
}

/**
 * Readout for the point under the crosshair: the value leads, the series name and time follow.
 * The series is keyed with a short line in its colour; the text itself stays in text tokens.
 */
export function ChartTooltip({ active, payload, unit, seriesName }: ChartTooltipProps) {
  const point = payload?.map((entry) => entry.payload).find(isSeriesPoint);
  if (!active || !point) return null;

  const value = point.label ?? (unit ? `${formatNumber(point.value)} ${unit}` : formatNumber(point.value));

  return (
    <div
      role="tooltip"
      className="rounded-md border border-default bg-popover-background px-3 py-2 text-popover-foreground shadow-md"
    >
      <p className="text-base font-semibold">{value}</p>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
        <span aria-hidden className="inline-block h-0.5 w-4 rounded-full bg-chart-1-450" />
        <span>{seriesName}</span>
      </p>
      <p className="text-sm text-muted-foreground">{formatTimestamp(point.timestamp)}</p>
    </div>
  );
}
