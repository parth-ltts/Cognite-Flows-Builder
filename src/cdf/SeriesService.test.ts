import type { DatapointAggregates, Datapoints, DatapointsMultiQuery } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createSeriesService, type SeriesClient, type SeriesRequest } from './SeriesService';

import { ref } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type RetrieveLatest = SeriesClient['retrieveLatest'];

const HOUR = 3_600_000;
/** When the series last received a datapoint: months before any "now", like a series that stopped reporting. */
const LATEST = Date.UTC(2026, 2, 14, 14, 40);

describe('createSeriesService', () => {
  describe('window', () => {
    it('ends the window at the latest datapoint, so a series that stopped reporting still has a chart', async () => {
      // Arrange
      const { client, retrieve } = makeClient();

      // Act
      await makeService(client).retrieveSeries(request({ range: '24h' }));

      // Assert
      expect(retrieve).toHaveBeenCalledWith({
        items: [{ instanceId: { space: 'sp.test', externalId: 'ts1' } }],
        start: LATEST + 1 - 24 * HOUR,
        end: LATEST + 1,
        aggregates: ['average'],
        granularity: '15m',
        limit: 1000,
        ignoreUnknownIds: true,
      });
    });

    it('asks for the latest datapoint of the time series by instance ID', async () => {
      // Arrange
      const { client, retrieveLatest } = makeClient();

      // Act
      await makeService(client).retrieveSeries(request());

      // Assert
      expect(retrieveLatest).toHaveBeenCalledWith([{ instanceId: { space: 'sp.test', externalId: 'ts1' } }], { ignoreUnknownIds: true });
    });

    it('reports where the window ends', async () => {
      // Arrange
      const { client } = makeClient({ points: [aggregates([{ at: LATEST - HOUR, average: 1 }])] });

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data.windowEnd).toBe(LATEST);
    });

    it('does not request datapoints, and reports no window, when the series has no datapoints at all', async () => {
      // Arrange
      const { client, retrieve } = makeClient({ latest: null });

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data).toEqual({ kind: 'numeric', points: [], windowEnd: null });
      expect(retrieve).not.toHaveBeenCalled();
    });

    it('treats an unknown time series like one without datapoints', async () => {
      // Arrange
      const { client } = makeClient({ latestResult: [] });

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data).toEqual({ kind: 'numeric', points: [], windowEnd: null });
    });
  });

  describe('numeric series', () => {
    it('uses step interpolation for step series', async () => {
      // Arrange
      const { client, retrieve } = makeClient();

      // Act
      await makeService(client).retrieveSeries(request({ isStep: true, range: '7d' }));

      // Assert
      expect(retrieve.mock.calls[0]?.[0]).toMatchObject({ aggregates: ['stepInterpolation'], granularity: '2h' });
    });

    it('treats a series of unknown type as numeric', async () => {
      // Arrange
      const { client } = makeClient({ points: [aggregates([{ at: 1_000, average: 5 }])] });

      // Act
      const data = await makeService(client).retrieveSeries(request({ valueType: null }));

      // Assert
      expect(data).toEqual({ kind: 'numeric', points: [{ timestamp: 1_000, value: 5, label: null }], windowEnd: LATEST });
    });

    it('returns the points in time order and skips buckets without a value', async () => {
      // Arrange
      const { client } = makeClient({
        points: [aggregates([{ at: 3_000, average: 3 }, { at: 1_000, average: 1 }, { at: 2_000 }])],
      });

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data.points.map((point) => [point.timestamp, point.value])).toEqual([
        [1_000, 1],
        [3_000, 3],
      ]);
    });

    it('reads step interpolation values for a step series', async () => {
      // Arrange
      const { client } = makeClient({ points: [aggregates([{ at: 1_000, stepInterpolation: 7 }])] });

      // Act
      const data = await makeService(client).retrieveSeries(request({ isStep: true }));

      // Assert
      expect(data.points).toEqual([{ timestamp: 1_000, value: 7, label: null }]);
    });

    it('returns no points when the range holds no data, but still reports the window', async () => {
      // Arrange
      const { client } = makeClient({ points: [] });

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data).toEqual({ kind: 'numeric', points: [], windowEnd: LATEST });
    });
  });

  describe('state series', () => {
    it('requests raw datapoints ending at the latest one and keeps the state names', async () => {
      // Arrange
      const { client, retrieve } = makeClient({
        points: [
          state([
            { at: 1_000, numericValue: 0, stringValue: 'OFF' },
            { at: 2_000, numericValue: 1, stringValue: 'ON' },
            { at: 3_000, numericValue: 1 },
            { at: 4_000, stringValue: 'unknown' },
          ]),
        ],
      });

      // Act
      const data = await makeService(client).retrieveSeries(request({ valueType: 'state' }));

      // Assert
      expect(retrieve.mock.calls[0]?.[0]).toEqual({
        items: [{ instanceId: { space: 'sp.test', externalId: 'ts1' } }],
        start: LATEST + 1 - 24 * HOUR,
        end: LATEST + 1,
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
        windowEnd: LATEST,
      });
    });
  });

  describe('text series', () => {
    it('makes no request at all, since text cannot be drawn', async () => {
      // Arrange
      const { client, retrieve, retrieveLatest } = makeClient();

      // Act
      const data = await makeService(client).retrieveSeries(request({ valueType: 'string' }));

      // Assert
      expect(data).toEqual({ kind: 'string', points: [], windowEnd: null });
      expect(retrieve).not.toHaveBeenCalled();
      expect(retrieveLatest).not.toHaveBeenCalled();
    });
  });

  describe('failures', () => {
    it('retries a transient failure of the datapoint request', async () => {
      // Arrange
      const { client, retrieve } = makeClient();
      retrieve.mockReset();
      retrieve.mockRejectedValueOnce({ status: 429 }).mockResolvedValue([aggregates([{ at: 1_000, average: 1 }])]);

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data.points).toHaveLength(1);
      expect(retrieve).toHaveBeenCalledTimes(2);
    });

    it('retries a transient failure of the latest-datapoint request', async () => {
      // Arrange
      const { client, retrieveLatest } = makeClient();
      retrieveLatest.mockReset();
      retrieveLatest.mockRejectedValueOnce({ status: 503 }).mockResolvedValue([latestSeries(LATEST)]);

      // Act
      const data = await makeService(client).retrieveSeries(request());

      // Assert
      expect(data.windowEnd).toBe(LATEST);
      expect(retrieveLatest).toHaveBeenCalledTimes(2);
    });

    it('rejects with the original error on a permanent failure', async () => {
      // Arrange
      const failure = { status: 403 };
      const { client, retrieveLatest } = makeClient();
      retrieveLatest.mockReset();
      retrieveLatest.mockRejectedValue(failure);

      // Act / Assert
      await expect(makeService(client).retrieveSeries(request())).rejects.toBe(failure);
      expect(retrieveLatest).toHaveBeenCalledTimes(1);
    });
  });
});

