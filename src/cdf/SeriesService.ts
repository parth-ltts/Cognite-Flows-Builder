import type { CogniteClient } from '@cognite/sdk';

import { getPreset, windowFor, type RangePreset } from './chartRange';
import type { CdfTimeSeries, InstanceRef, SeriesData, SeriesPoint } from './types';

import { defaultRetryOptions, withRetry, type RetryOptions } from '@/lib/retry';
import { cdfTaskRunner, type TaskRunner } from '@/lib/taskRunner';

export type SeriesRequest = {
  ref: InstanceRef;
  valueType: CdfTimeSeries['valueType'];
  isStep: boolean | null;
  range: RangePreset;
  /** Epoch milliseconds the window ends at; injected so results are reproducible. */
  now: number;
};

export interface SeriesService {
  /** The points of one time series over the requested range, ready to plot. */
  retrieveSeries(request: SeriesRequest): Promise<SeriesData>;
}

/** Narrow slice of the SDK that this service depends on. */
export type SeriesClient = Pick<CogniteClient['timeseries']['data'], 'retrieve'>;

export type SeriesServiceDeps = {
  taskRunner: TaskRunner;
  retry: RetryOptions;
};

/** More points than a chart can show legibly; the range presets aggregate well below this. */
const MAX_POINTS = 1000;

function readField(point: object, field: string): unknown {
  return Object.getOwnPropertyDescriptor(point, field)?.value;
}

function readNumber(point: object, field: string): number | null {
  const value = readField(point, field);
  return typeof value === 'number' ? value : null;
}

function readText(point: object, field: string): string | null {
  const value = readField(point, field);
  return typeof value === 'string' ? value : null;
}

const byTime = (a: SeriesPoint, b: SeriesPoint) => a.timestamp - b.timestamp;

class DatapointsSeriesService implements SeriesService {
  private readonly client: SeriesClient;
  private readonly deps: SeriesServiceDeps;

  constructor(client: SeriesClient, deps: SeriesServiceDeps) {
    this.client = client;
    this.deps = deps;
  }

  async retrieveSeries(request: SeriesRequest): Promise<SeriesData> {
    if (request.valueType === 'string') return { kind: 'string', points: [] };
    return request.valueType === 'state' ? this.retrieveState(request) : this.retrieveNumeric(request);
  }

  /** Numeric series are aggregated server-side so the chart gets a bounded number of points. */
  private async retrieveNumeric(request: SeriesRequest): Promise<SeriesData> {
    const aggregate = request.isStep ? 'stepInterpolation' : 'average';
    const { start, end } = windowFor(request.range, request.now);

    const result = await this.query({
      items: [{ instanceId: { space: request.ref.space, externalId: request.ref.externalId } }],
      start,
      end,
      aggregates: [aggregate],
      granularity: getPreset(request.range).granularity,
      limit: MAX_POINTS,
      ignoreUnknownIds: true,
    });

    const points: SeriesPoint[] = [];
    for (const series of result) {
      for (const point of series.datapoints) {
        const value = readNumber(point, aggregate);
        if (value !== null) points.push({ timestamp: point.timestamp.getTime(), value, label: null });
      }
    }
    return { kind: 'numeric', points: points.sort(byTime) };
  }

  /** State series are small sets of discrete readings, so the raw datapoints are drawn. */
  private async retrieveState(request: SeriesRequest): Promise<SeriesData> {
    const { start, end } = windowFor(request.range, request.now);

    const result = await this.query({
      items: [{ instanceId: { space: request.ref.space, externalId: request.ref.externalId } }],
      start,
      end,
      limit: MAX_POINTS,
      ignoreUnknownIds: true,
    });

    const points: SeriesPoint[] = [];
    for (const series of result) {
      for (const point of series.datapoints) {
        const value = readNumber(point, 'numericValue');
        if (value !== null) {
          points.push({ timestamp: point.timestamp.getTime(), value, label: readText(point, 'stringValue') });
        }
      }
    }
    return { kind: 'state', points: points.sort(byTime) };
  }

  /** Each attempt is its own scheduled task, so back-off between retries does not hold a slot. */
  private query(query: Parameters<SeriesClient['retrieve']>[0]) {
    return withRetry(() => this.deps.taskRunner.schedule(() => this.client.retrieve(query)), this.deps.retry);
  }
}

export function createSeriesService(client: SeriesClient, overrides: Partial<SeriesServiceDeps> = {}): SeriesService {
  return new DatapointsSeriesService(client, {
    taskRunner: cdfTaskRunner,
    retry: defaultRetryOptions,
    ...overrides,
  });
}
