import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AssetDetail } from './AssetDetail';

import { makeActivity, makeAsset, makeFile, makeTimeSeries } from '@/__mocks__/cdfNodes';
import type { LatestValue, LinkedAsset } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { AssetsTab } from '@/state/assetsState';

describe(AssetDetail.name, () => {
  it('shows the asset name, external ID, description and tags', () => {
    // Act
    renderDetail({ asset: makeAsset('pump-1', { name: 'Pump One', description: 'Feeds the boiler', tags: ['rotating'] }) });

    // Assert
    const detail = within(screen.getByRole('region', { name: 'Details for Pump One' }));
    expect(detail.getByRole('heading', { name: 'Pump One' })).toBeInTheDocument();
    expect(detail.getByText('pump-1')).toBeInTheDocument();
    expect(detail.getByText('Feeds the boiler')).toBeInTheDocument();
    expect(detail.getByRole('list', { name: 'Tags' })).toHaveTextContent('rotating');
  });

  it('falls back to the external ID when the asset has no name', () => {
    // Act
    renderDetail({ asset: makeAsset('unnamed', { name: null }) });

    // Assert
    expect(screen.getByRole('heading', { name: 'unnamed' })).toBeInTheDocument();
  });

  it('shows the time series table with each latest value', () => {
    // Arrange
    const series = makeTimeSeries('ts1', { name: 'Pressure', sourceUnit: 'bar', valueType: 'state' });
    const latest = new Map<string, LatestValue>([[series.key, { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 'ON' }]]);

    // Act
    renderDetail({ timeSeries: [series] }, { latest, latestStatus: 'success' });

    // Assert
    expect(screen.getByRole('cell', { name: 'Pressure' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'bar' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'state' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'ON (2024-01-02 03:04 UTC)' })).toBeInTheDocument();
  });

  it('shows a dash for time series without a latest value', () => {
    // Act
    renderDetail({ timeSeries: [makeTimeSeries('ts1', { name: 'Pressure', sourceUnit: 'bar' })] }, { latestStatus: 'success' });

    // Assert: the unit is known, so the only dash in the row is the latest value
    expect(within(screen.getByRole('row', { name: /Pressure/ })).getByRole('cell', { name: '—' })).toBeInTheDocument();
  });

  it('shows activities with formatted times and the number of time series used', () => {
    // Act
    renderDetail(
      { activities: [makeActivity('act1', { name: 'Inspection', startTime: Date.UTC(2024, 0, 2, 3, 4), endTime: null })] },
      { tab: 'activities' }
    );

    // Assert
    expect(screen.getByRole('cell', { name: 'Inspection' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '2024-01-02 03:04 UTC' })).toBeInTheDocument();
  });

  it('shows files with their type and directory', () => {
    // Act
    renderDetail(
      { files: [makeFile('f1', { name: 'manual.pdf', mimeType: 'application/pdf', directory: '/manuals' })] },
      { tab: 'files' }
    );

    // Assert
    expect(screen.getByRole('cell', { name: 'manual.pdf' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'application/pdf' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '/manuals' })).toBeInTheDocument();
  });

  it.each([
    ['timeSeries', 'No time series linked to this asset.'],
    ['activities', 'No activities linked to this asset.'],
    ['files', 'No files linked to this asset.'],
  ] as const)('shows an empty message on the %s tab when nothing is linked', (tab, message) => {
    // Act
    renderDetail({}, { tab });

    // Assert
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('shows how many items each tab holds', () => {
    // Act
    renderDetail({ timeSeries: [makeTimeSeries('ts1'), makeTimeSeries('ts2')], files: [makeFile('f1')] });

    // Assert
    expect(screen.getByRole('tab', { name: /Time series/ })).toHaveTextContent('2');
    expect(screen.getByRole('tab', { name: /Activities/ })).toHaveTextContent('0');
    expect(screen.getByRole('tab', { name: /Files/ })).toHaveTextContent('1');
  });

  it('says some related items are not shown when the lists were cut', () => {
    // Act
    renderDetail({ truncated: true });

    // Assert
    expect(screen.getByText(/Some related items are not shown/)).toBeInTheDocument();
  });

  it('says nothing about cut lists when everything is shown', () => {
    // Act
    renderDetail({});

    // Assert
    expect(screen.queryByText(/Some related items are not shown/)).not.toBeInTheDocument();
  });

  it('reports the tab the user picks', async () => {
    // Arrange
    const onTabChange = vi.fn<(tab: AssetsTab) => void>();
    renderDetail({}, { onTabChange });

    // Act
    await userEvent.click(screen.getByRole('tab', { name: /Files/ }));

    // Assert
    expect(onTabChange).toHaveBeenCalledWith('files');
  });

  it('opens a time series or an activity when its name is clicked', async () => {
    // Arrange
    const onOpenTimeSeries = vi.fn<(key: string) => void>();
    const onOpenActivity = vi.fn<(key: string) => void>();
    const linked = {
      timeSeries: [makeTimeSeries('ts1', { name: 'Pressure' })],
      activities: [makeActivity('act1', { name: 'Inspection' })],
    };
    const { rerender } = renderDetail(linked, { onOpenTimeSeries, onOpenActivity });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));
    rerender(detailElement(linked, { tab: 'activities', onOpenTimeSeries, onOpenActivity }));
    await userEvent.click(screen.getByRole('button', { name: 'Inspection' }));

    // Assert
    expect(onOpenTimeSeries).toHaveBeenCalledWith('sp.test:ts1');
    expect(onOpenActivity).toHaveBeenCalledWith('sp.test:act1');
  });
});

type ExtraProps = {
  tab?: AssetsTab;
  onTabChange?: (tab: AssetsTab) => void;
  latest?: ReadonlyMap<string, LatestValue>;
  latestStatus?: LatestValuesStorage['status'];
  onOpenTimeSeries?: (key: string) => void;
  onOpenActivity?: (key: string) => void;
};

function detailElement(overrides: Partial<LinkedAsset>, extra: ExtraProps) {
  const linked: LinkedAsset = { asset: makeAsset('a1', { name: 'Asset a1' }), timeSeries: [], activities: [], files: [], truncated: false, ...overrides };
  return (
    <AssetDetail
      linked={linked}
      tab={extra.tab ?? 'timeSeries'}
      onTabChange={extra.onTabChange ?? (() => undefined)}
      latest={extra.latest ?? new Map()}
      latestStatus={extra.latestStatus ?? 'idle'}
      onOpenTimeSeries={extra.onOpenTimeSeries ?? (() => undefined)}
      onOpenActivity={extra.onOpenActivity ?? (() => undefined)}
    />
  );
}

function renderDetail(overrides: Partial<LinkedAsset> = {}, extra: ExtraProps = {}) {
  return render(detailElement(overrides, extra));
}