type ClientOptions = {
  /** Timestamp of the latest datapoint, or null for a series without any. */
  latest?: number | null;
  /** Overrides the whole latest response, e.g. an empty list for an unknown series. */
  latestResult?: Datapoints[];
  points?: DatapointAggregates[] | Datapoints[];
};

function makeClient({ latest = LATEST, latestResult, points = [aggregates([{ at: 1_000, average: 1 }])] }: ClientOptions = {}) {
  const retrieve = vi.fn<(query: DatapointsMultiQuery) => Promise<Datapoints[] | DatapointAggregates[]>>(() => Promise.resolve(points));
  const retrieveLatest = vi.fn<RetrieveLatest>(() => Promise.resolve(latestResult ?? (latest === null ? [emptyLatest()] : [latestSeries(latest)])));
  // The SDK's overloaded `retrieve` cannot be faked with one signature; only what the service calls is provided.
  const client = { retrieve, retrieveLatest } as Partial<SeriesClient> as SeriesClient;
  return { client, retrieve, retrieveLatest };
}

function makeService(client: SeriesClient) {
  return createSeriesService(client, {
    taskRunner: new ConcurrencyLimitedTaskRunner(2),
    retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
  });
}

function request(overrides: Partial<SeriesRequest> = {}): SeriesRequest {
  return { ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h', ...overrides };
}

function latestSeries(at: number): Datapoints {
  return { id: 1, instanceId: ref('ts1'), isString: false, type: 'numeric', isStep: false, datapoints: [{ timestamp: new Date(at), value: 1 }] };
}

function emptyLatest(): Datapoints {
  return { id: 1, instanceId: ref('ts1'), isString: false, type: 'numeric', isStep: false, datapoints: [] };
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
