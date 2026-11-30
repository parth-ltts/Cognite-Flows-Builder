import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TimeSeriesDetail } from './TimeSeriesDetail';

import { makeActivity, makeAsset, makeFile, makeTimeSeries } from '@/__mocks__/cdfNodes';
import { stubChartLayout } from '@/__mocks__/chartLayout';
import type { RangePreset } from '@/cdf/chartRange';
import type { LatestValue, LinkedTimeSeries, SeriesPoint } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';

describe(TimeSeriesDetail.name, () => {
  it('shows the time series facts and its latest value with the time it was recorded', () => {
    // Arrange
    const series = makeTimeSeries('ts1', { name: 'Pressure', description: 'Inlet', sourceUnit: 'bar', valueType: 'numeric', isStep: true, tags: ['process'] });
    const latest = new Map<string, LatestValue>([[series.key, { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42.5 }]]);

    // Act
    renderDetail({ timeSeries: series }, { latest, latestStatus: 'success' });

    // Assert
    const detail = within(screen.getByRole('region', { name: 'Details for Pressure' }));
    expect(detail.getByRole('heading', { name: 'Pressure' })).toBeInTheDocument();
    expect(detail.getByText('Inlet')).toBeInTheDocument();
    expect(detail.getByRole('list', { name: 'Tags' })).toHaveTextContent('process');
    expect(factValue('Latest value')).toBe('42.5 (2024-01-02 03:04 UTC)');
    expect(factValue('Type')).toBe('numeric');
    expect(factValue('Unit')).toBe('bar');
    expect(factValue('Step')).toBe('Yes');
  });

  it.each([
    ['pending', 'Loading…'],
    ['success', '—'],
    ['error', '—'],
  ] as const)('shows %s latest status as "%s" when there is no value', (latestStatus, expected) => {
    // Act
    renderDetail({}, { latestStatus });

    // Assert
    expect(factValue('Latest value')).toBe(expected);
  });

  it('shows a dash for facts that are unknown', () => {
    // Act
    renderDetail({ timeSeries: makeTimeSeries('ts1', { valueType: null, sourceUnit: null, isStep: null }) });

    // Assert
    expect(factValue('Type')).toBe('—');
    expect(factValue('Unit')).toBe('—');
    expect(factValue('Step')).toBe('—');
  });

  it('lists its assets, activities and the files of its assets with counts', () => {
    // Act
    renderDetail({
      assets: [makeAsset('a1', { name: 'Pump A' })],
      activities: [makeActivity('act1', { name: 'Inspection' }), makeActivity('act2', { name: 'Repair' })],
      files: [makeFile('f1', { name: 'manual.pdf' })],
    });

    // Assert
    expect(within(screen.getByRole('region', { name: 'Assets' })).getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Activities (2)' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Activities' })).getByRole('button', { name: 'Repair' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Files of its assets (1)' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'manual.pdf' })).toBeInTheDocument();
  });

  it('explains when nothing is linked', () => {
    // Act
    renderDetail({});

    // Assert
    expect(screen.getByText('No assets linked.')).toBeInTheDocument();
    expect(screen.getByText('No activities use this time series.')).toBeInTheDocument();
    expect(screen.getByText('No files linked to its assets.')).toBeInTheDocument();
  });

  it('opens a linked asset or activity when it is clicked', async () => {
    // Arrange
    const onOpenAsset = vi.fn<(key: string) => void>();
    const onOpenActivity = vi.fn<(key: string) => void>();
    renderDetail(
      { assets: [makeAsset('a1', { name: 'Pump A' })], activities: [makeActivity('act1', { name: 'Inspection' })] },
      { onOpenAsset, onOpenActivity }
    );

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));
    await userEvent.click(screen.getByRole('button', { name: 'Inspection' }));

    // Assert
    expect(onOpenAsset).toHaveBeenCalledWith('sp.test:a1');
    expect(onOpenActivity).toHaveBeenCalledWith('sp.test:act1');
  });

  it('says some related items are not shown when the lists were cut', () => {
    // Act
    renderDetail({ truncated: true });

    // Assert
    expect(screen.getByText(/Some related items are not shown/)).toBeInTheDocument();
  });

  describe('trend', () => {
    beforeEach(() => {
      stubChartLayout();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('shows the trend of the series between the header and the links, named after the series and unit', () => {
      // Act
      renderDetail(
        { timeSeries: makeTimeSeries('ts1', { name: 'Pressure', sourceUnit: 'bar' }) },
        { series: { status: 'success', data: { kind: 'numeric', points: points(), windowEnd: Date.UTC(2024, 0, 2, 3) }, isRefreshing: false, refetch: vi.fn() } }
      );

      // Assert
      const trend = screen.getByRole('region', { name: 'Trend' });
      expect(within(trend).getByRole('img', { name: /^Pressure over 24 hours up to 2024-01-02 03:00 UTC/ })).toBeInTheDocument();
      expect(within(trend).getByText('Last').nextElementSibling).toHaveTextContent('2 bar');
      const detail = screen.getByRole('region', { name: 'Details for Pressure' });
      const order = [...detail.querySelectorAll('h2, h3')].map((heading) => heading.textContent);
      expect(order.slice(0, 2)).toEqual(['Pressure', 'Trend']);
    });

    it('has no trend while no series has been requested', () => {
      // Act
      renderDetail({}, { series: { status: 'idle', data: undefined, isRefreshing: false, refetch: vi.fn() } });

      // Assert
      expect(screen.queryByRole('region', { name: 'Trend' })).not.toBeInTheDocument();
    });

    it('passes the range choice on', async () => {
      // Arrange
      const onRangeChange = vi.fn<(range: RangePreset) => void>();
      renderDetail(
        {},
        { series: { status: 'success', data: { kind: 'numeric', points: points(), windowEnd: Date.UTC(2024, 0, 2, 3) }, isRefreshing: false, refetch: vi.fn() }, onRangeChange }
      );

      // Act
      await userEvent.click(screen.getByRole('tab', { name: '30d' }));

      // Assert
      expect(onRangeChange).toHaveBeenCalledWith('30d');
    });
  });
});

function points(): SeriesPoint[] {
  return [1, 2].map((value, index) => ({ timestamp: Date.UTC(2024, 0, 2, index), value, label: null }));
}

type ExtraProps = {
  latest?: ReadonlyMap<string, LatestValue>;
  latestStatus?: LatestValuesStorage['status'];
  onOpenAsset?: (key: string) => void;
  onOpenActivity?: (key: string) => void;
  series?: SeriesStorage;
  range?: RangePreset;
  onRangeChange?: (range: RangePreset) => void;
};

function renderDetail(overrides: Partial<LinkedTimeSeries> = {}, extra: ExtraProps = {}) {
  const linked: LinkedTimeSeries = {
    timeSeries: makeTimeSeries('ts1', { name: 'Pressure' }),
    assets: [],
    activities: [],
    files: [],
    truncated: false,
    ...overrides,
  };
  return render(
    <TimeSeriesDetail
      linked={linked}
      latest={extra.latest ?? new Map()}
      latestStatus={extra.latestStatus ?? 'idle'}
      series={extra.series ?? { status: 'idle', data: undefined, isRefreshing: false, refetch: () => undefined }}
      range={extra.range ?? '24h'}
      onRangeChange={extra.onRangeChange ?? (() => undefined)}
      onOpenAsset={extra.onOpenAsset ?? (() => undefined)}
      onOpenActivity={extra.onOpenActivity ?? (() => undefined)}
    />
  );
}

/** Value shown next to a label in the header's definition list. */
function factValue(label: string): string | null {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent ?? null;
}
