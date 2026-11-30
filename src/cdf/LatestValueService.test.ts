import type { Datapoints } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createLatestValueService, type LatestDatapointsClient } from './LatestValueService';

import { ref } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type RetrieveLatest = LatestDatapointsClient['retrieveLatest'];

describe('createLatestValueService', () => {
  it('does not call the API when there is nothing to look up', async () => {
    // Arrange
    const retrieveLatest = vi.fn<RetrieveLatest>(() => Promise.resolve([]));

    // Act
    const result = await makeService(retrieveLatest).retrieveLatest([]);

    // Assert
    expect(result.size).toBe(0);
    expect(retrieveLatest).not.toHaveBeenCalled();
  });

  it('addresses time series by instance ID and ignores unknown IDs', async () => {
    // Arrange
    const retrieveLatest = vi.fn<RetrieveLatest>(() => Promise.resolve([]));

    // Act
    await makeService(retrieveLatest).retrieveLatest([ref('ts1', 'spaceA'), ref('ts2')]);

    // Assert
    expect(retrieveLatest).toHaveBeenCalledWith(
      [{ instanceId: { space: 'spaceA', externalId: 'ts1' } }, { instanceId: { space: 'sp.test', externalId: 'ts2' } }],
      { ignoreUnknownIds: true }
    );
  });

  it('splits large requests into batches of at most 100 and merges the results', async () => {
    // Arrange
    const refs = Array.from({ length: 250 }, (_, index) => ref(`ts${index}`));
    const retrieveLatest = vi.fn<RetrieveLatest>((items) =>
      Promise.resolve(items.flatMap((item) => ('instanceId' in item ? [numeric(item.instanceId.externalId, 1, 1_000)] : [])))
    );

    // Act
    const result = await makeService(retrieveLatest).retrieveLatest(refs);

    // Assert
    expect(retrieveLatest.mock.calls.map(([items]) => items.length)).toEqual([100, 100, 50]);
    expect(result.size).toBe(250);
  });

  it('asks for each time series only once', async () => {
    // Arrange
    const retrieveLatest = vi.fn<RetrieveLatest>(() => Promise.resolve([]));

    // Act
    await makeService(retrieveLatest).retrieveLatest([ref('ts1'), ref('ts1'), ref('ts2')]);

    // Assert
    expect(retrieveLatest.mock.calls[0]?.[0]).toHaveLength(2);
  });

  it('returns numeric, string and state values keyed by space and external ID', async () => {
    // Arrange
    const retrieveLatest = vi.fn<RetrieveLatest>(() =>
      Promise.resolve([
        numeric('num', 42.5, 1_000),
        stringSeries('str', 'running', 2_000),
        stateSeries('state-name', { stringValue: 'ON', numericValue: 1 }, 3_000),
        stateSeries('state-number', { numericValue: 7 }, 4_000),
      ])
    );

    // Act
    const result = await makeService(retrieveLatest).retrieveLatest([ref('num'), ref('str'), ref('state-name'), ref('state-number')]);

    // Assert
    expect(result.get('sp.test:num')).toEqual({ timestamp: 1_000, value: 42.5 });
    expect(result.get('sp.test:str')).toEqual({ timestamp: 2_000, value: 'running' });
    expect(result.get('sp.test:state-name')).toEqual({ timestamp: 3_000, value: 'ON' });
    expect(result.get('sp.test:state-number')).toEqual({ timestamp: 4_000, value: 7 });
  });

  it('leaves out time series without a datapoint or without an instance ID', async () => {
    // Arrange
    const retrieveLatest = vi.fn<RetrieveLatest>(() =>
      Promise.resolve([
        { ...numeric('empty', 0, 0), datapoints: [] },
        { ...numeric('no-instance', 1, 1_000), instanceId: undefined },
        stateSeries('bad-state', {}, 2_000),
        numeric('ok', 5, 3_000),
      ])
    );

    // Act
    const result = await makeService(retrieveLatest).retrieveLatest([ref('empty'), ref('bad-state'), ref('ok')]);

    // Assert
    expect([...result.keys()]).toEqual(['sp.test:ok']);
  });

  it('retries a transient failure', async () => {
    // Arrange
    const retrieveLatest = vi
      .fn<RetrieveLatest>()
      .mockRejectedValueOnce({ status: 429 })
      .mockResolvedValue([numeric('ts1', 1, 1_000)]);

    // Act
    const result = await makeService(retrieveLatest).retrieveLatest([ref('ts1')]);

    // Assert
    expect(result.size).toBe(1);
    expect(retrieveLatest).toHaveBeenCalledTimes(2);
  });

  it('rejects with the original error on a permanent failure', async () => {
    // Arrange
    const failure = { status: 403 };
    const retrieveLatest = vi.fn<RetrieveLatest>(() => Promise.reject(failure));

    // Act / Assert
    await expect(makeService(retrieveLatest).retrieveLatest([ref('ts1')])).rejects.toBe(failure);
    expect(retrieveLatest).toHaveBeenCalledTimes(1);
  });
});

function makeService(retrieveLatest: RetrieveLatest) {
  return createLatestValueService(
    { retrieveLatest },
    {
      taskRunner: new ConcurrencyLimitedTaskRunner(4),
      retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
    }
  );
}

function numeric(externalId: string, value: number, timestamp: number): Datapoints {
  return {
    id: 1,
    instanceId: ref(externalId),
    isString: false,
    type: 'numeric',
    isStep: false,
    datapoints: [{ timestamp: new Date(timestamp), value }],
  };
}

function stringSeries(externalId: string, value: string, timestamp: number): Datapoints {
  return {
    id: 1,
    instanceId: ref(externalId),
    isString: true,
    type: 'string',
    datapoints: [{ timestamp: new Date(timestamp), value }],
  };
}

function stateSeries(externalId: string, point: { numericValue?: number; stringValue?: string }, timestamp: number): Datapoints {
  return {
    id: 1,
    instanceId: ref(externalId),
    isString: false,
    type: 'state',
    datapoints: [{ timestamp: new Date(timestamp), ...point }],
  };
}
