import type { CogniteClient } from '@cognite/sdk';

import { getPreset, windowFor, type RangePreset } from './chartRange';
import type { CdfTimeSeries, InstanceRef, SeriesData, SeriesKind, SeriesPoint } from './types';

import { defaultRetryOptions, withRetry, type RetryOptions } from '@/lib/retry';
import { cdfTaskRunner, type TaskRunner } from '@/lib/taskRunner';

export type SeriesRequest = {
  ref: InstanceRef;
  valueType: CdfTimeSeries['valueType'];
  isStep: boolean | null;
  range: RangePreset;
};

export interface SeriesService {
  /**
   * The points of one time series over the requested range, ready to plot. The range ends at the
   * series' latest datapoint, not at "now", so a series that stopped reporting still has a chart.
   */
  retrieveSeries(request: SeriesRequest): Promise<SeriesData>;
}

/** Narrow slice of the SDK that this service depends on. */
export type SeriesClient = Pick<CogniteClient['timeseries']['data'], 'retrieve' | 'retrieveLatest'>;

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

const empty = (kind: SeriesKind): SeriesData => ({ kind, points: [], windowEnd: null });

class DatapointsSeriesService implements SeriesService {
  private readonly client: SeriesClient;
  private readonly deps: SeriesServiceDeps;

  constructor(client: SeriesClient, deps: SeriesServiceDeps) {
    this.client = client;
    this.deps = deps;
  }

  async retrieveSeries(request: SeriesRequest): Promise<SeriesData> {
    if (request.valueType === 'string') return empty('string');

    const kind: SeriesKind = request.valueType === 'state' ? 'state' : 'numeric';
    const latest = await this.latestTimestamp(request.ref);
    if (latest === null) return empty(kind);

    // The end is exclusive, so reach one millisecond past the latest datapoint to include it.
    const { start, end } = windowFor(request.range, latest + 1);
    const points = kind === 'state' ? await this.readState(request, start, end) : await this.readNumeric(request, start, end);
    return { kind, points: points.sort(byTime), windowEnd: latest };
  }

  /** When the series last received a datapoint, or null if it has none (or does not exist). */
  private async latestTimestamp(ref: InstanceRef): Promise<number | null> {
    const result = await this.attempt(() =>
      this.client.retrieveLatest([{ instanceId: { space: ref.space, externalId: ref.externalId } }], { ignoreUnknownIds: true })
    );
    for (const series of result) {
      const point = series.datapoints[0];
      if (point) return point.timestamp.getTime();
    }
    return null;
  }

  /** Numeric series are aggregated server-side so the chart gets a bounded number of points. */
  private async readNumeric(request: SeriesRequest, start: number, end: number): Promise<SeriesPoint[]> {
    const aggregate = request.isStep ? 'stepInterpolation' : 'average';
    const result = await this.attempt(() =>
      this.client.retrieve({
        items: [{ instanceId: { space: request.ref.space, externalId: request.ref.externalId } }],
        start,
        end,
        aggregates: [aggregate],
        granularity: getPreset(request.range).granularity,
        limit: MAX_POINTS,
        ignoreUnknownIds: true,
      })
    );

    const points: SeriesPoint[] = [];
    for (const series of result) {
      for (const point of series.datapoints) {
        const value = readNumber(point, aggregate);
        if (value !== null) points.push({ timestamp: point.timestamp.getTime(), value, label: null });
      }
    }
    return points;
  }

  /** State series are small sets of discrete readings, so the raw datapoints are drawn. */
  private async readState(request: SeriesRequest, start: number, end: number): Promise<SeriesPoint[]> {
    const result = await this.attempt(() =>
      this.client.retrieve({
        items: [{ instanceId: { space: request.ref.space, externalId: request.ref.externalId } }],
        start,
        end,
        limit: MAX_POINTS,
        ignoreUnknownIds: true,
      })
    );

    const points: SeriesPoint[] = [];
    for (const series of result) {
      for (const point of series.datapoints) {
        const value = readNumber(point, 'numericValue');
        if (value !== null) {
          points.push({ timestamp: point.timestamp.getTime(), value, label: readText(point, 'stringValue') });
        }
      }
    }
    return points;
  }

  /** Each attempt is its own scheduled task, so back-off between retries does not hold a slot. */
  private attempt<T>(call: () => Promise<T>): Promise<T> {
    return withRetry(() => this.deps.taskRunner.schedule(call), this.deps.retry);
  }
}

export function createSeriesService(client: SeriesClient, overrides: Partial<SeriesServiceDeps> = {}): SeriesService {
  return new DatapointsSeriesService(client, {
    taskRunner: cdfTaskRunner,
    retry: defaultRetryOptions,
    ...overrides,
  });
}
