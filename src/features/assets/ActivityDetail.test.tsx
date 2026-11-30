import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ActivityDetail } from './ActivityDetail';

import { makeActivity, makeAsset, makeFile, makeTimeSeries } from '@/__mocks__/cdfNodes';
import type { LatestValue, LinkedActivity } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';

describe(ActivityDetail.name, () => {
  it('shows the activity name, description, tags and times', () => {
    // Arrange
    const activity = makeActivity('act1', {
      name: 'Inspection',
      description: 'Yearly check',
      tags: ['safety'],
      startTime: Date.UTC(2024, 0, 2, 3, 4),
      endTime: null,
      scheduledStartTime: Date.UTC(2024, 0, 1, 0, 0),
    });

    // Act
    renderDetail({ activity });

    // Assert
    const detail = within(screen.getByRole('region', { name: 'Details for Inspection' }));
    expect(detail.getByRole('heading', { name: 'Inspection' })).toBeInTheDocument();
    expect(detail.getByText('Yearly check')).toBeInTheDocument();
    expect(detail.getByRole('list', { name: 'Tags' })).toHaveTextContent('safety');
    expect(factValue('Start')).toBe('2024-01-02 03:04 UTC');
    expect(factValue('End')).toBe('—');
    expect(factValue('Scheduled start')).toBe('2024-01-01 00:00 UTC');
    expect(factValue('Scheduled end')).toBe('—');
  });

  it('lists its assets, the time series it is related to with their latest values, and the files of its assets', () => {
    // Arrange
    const series = makeTimeSeries('ts1', { name: 'Pressure' });
    const latest = new Map<string, LatestValue>([[series.key, { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 7 }]]);

    // Act
    renderDetail(
      {
        assets: [makeAsset('a1', { name: 'Pump A' })],
        timeSeries: [series],
        files: [makeFile('f1', { name: 'manual.pdf' })],
      },
      { latest, latestStatus: 'success' }
    );

    // Assert
    expect(within(screen.getByRole('region', { name: 'Assets' })).getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    const seriesSection = within(screen.getByRole('region', { name: 'Time series' }));
    expect(seriesSection.getByRole('button', { name: 'Pressure' })).toBeInTheDocument();
    expect(seriesSection.getByRole('cell', { name: '7 (2024-01-02 03:04 UTC)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Files of its assets (1)' })).toBeInTheDocument();
  });

  it('says some related items are not shown when the lists were cut', () => {
    // Act
    renderDetail({ truncated: true });

    // Assert
    expect(screen.getByText(/Some related items are not shown/)).toBeInTheDocument();
  });

  it('explains when nothing is linked', () => {
    // Act
    renderDetail({});

    // Assert
    expect(screen.getByText('No assets linked.')).toBeInTheDocument();
    expect(screen.getByText('This activity is not related to any time series.')).toBeInTheDocument();
    expect(screen.getByText('No files linked to its assets.')).toBeInTheDocument();
  });

  it('opens a linked asset or time series when it is clicked', async () => {
    // Arrange
    const onOpenAsset = vi.fn<(key: string) => void>();
    const onOpenTimeSeries = vi.fn<(key: string) => void>();
    renderDetail(
      { assets: [makeAsset('a1', { name: 'Pump A' })], timeSeries: [makeTimeSeries('ts1', { name: 'Pressure' })] },
      { onOpenAsset, onOpenTimeSeries }
    );

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));
    await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

    // Assert
    expect(onOpenAsset).toHaveBeenCalledWith('sp.test:a1');
    expect(onOpenTimeSeries).toHaveBeenCalledWith('sp.test:ts1');
  });
});

type ExtraProps = {
  latest?: ReadonlyMap<string, LatestValue>;
  latestStatus?: LatestValuesStorage['status'];
  onOpenAsset?: (key: string) => void;
  onOpenTimeSeries?: (key: string) => void;
};

function renderDetail(overrides: Partial<LinkedActivity> = {}, extra: ExtraProps = {}) {
  const linked: LinkedActivity = {
    activity: makeActivity('act1', { name: 'Inspection' }),
    assets: [],
    timeSeries: [],
    files: [],
    truncated: false,
    ...overrides,
  };
  return render(
    <ActivityDetail
      linked={linked}
      latest={extra.latest ?? new Map()}
      latestStatus={extra.latestStatus ?? 'idle'}
      onOpenAsset={extra.onOpenAsset ?? (() => undefined)}
      onOpenTimeSeries={extra.onOpenTimeSeries ?? (() => undefined)}
    />
  );
}

/** Value shown next to a label in the header's definition list. */
function factValue(label: string): string | null {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent ?? null;
}
