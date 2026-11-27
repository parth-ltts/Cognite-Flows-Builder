import type { CogniteClient, Datapoints } from '@cognite/sdk';

import { refKey, type InstanceRef, type LatestValue } from './types';

import { defaultRetryOptions, withRetry, type RetryOptions } from '@/lib/retry';
import { cdfTaskRunner, type TaskRunner } from '@/lib/taskRunner';

export interface LatestValueService {
  /** Latest datapoint per time series, keyed by `space:externalId`. Time series without data are left out. */
  retrieveLatest(refs: InstanceRef[]): Promise<Map<string, LatestValue>>;
}

/** Narrow slice of the SDK that this service depends on. */
export type LatestDatapointsClient = Pick<CogniteClient['timeseries']['data'], 'retrieveLatest'>;

export type LatestValueServiceDeps = {
  taskRunner: TaskRunner;
  retry: RetryOptions;
};

/** The Time Series API accepts at most 100 items per latest-datapoint request. */
const BATCH_SIZE = 100;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

function toLatestValue(series: Datapoints): LatestValue | null {
  const point = series.datapoints[0];
  if (!point) return null;
  const timestamp = point.timestamp.getTime();

  if (typeof point.value === 'number' || typeof point.value === 'string') return { timestamp, value: point.value };
  // State time series carry `stringValue` and/or `numericValue` instead of `value`.
  if ('stringValue' in point && point.stringValue !== undefined) return { timestamp, value: point.stringValue };
  if ('numericValue' in point && point.numericValue !== undefined) return { timestamp, value: point.numericValue };
  return null;
}

class DatapointsLatestValueService implements LatestValueService {
  private readonly client: LatestDatapointsClient;
  private readonly deps: LatestValueServiceDeps;

  constructor(client: LatestDatapointsClient, deps: LatestValueServiceDeps) {
    this.client = client;
    this.deps = deps;
  }

  async retrieveLatest(refs: InstanceRef[]): Promise<Map<string, LatestValue>> {
    const unique = [...new Map(refs.map((ref) => [refKey(ref), ref])).values()];
    // Each attempt is its own scheduled task, so back-off between retries does not hold a slot.
    const responses = await Promise.all(
      chunk(unique, BATCH_SIZE).map((batch) =>
        withRetry(
          () =>
            this.deps.taskRunner.schedule(() =>
              this.client.retrieveLatest(
                batch.map(({ space, externalId }) => ({ instanceId: { space, externalId } })),
                { ignoreUnknownIds: true }
              )
            ),
          this.deps.retry
        )
      )
    );

    const latest = new Map<string, LatestValue>();
    for (const series of responses.flat()) {
      const value = toLatestValue(series);
      if (series.instanceId && value) latest.set(refKey(series.instanceId), value);
    }
    return latest;
  }
}

export function createLatestValueService(
  client: LatestDatapointsClient,
  overrides: Partial<LatestValueServiceDeps> = {}
): LatestValueService {
  return new DatapointsLatestValueService(client, {
    taskRunner: cdfTaskRunner,
    retry: defaultRetryOptions,
    ...overrides,
  });
}
