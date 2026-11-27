import type { DatapointAggregates, Datapoints } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createSeriesService, type SeriesClient, type SeriesRequest } from './SeriesService';

import { ref } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type Retrieve = SeriesClient['retrieve'];

const NOW = Date.UTC(2024, 5, 15, 12, 0);

describe('createSeriesService', () => {
  it('requests hourly-ish averages of a numeric series for the chosen range, by instance ID', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([]));

    // Act
    await makeService(retrieve).retrieveSeries(request({ range: '24h' }));

    // Assert
    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(retrieve).toHaveBeenCalledWith({
      items: [{ instanceId: { space: 'sp.test', externalId: 'ts1' } }],
      start: NOW - 24 * 3_600_000,
      end: NOW,
      aggregates: ['average'],
      granularity: '15m',
      limit: 1000,
      ignoreUnknownIds: true,
    });
  });

  it('uses step interpolation for step series', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([]));

    // Act
    await makeService(retrieve).retrieveSeries(request({ isStep: true, range: '7d' }));

    // Assert
    expect(retrieve.mock.calls[0]?.[0]).toMatchObject({ aggregates: ['stepInterpolation'], granularity: '2h' });
  });

  it('treats a series of unknown type as numeric', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([aggregates([{ at: 1_000, average: 5 }])]));

    // Act
    const data = await makeService(retrieve).retrieveSeries(request({ valueType: null }));

    // Assert
    expect(data).toEqual({ kind: 'numeric', points: [{ timestamp: 1_000, value: 5, label: null }] });
  });

  it('returns the points of a numeric series in time order and skips buckets without a value', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() =>
      Promise.resolve([
        aggregates([
          { at: 3_000, average: 3 },
          { at: 1_000, average: 1 },
          { at: 2_000 },
        ]),
      ])
    );

    // Act
    const data = await makeService(retrieve).retrieveSeries(request());

    // Assert
    expect(data.kind).toBe('numeric');
    expect(data.points.map((point) => [point.timestamp, point.value])).toEqual([
      [1_000, 1],
      [3_000, 3],
    ]);
  });

  it('reads step interpolation values for a step series', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([aggregates([{ at: 1_000, stepInterpolation: 7 }])]));

    // Act
    const data = await makeService(retrieve).retrieveSeries(request({ isStep: true }));

    // Assert
    expect(data.points).toEqual([{ timestamp: 1_000, value: 7, label: null }]);
  });

  it('requests raw datapoints of a state series and keeps the state names', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() =>
      Promise.resolve([
        state([
          { at: 1_000, numericValue: 0, stringValue: 'OFF' },
          { at: 2_000, numericValue: 1, stringValue: 'ON' },
          { at: 3_000, numericValue: 1 },
          { at: 4_000, stringValue: 'unknown' },
        ]),
      ])
    );

    // Act
    const data = await makeService(retrieve).retrieveSeries(request({ valueType: 'state' }));

    // Assert
    expect(retrieve.mock.calls[0]?.[0]).toEqual({
      items: [{ instanceId: { space: 'sp.test', externalId: 'ts1' } }],
      start: NOW - 24 * 3_600_000,
      end: NOW,
      limit: 1000,
      ignoreUnknownIds: true,
    });
    expect(data).toEqual({
      kind: 'state',
      points: [
        { timestamp: 1_000, value: 0, label: 'OFF' },
        { timestamp: 2_000, value: 1, label: 'ON' },
        { timestamp: 3_000, value: 1, label: null },
      ],
    });
  });

  it('does not call the API for string series, which cannot be drawn', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([]));

    // Act
    const data = await makeService(retrieve).retrieveSeries(request({ valueType: 'string' }));

    // Assert
    expect(data).toEqual({ kind: 'string', points: [] });
    expect(retrieve).not.toHaveBeenCalled();
  });

  it('returns no points when the time series is unknown or has no data in range', async () => {
    // Arrange
    const retrieve = vi.fn<Retrieve>(() => Promise.resolve([]));

    // Act
    const data = await makeService(retrieve).retrieveSeries(request());

    // Assert
    expect(data).toEqual({ kind: 'numeric', points: [] });
  });

  it('retries a transient failure', async () => {
    // Arrange
    const retrieve = vi
      .fn<Retrieve>()
      .mockRejectedValueOnce({ status: 429 })
      .mockResolvedValue([aggregates([{ at: 1_000, average: 1 }])]);

    // Act
    const data = await makeService(retrieve).retrieveSeries(request());

    // Assert
    expect(data.points).toHaveLength(1);
    expect(retrieve).toHaveBeenCalledTimes(2);
  });

  it('rejects with the original error on a permanent failure', async () => {
    // Arrange
    const failure = { status: 403 };
    const retrieve = vi.fn<Retrieve>(() => Promise.reject(failure));

    // Act / Assert
    await expect(makeService(retrieve).retrieveSeries(request())).rejects.toBe(failure);
    expect(retrieve).toHaveBeenCalledTimes(1);
  });
});

function makeService(retrieve: Retrieve) {
  return createSeriesService(
    { retrieve },
    {
      taskRunner: new ConcurrencyLimitedTaskRunner(2),
      retry: { retries: 2, baseDelayMs: 1, sleep: () => Promise.resolve() },
    }
  );
}

function request(overrides: Partial<SeriesRequest> = {}): SeriesRequest {
  return { ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h', now: NOW, ...overrides };
}

type AggregatePoint = { at: number; average?: number; stepInterpolation?: number };

function aggregates(points: AggregatePoint[]): DatapointAggregates {
  return {
    id: 1,
    instanceId: ref('ts1'),
    isString: false,
    isStep: false,
    datapoints: points.map(({ at, ...values }) => ({ timestamp: new Date(at), ...values })),
  };
}

type StatePoint = { at: number; numericValue?: number; stringValue?: string };

function state(points: StatePoint[]): Datapoints {
  return {
    id: 1,
    instanceId: ref('ts1'),
    isString: false,
    type: 'state',
    datapoints: points.map(({ at, ...values }) => ({ timestamp: new Date(at), ...values })),
  };
}
