import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SeriesPanel } from './SeriesPanel';

import { stubChartLayout } from '@/__mocks__/chartLayout';
import type { RangePreset } from '@/cdf/chartRange';
import type { SeriesData, SeriesPoint } from '@/cdf/types';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';

const HOUR = 3_600_000;
const START = Date.UTC(2024, 0, 2, 0, 0);

describe(SeriesPanel.name, () => {
  beforeEach(() => {
    stubChartLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('states', () => {
    it('renders nothing while no time series is selected', () => {
      // Act
      const { container } = renderPanel({ series: storage({ status: 'idle' }) });

      // Assert
      expect(container).toBeEmptyDOMElement();
    });

    it('shows a loading placeholder while the first load is pending', () => {
      // Act
      renderPanel({ series: storage({ status: 'pending' }) });

      // Assert
      expect(screen.getByRole('status', { name: 'Loading chart' })).toBeInTheDocument();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('shows the error and retries when asked', async () => {
      // Arrange
      const refetch = vi.fn();
      renderPanel({ series: storage({ status: 'error', refetch }) });

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

      // Assert
      expect(screen.getByText('Could not load the datapoints of this time series.')).toBeInTheDocument();
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('explains that text time series cannot be plotted', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: { kind: 'string', points: [] } }), valueType: 'string' });

      // Assert
      expect(screen.getByText('Text values cannot be plotted')).toBeInTheDocument();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByText('Text time series are not plotted.')).toBeInTheDocument();
    });

    it('offers no range choice for a text time series, since there is nothing to plot', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: { kind: 'string', points: [] } }), valueType: 'string' });

      // Assert
      expect(screen.queryByRole('tablist', { name: 'Time range' })).not.toBeInTheDocument();
    });

    it('says so when there are no datapoints in the range', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: { kind: 'numeric', points: [] } }), range: '7d' });

      // Assert
      expect(screen.getByText('No datapoints')).toBeInTheDocument();
      expect(screen.getByText('There are no datapoints in the last 7 days. Try a longer range.')).toBeInTheDocument();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });
  });

  describe('empty range with older data', () => {
    const emptyData: SeriesData = { kind: 'numeric', points: [] };
    const LAST = Date.UTC(2024, 2, 14, 14, 30);

    it('says when the latest datapoint is from and offers the range that shows it', async () => {
      // Arrange
      const onRangeChange = vi.fn<(range: RangePreset) => void>();
      renderPanel({
        series: storage({ status: 'success', data: emptyData }),
        range: '1h',
        lastDatapointAt: LAST,
        suggestedRange: '1y',
        onRangeChange,
      });

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Show the last year' }));

      // Assert
      expect(screen.getByText('There are no datapoints in the last hour. The latest datapoint is from 2024-03-14 14:30 UTC.')).toBeInTheDocument();
      expect(onRangeChange).toHaveBeenCalledWith('1y');
    });

    it('says so when the latest datapoint is older than every range, without offering a range', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: emptyData }), lastDatapointAt: LAST, suggestedRange: null });

      // Assert
      expect(screen.getByText('There are no datapoints in the last 24 hours. The latest datapoint is from 2024-03-14 14:30 UTC, which is older than the longest range.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Show the last/ })).not.toBeInTheDocument();
    });

    it('keeps the plain advice when the latest datapoint time is unknown', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: emptyData }), range: '7d' });

      // Assert
      expect(screen.getByText('There are no datapoints in the last 7 days. Try a longer range.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Show the last/ })).not.toBeInTheDocument();
    });
  });

  describe('chart', () => {
    it('plots the series with a text summary as its description', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: numericData() }) });

      // Assert
      const summary = 'Pressure over the last 24 hours: 4 points, from 1 bar to 4 bar, average 2.5 bar. Last value 4 bar, up 3 bar from the first point.';
      expect(screen.getByRole('img', { name: summary })).toBeInTheDocument();
      expect(screen.getByText(summary)).toBeInTheDocument();
    });

    it('shows the key figures of a numeric series', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: numericData() }) });

      // Assert
      const figures = within(screen.getByRole('list', { name: 'Key figures' }));
      expect(figures.getByText('Last').nextElementSibling).toHaveTextContent('4 bar');
      expect(figures.getByText('Min').nextElementSibling).toHaveTextContent('1 bar');
      expect(figures.getByText('Max').nextElementSibling).toHaveTextContent('4 bar');
      expect(figures.getByText('Average').nextElementSibling).toHaveTextContent('2.5 bar');
    });

    it('shows the last state and number of readings of a state series', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: stateData() }), valueType: 'state', unit: null });

      // Assert
      const figures = within(screen.getByRole('list', { name: 'Key figures' }));
      expect(figures.getByText('Last state').nextElementSibling).toHaveTextContent('ON');
      expect(figures.getByText('Readings').nextElementSibling).toHaveTextContent('3');
      expect(figures.queryByText('Min')).not.toBeInTheDocument();
    });

    it('keeps the chart on screen, marked busy and dimmed, while a new range loads', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: numericData(), isRefreshing: true }) });

      // Assert
      expect(screen.getByRole('img')).toBeInTheDocument();
      expect(screen.getByTestId('series-frame')).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByTestId('series-frame')).toHaveClass('opacity-60');
    });

    it('is not marked busy when nothing is loading', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: numericData() }) });

      // Assert
      expect(screen.getByTestId('series-frame')).toHaveAttribute('aria-busy', 'false');
      expect(screen.getByTestId('series-frame')).not.toHaveClass('opacity-60');
    });
  });

  describe('range control', () => {
    it('offers every range and marks the current one', () => {
      // Act
      renderPanel({ series: storage({ status: 'success', data: numericData() }), range: '30d' });

      // Assert
      const control = within(screen.getByRole('tablist', { name: 'Time range' }));
      expect(control.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['1h', '24h', '7d', '30d', '90d', '1y']);
      expect(control.getByRole('tab', { name: '30d' })).toHaveAttribute('aria-selected', 'true');
      expect(control.getByRole('tab', { name: '24h' })).toHaveAttribute('aria-selected', 'false');
    });

    it('reports the range the user picks', async () => {
      // Arrange
      const onRangeChange = vi.fn<(range: RangePreset) => void>();
      renderPanel({ series: storage({ status: 'success', data: numericData() }), onRangeChange });

      // Act
      await userEvent.click(screen.getByRole('tab', { name: '7d' }));

      // Assert
      expect(onRangeChange).toHaveBeenCalledWith('7d');
    });

    it('stays available while loading and after an error, so another range can be tried', () => {
      // Act
      renderPanel({ series: storage({ status: 'error' }) });

      // Assert
      expect(screen.getByRole('tablist', { name: 'Time range' })).toBeInTheDocument();
    });
  });

  describe('table view', () => {
    it('keeps the values out of sight until asked, then lists them newest first with the unit', async () => {
      // Arrange
      renderPanel({ series: storage({ status: 'success', data: numericData() }) });
      expect(screen.queryByRole('table')).not.toBeInTheDocument();

      // Act
      await userEvent.click(screen.getByRole('button', { name: /Show data table/ }));

      // Assert
      const rows = within(screen.getByRole('table', { name: 'Datapoints' })).getAllByRole('row').slice(1);
      expect(rows.map((row) => row.textContent)).toEqual([
        '2024-01-02 03:00 UTC4 bar',
        '2024-01-02 02:00 UTC2 bar',
        '2024-01-02 01:00 UTC3 bar',
        '2024-01-02 00:00 UTC1 bar',
      ]);
    });

    it('includes the state name for a state series', async () => {
      // Arrange
      renderPanel({ series: storage({ status: 'success', data: stateData() }), valueType: 'state', unit: null });

      // Act
      await userEvent.click(screen.getByRole('button', { name: /Show data table/ }));

      // Assert
      const table = within(screen.getByRole('table', { name: 'Datapoints' }));
      expect(table.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Time', 'State', 'Value']);
      expect(table.getAllByRole('cell', { name: 'ON' }).length).toBeGreaterThan(0);
    });

    it('lists at most 500 readings and says how many older ones are left out', async () => {
      // Arrange
      const points = Array.from({ length: 503 }, (_, index) => ({ timestamp: START + index * 60_000, value: index, label: null }));
      renderPanel({ series: storage({ status: 'success', data: { kind: 'numeric', points } }) });

      // Act
      await userEvent.click(screen.getByRole('button', { name: /Show data table/ }));

      // Assert
      expect(within(screen.getByRole('table', { name: 'Datapoints' })).getAllByRole('row')).toHaveLength(501);
      expect(screen.getByText('3 older datapoints not shown.')).toBeInTheDocument();
    });
  });
});

