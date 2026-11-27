import type { CogniteClient, NodeOrEdge, ViewReference } from '@cognite/sdk';

import { mapActivity, mapAsset, mapFile, mapTimeSeries } from './mappers';
import type { CdfDataset } from './types';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

import { defaultRetryOptions, withRetry, type RetryOptions } from '@/lib/retry';
import { cdfTaskRunner, type TaskRunner } from '@/lib/taskRunner';

export interface CdfDataService {
  /** Loads every asset, time series, activity and file (all pages of all four views). */
  loadDataset(): Promise<CdfDataset>;
}

/** Narrow slice of the SDK that this service depends on. */
export type InstancesListClient = Pick<CogniteClient['instances'], 'list'>;

export type CdfDataServiceDeps = {
  taskRunner: TaskRunner;
  retry: RetryOptions;
};

const PAGE_SIZE = 1000;

class InstancesCdfDataService implements CdfDataService {
  private readonly instances: InstancesListClient;
  private readonly deps: CdfDataServiceDeps;

  constructor(instances: InstancesListClient, deps: CdfDataServiceDeps) {
    this.instances = instances;
    this.deps = deps;
  }

  async loadDataset(): Promise<CdfDataset> {
    // The task runner bounds concurrency, so the four views can be paged in parallel.
    const [assetNodes, timeSeriesNodes, activityNodes, fileNodes] = await Promise.all([
      this.listAll(ASSET_VIEW),
      this.listAll(TIME_SERIES_VIEW),
      this.listAll(ACTIVITY_VIEW),
      this.listAll(FILE_VIEW),
    ]);

    return {
      assets: assetNodes.flatMap((node) => mapAsset(node) ?? []),
      timeSeries: timeSeriesNodes.flatMap((node) => mapTimeSeries(node) ?? []),
      activities: activityNodes.flatMap((node) => mapActivity(node) ?? []),
      files: fileNodes.flatMap((node) => mapFile(node) ?? []),
    };
  }

  /**
   * Follows `nextCursor` until the view is exhausted. Every request attempt is its own scheduled
   * task, so a failed request waiting to retry does not hold a concurrency slot.
   */
  private async listAll(view: ViewReference): Promise<NodeOrEdge[]> {
    const items: NodeOrEdge[] = [];
    let cursor: string | undefined;

    do {
      const page = await withRetry(
        () =>
          this.deps.taskRunner.schedule(() =>
            this.instances.list({
              instanceType: 'node',
              sources: [{ source: view }],
              limit: PAGE_SIZE,
              cursor,
            })
          ),
        this.deps.retry
      );
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);

    return items;
  }
}

export function createCdfDataService(
  instances: InstancesListClient,
  overrides: Partial<CdfDataServiceDeps> = {}
): CdfDataService {
  return new InstancesCdfDataService(instances, {
    taskRunner: cdfTaskRunner,
    retry: defaultRetryOptions,
    ...overrides,
  });
}
