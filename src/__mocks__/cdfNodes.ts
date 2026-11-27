import type { NodeDefinition, NodeOrEdge, RawPropertyValueV3, ViewReference } from '@cognite/sdk';

import type { CdfActivity, CdfAsset, CdfFile, CdfTimeSeries, InstanceRef } from '@/cdf/types';
import { refKey } from '@/cdf/types';

const SPACE = 'sp.test';

export function ref(externalId: string, space: string = SPACE): InstanceRef {
  return { space, externalId };
}

/** Builds a node as returned by `instances.list` with `sources: [{ source: view }]`. */
export function makeNode(
  view: ViewReference,
  externalId: string,
  properties: Record<string, RawPropertyValueV3> = {},
  space: string = SPACE
): NodeDefinition {
  return {
    instanceType: 'node',
    space,
    externalId,
    version: 1,
    createdTime: 1_000,
    lastUpdatedTime: 2_000,
    properties: { [view.space]: { [`${view.externalId}/${view.version}`]: properties } },
  };
}

export function makeEdge(): NodeOrEdge {
  return {
    instanceType: 'edge',
    space: SPACE,
    externalId: 'edge-1',
    version: 1,
    createdTime: 1_000,
    lastUpdatedTime: 2_000,
    type: ref('type'),
    startNode: ref('a'),
    endNode: ref('b'),
  };
}

type Common = Pick<CdfAsset, 'ref' | 'key' | 'name' | 'description' | 'tags' | 'createdTime' | 'lastUpdatedTime'>;

function common(externalId: string, name: string | null): Common {
  const r = ref(externalId);
  return { ref: r, key: refKey(r), name, description: null, tags: [], createdTime: 1_000, lastUpdatedTime: 2_000 };
}

export function makeAsset(externalId: string, overrides: Partial<CdfAsset> = {}): CdfAsset {
  return {
    ...common(externalId, `Asset ${externalId}`),
    parent: null,
    root: null,
    path: [],
    assetClass: null,
    type: null,
    sourceId: null,
    ...overrides,
  };
}

export function makeTimeSeries(externalId: string, overrides: Partial<CdfTimeSeries> = {}): CdfTimeSeries {
  return {
    ...common(externalId, `TS ${externalId}`),
    assets: [],
    valueType: 'numeric',
    isStep: false,
    unit: null,
    sourceUnit: null,
    sourceId: null,
    ...overrides,
  };
}

export function makeActivity(externalId: string, overrides: Partial<CdfActivity> = {}): CdfActivity {
  return {
    ...common(externalId, `Activity ${externalId}`),
    assets: [],
    timeSeries: [],
    startTime: null,
    endTime: null,
    scheduledStartTime: null,
    scheduledEndTime: null,
    sourceId: null,
    ...overrides,
  };
}

export function makeFile(externalId: string, overrides: Partial<CdfFile> = {}): CdfFile {
  return {
    ...common(externalId, `File ${externalId}`),
    assets: [],
    mimeType: null,
    directory: null,
    isUploaded: null,
    uploadedTime: null,
    category: null,
    sourceId: null,
    ...overrides,
  };
}
