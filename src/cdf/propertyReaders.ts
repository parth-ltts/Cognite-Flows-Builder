import type { NodeOrEdge, ViewReference } from '@cognite/sdk';

import type { InstanceRef } from './types';

export type PropertyBag = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Properties of `node` as returned for `view` (`properties[space]['View/version']`). */
export function getViewProperties(node: NodeOrEdge, view: ViewReference): PropertyBag {
  const bySpace: unknown = node.properties?.[view.space];
  if (!isRecord(bySpace)) return {};
  const props = bySpace[`${view.externalId}/${view.version}`];
  return isRecord(props) ? props : {};
}

export function readString(props: PropertyBag, key: string): string | null {
  const value = props[key];
  return typeof value === 'string' ? value : null;
}

export function readBoolean(props: PropertyBag, key: string): boolean | null {
  const value = props[key];
  return typeof value === 'boolean' ? value : null;
}

/** Timestamps arrive as ISO strings; returns epoch milliseconds, or null if absent/invalid. */
export function readTimestamp(props: PropertyBag, key: string): number | null {
  const value = props[key];
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function readStringArray(props: PropertyBag, key: string): string[] {
  const value = props[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function toRef(value: unknown): InstanceRef | null {
  if (!isRecord(value)) return null;
  const { space, externalId } = value;
  return typeof space === 'string' && typeof externalId === 'string' ? { space, externalId } : null;
}

export function readRef(props: PropertyBag, key: string): InstanceRef | null {
  return toRef(props[key]);
}

export function readRefArray(props: PropertyBag, key: string): InstanceRef[] {
  const value = props[key];
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const ref = toRef(item);
    return ref ? [ref] : [];
  });
}
