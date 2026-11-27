import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TimeSeriesChart } from './TimeSeriesChart';

import { stubChartLayout } from '@/__mocks__/chartLayout';
import type { SeriesPoint } from '@/cdf/types';

const HOUR = 3_600_000;
const START = Date.UTC(2024, 0, 2, 0, 0);

describe(TimeSeriesChart.name, () => {
  beforeEach(() => {
    stubChartLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exposes the chart as an image described by the text summary', () => {
    // Act
    renderChart({ summary: 'Pressure over the last 24 hours: 4 points.' });

    // Assert
    expect(screen.getByRole('img', { name: 'Pressure over the last 24 hours: 4 points.' })).toBeInTheDocument();
  });

  it('draws the series as a line in the Aura chart colour, 2px wide', () => {
    // Act
    const { container } = renderChart();

    // Assert
    const line = container.querySelector('path.recharts-area-curve');
    expect(line).not.toBeNull();
    expect(line?.getAttribute('stroke')).toBe('var(--color-chart-1-450)');
    expect(line?.getAttribute('stroke-width')).toBe('2');
  });

  it('washes the area under the line at about 10% opacity', () => {
    // Act
    const { container } = renderChart();

    // Assert
    expect(container.querySelector('path.recharts-area-area')?.getAttribute('fill-opacity')).toBe('0.1');
  });

  it('marks the last point with a dot of at least 8px, ringed in the surface colour', () => {
    // Act
    const { container } = renderChart();

    // Assert
    const dot = container.querySelector('.recharts-reference-dot circle');
    expect(Number(dot?.getAttribute('r'))).toBeGreaterThanOrEqual(4);
    expect(dot?.getAttribute('stroke')).toBe('var(--color-base-background)');
    expect(dot?.getAttribute('stroke-width')).toBe('2');
  });

  it('draws hairline horizontal gridlines only, in the gridline token', () => {
    // Act
    const { container } = renderChart();

    // Assert
    const gridlines = container.querySelectorAll('.recharts-cartesian-grid-horizontal line');
    expect(gridlines.length).toBeGreaterThan(0);
    expect(gridlines[0]?.getAttribute('stroke')).toBe('var(--color-chart-gridlines)');
    expect(gridlines[0]?.getAttribute('stroke-dasharray')).toBeNull();
    expect(container.querySelector('.recharts-cartesian-grid-vertical')).toBeNull();
  });

  it('uses a step line for step series and state series', () => {
    // Act
    const linear = renderChart();
    const step = renderChart({ isStep: true });
    const state = renderChart({ kind: 'state', points: statePoints() });

    // Assert: a linear line has one vertex per point, a step line two per change (2n - 1)
    expect(vertexCount(linear.container)).toBe(4);
    expect(vertexCount(step.container)).toBe(7);
    expect(vertexCount(state.container)).toBe(5);
  });

  it('labels the y axis of a state series with the state names', () => {
    // Act
    const { container } = renderChart({ kind: 'state', points: statePoints() });

    // Assert
    const labels = [...container.querySelectorAll('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')].map((tick) => tick.textContent);
    expect(labels).toEqual(['OFF', 'ON']);
  });

  it('fits the y axis of a state series to its states, with no empty band above the top state', () => {
    // Act
    const { container } = renderChart({ kind: 'state', points: statePoints() });

    // Assert: one gridline per state, and every gridline sits on a state
    const gridlines = container.querySelectorAll('.recharts-cartesian-grid-horizontal line');
    expect(gridlines).toHaveLength(2);
    const ticks = [...container.querySelectorAll('.recharts-yAxis-tick-labels text')];
    expect(ticks).toHaveLength(2);
  });

  it('keeps a single-state series drawable', () => {
    // Act
    const { container } = renderChart({
      kind: 'state',
      points: [
        { timestamp: START, value: 1, label: 'ON' },
        { timestamp: START + HOUR, value: 1, label: 'ON' },
      ],
    });

    // Assert
    expect(container.querySelectorAll('.recharts-yAxis-tick-labels text')).toHaveLength(1);
    expect(container.querySelector('path.recharts-area-curve')).not.toBeNull();
  });

  it('labels the x axis with times in UTC for a 24 hour range', () => {
    // Act
    const { container } = renderChart({ range: '24h' });

    // Assert
    const labels = [...container.querySelectorAll('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value')].map((tick) => tick.textContent ?? '');
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((label) => /^\d{2}:\d{2}$/.test(label))).toBe(true);
  });

  it('renders without a dot or error when there are no points', () => {
    // Act
    const { container } = renderChart({ points: [] });

    // Assert
    expect(screen.getByTestId('time-series-chart')).toBeInTheDocument();
    expect(container.querySelector('.recharts-reference-dot')).toBeNull();
  });
});

type Overrides = Partial<Parameters<typeof TimeSeriesChart>[0]>;

/** Number of vertices in the drawn line: the initial move plus every line segment. */
function vertexCount(container: HTMLElement): number {
  const path = container.querySelector('path.recharts-area-curve')?.getAttribute('d') ?? '';
  return (path.match(/[ML]/g) ?? []).length;
}

function renderChart(overrides: Overrides = {}) {
  return render(
    <TimeSeriesChart
      points={numericPoints()}
      kind="numeric"
      name="Pressure"
      unit="bar"
      isStep={false}
      range="24h"
      summary="Pressure over the last 24 hours."
      {...overrides}
    />
  );
}

function numericPoints(): SeriesPoint[] {
  return [1, 3, 2, 4].map((value, index) => ({ timestamp: START + index * HOUR, value, label: null }));
}

function statePoints(): SeriesPoint[] {
  return [
    { timestamp: START, value: 0, label: 'OFF' },
    { timestamp: START + HOUR, value: 1, label: 'ON' },
    { timestamp: START + 2 * HOUR, value: 0, label: 'OFF' },
  ];
}
