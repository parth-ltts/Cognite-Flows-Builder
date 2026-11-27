import type { NodeOrEdge, ViewReference } from '@cognite/sdk';

import {
  getViewProperties,
  readBoolean,
  readRef,
  readRefArray,
  readString,
  readStringArray,
  readTimestamp,
  type PropertyBag,
} from './propertyReaders';
import { refKey, type CdfActivity, type CdfAsset, type CdfFile, type CdfTimeSeries, type InstanceRef } from './types';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

type NodeContext = { ref: InstanceRef; props: PropertyBag; createdTime: number; lastUpdatedTime: number };

function readNode(node: NodeOrEdge, view: ViewReference): NodeContext | null {
  if (node.instanceType !== 'node') return null;
  return {
    ref: { space: node.space, externalId: node.externalId },
    props: getViewProperties(node, view),
    createdTime: node.createdTime,
    lastUpdatedTime: node.lastUpdatedTime,
  };
}

function commonFields({ ref, props, createdTime, lastUpdatedTime }: NodeContext) {
  return {
    ref,
    key: refKey(ref),
    name: readString(props, 'name'),
    description: readString(props, 'description'),
    tags: readStringArray(props, 'tags'),
    createdTime,
    lastUpdatedTime,
  };
}

export function mapAsset(node: NodeOrEdge): CdfAsset | null {
  const ctx = readNode(node, ASSET_VIEW);
  if (!ctx) return null;
  const { props } = ctx;
  return {
    ...commonFields(ctx),
    parent: readRef(props, 'parent'),
    root: readRef(props, 'root'),
    path: readRefArray(props, 'path'),
    assetClass: readRef(props, 'assetClass'),
    type: readRef(props, 'type'),
    sourceId: readString(props, 'sourceId'),
  };
}

export function mapTimeSeries(node: NodeOrEdge): CdfTimeSeries | null {
  const ctx = readNode(node, TIME_SERIES_VIEW);
  if (!ctx) return null;
  const { props } = ctx;
  const valueType = readString(props, 'type');
  return {
    ...commonFields(ctx),
    assets: readRefArray(props, 'assets'),
    valueType: valueType === 'numeric' || valueType === 'string' || valueType === 'state' ? valueType : null,
    isStep: readBoolean(props, 'isStep'),
    unit: readRef(props, 'unit'),
    sourceUnit: readString(props, 'sourceUnit'),
    sourceId: readString(props, 'sourceId'),
  };
}

export function mapActivity(node: NodeOrEdge): CdfActivity | null {
  const ctx = readNode(node, ACTIVITY_VIEW);
  if (!ctx) return null;
  const { props } = ctx;
  return {
    ...commonFields(ctx),
    assets: readRefArray(props, 'assets'),
    timeSeries: readRefArray(props, 'timeSeries'),
    startTime: readTimestamp(props, 'startTime'),
    endTime: readTimestamp(props, 'endTime'),
    scheduledStartTime: readTimestamp(props, 'scheduledStartTime'),
    scheduledEndTime: readTimestamp(props, 'scheduledEndTime'),
    sourceId: readString(props, 'sourceId'),
  };
}

export function mapFile(node: NodeOrEdge): CdfFile | null {
  const ctx = readNode(node, FILE_VIEW);
  if (!ctx) return null;
  const { props } = ctx;
  return {
    ...commonFields(ctx),
    assets: readRefArray(props, 'assets'),
    mimeType: readString(props, 'mimeType'),
    directory: readString(props, 'directory'),
    isUploaded: readBoolean(props, 'isUploaded'),
    uploadedTime: readTimestamp(props, 'uploadedTime'),
    category: readRef(props, 'category'),
    sourceId: readString(props, 'sourceId'),
  };
}
