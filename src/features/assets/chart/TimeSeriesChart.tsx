import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { ChartTooltip } from './ChartTooltip';

import { getPreset, type RangePreset } from '@/cdf/chartRange';
import type { SeriesKind, SeriesPoint } from '@/cdf/types';
import { formatAxisTime, formatCompactNumber } from '@/lib/format';

export const CHART_HEIGHT = 260;

/** Aura chart and surface tokens, as CSS variables so light and dark mode follow the theme. */
const SERIES_COLOR = 'var(--color-chart-1-450)';
const GRIDLINE_COLOR = 'var(--color-chart-gridlines)';
const SURFACE_COLOR = 'var(--color-base-background)';
const AXIS_TEXT = { fill: 'var(--color-muted-foreground)', fontSize: 12 };

type TimeSeriesChartProps = {
  points: SeriesPoint[];
  kind: SeriesKind;
  name: string;
  unit: string | null;
  isStep: boolean;
  range: RangePreset;
  /** Text alternative of the picture (key figures in words). */
  summary: string;
};

/** One line on one axis, 2px, with an end marker; hairline solid grid; crosshair tooltip. */
export function TimeSeriesChart({ points, kind, name, unit, isStep, range, summary }: TimeSeriesChartProps) {
  const axis = getPreset(range).axis;
  const last = points[points.length - 1];

  // A state series has named states: label the y axis with them instead of bare numbers.
  const stateTicks = useMemo(() => {
    if (kind !== 'state') return null;
    const labels = new Map<number, string>();
    for (const point of points) if (point.label) labels.set(point.value, point.label);
    const values = [...new Set(points.map((point) => point.value))].sort((a, b) => a - b);
    const lowest = values[0] ?? 0;
    const highest = values[values.length - 1] ?? 0;
    // Pad half a step around the states so the plot is filled and no empty band is left above them.
    const domain: [number, number] = [lowest - 0.5, highest + 0.5];
    return { values, labels, domain };
  }, [kind, points]);

  return (
    <div role="img" aria-label={summary} data-testid="time-series-chart">
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <AreaChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} syncWithTicks stroke={GRIDLINE_COLOR} strokeWidth={1} />
          <XAxis
            dataKey="timestamp"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(value: number) => formatAxisTime(value, axis)}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={{ stroke: GRIDLINE_COLOR }}
            minTickGap={48}
          />
          <YAxis
            width={56}
            domain={stateTicks ? stateTicks.domain : ['auto', 'auto']}
            ticks={stateTicks?.values}
            tickFormatter={(value: number) => stateTicks?.labels.get(value) ?? formatCompactNumber(value)}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: GRIDLINE_COLOR, strokeWidth: 1 }}
            content={({ active, payload }) => <ChartTooltip active={active} payload={payload} unit={unit} seriesName={name} />}
          />
          <Area
            type={isStep || kind === 'state' ? 'stepAfter' : 'linear'}
            dataKey="value"
            stroke={SERIES_COLOR}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={SERIES_COLOR}
            fillOpacity={0.1}
            dot={false}
            activeDot={{ r: 5, fill: SERIES_COLOR, stroke: SURFACE_COLOR, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {last ? (
            <ReferenceDot x={last.timestamp} y={last.value} r={4} fill={SERIES_COLOR} stroke={SURFACE_COLOR} strokeWidth={2} />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