type Overrides = {
  series?: SeriesStorage;
  range?: RangePreset;
  valueType?: 'numeric' | 'string' | 'state' | null;
  unit?: string | null;
  onRangeChange?: (range: RangePreset) => void;
  lastDatapointAt?: number | null;
  suggestedRange?: RangePreset | null;
};

function renderPanel({ series = storage({ status: 'idle' }), range = '24h', valueType = 'numeric', unit = 'bar', onRangeChange = () => undefined, lastDatapointAt = null, suggestedRange = null }: Overrides = {}) {
  return render(
    <SeriesPanel name="Pressure" unit={unit} valueType={valueType} isStep={false} series={series} range={range} onRangeChange={onRangeChange} lastDatapointAt={lastDatapointAt} suggestedRange={suggestedRange} />
  );
}

function storage(overrides: Partial<SeriesStorage>): SeriesStorage {
  return { status: 'success', data: undefined, isRefreshing: false, refetch: () => undefined, ...overrides };
}

function numericData(): SeriesData {
  return { kind: 'numeric', points: [1, 3, 2, 4].map((value, index) => point(index, value)) };
}

function stateData(): SeriesData {
  return {
    kind: 'state',
    points: [
      { timestamp: START, value: 0, label: 'OFF' },
      { timestamp: START + HOUR, value: 1, label: 'ON' },
      { timestamp: START + 2 * HOUR, value: 1, label: 'ON' },
    ],
  };
}

function point(index: number, value: number): SeriesPoint {
  return { timestamp: START + index * HOUR, value, label: null };
}
