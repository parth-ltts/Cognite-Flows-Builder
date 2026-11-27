import { describe, expect, it } from 'vitest';

import { linkDataset, type LinkedAsset } from './linkDataset';
import type { CdfDataset } from './types';

import { makeActivity, makeAsset, makeFile, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';

describe(linkDataset.name, () => {
  it('links time series to assets through CogniteTimeSeries.assets', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1'), makeAsset('a2')],
      timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] }), makeTimeSeries('ts2', { assets: [ref('a1'), ref('a2')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(idsOf(linked.assets[0]?.timeSeries)).toEqual(['ts1', 'ts2']);
    expect(idsOf(linked.assets[1]?.timeSeries)).toEqual(['ts2']);
    expect(linked.timeSeries[1]?.assets.map((asset) => asset.ref.externalId)).toEqual(['a1', 'a2']);
  });

  it('links activities to assets directly and to time series through CogniteActivity.timeSeries', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1')],
      timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] })],
      activities: [makeActivity('act-direct', { assets: [ref('a1')] }), makeActivity('act-ts', { timeSeries: [ref('ts1')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(idsOf(linked.assets[0]?.activities)).toEqual(['act-direct', 'act-ts']);
    expect(idsOf(linked.timeSeries[0]?.activities)).toEqual(['act-ts']);
    const viaTimeSeries = linked.activities[1];
    expect(viaTimeSeries?.assets.map((asset) => asset.ref.externalId)).toEqual(['a1']);
    expect(viaTimeSeries?.timeSeries.map((series) => series.ref.externalId)).toEqual(['ts1']);
  });

  it('does not duplicate an activity that reaches an asset both directly and through a time series', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1')],
      timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] })],
      activities: [makeActivity('act', { assets: [ref('a1')], timeSeries: [ref('ts1')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(idsOf(linked.assets[0]?.activities)).toEqual(['act']);
    expect(linked.activities[0]?.assets).toHaveLength(1);
  });

  it('links files to assets and derives files for time series and activities from their assets', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1'), makeAsset('a2')],
      timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] })],
      activities: [makeActivity('act1', { assets: [ref('a2')] })],
      files: [makeFile('f1', { assets: [ref('a1')] }), makeFile('f2', { assets: [ref('a2')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(idsOf(linked.assets[0]?.files)).toEqual(['f1']);
    expect(idsOf(linked.timeSeries[0]?.files)).toEqual(['f1']);
    expect(idsOf(linked.activities[0]?.files)).toEqual(['f2']);
  });

  it('keeps every fetched item in the totals and counts items that match no asset as unlinked', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1')],
      timeSeries: [makeTimeSeries('ts-linked', { assets: [ref('a1')] }), makeTimeSeries('ts-orphan'), makeTimeSeries('ts-dangling', { assets: [ref('missing')] })],
      activities: [makeActivity('act-orphan')],
      files: [makeFile('f-orphan'), makeFile('f-linked', { assets: [ref('a1')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(linked.totals).toEqual({ assets: 1, timeSeries: 3, activities: 1, files: 2 });
    expect(linked.unlinked).toEqual({ timeSeries: 2, activities: 1, files: 1 });
    expect(linked.timeSeries).toHaveLength(3);
    expect(linked.files).toHaveLength(2);
  });

  it('distinguishes instances with the same external ID in different spaces', () => {
    // Arrange
    const dataset = makeDataset({
      assets: [makeAsset('a1', { ref: ref('a1', 'spaceA'), key: 'spaceA:a1' }), makeAsset('a1', { ref: ref('a1', 'spaceB'), key: 'spaceB:a1' })],
      timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1', 'spaceB')] })],
    });

    // Act
    const linked = linkDataset(dataset);

    // Assert
    expect(linked.assets[0]?.timeSeries).toHaveLength(0);
    expect(linked.assets[1]?.timeSeries).toHaveLength(1);
  });

  it('returns empty collections for an empty dataset', () => {
    // Act
    const linked = linkDataset(makeDataset({}));

    // Assert
    expect(linked.assets).toEqual([]);
    expect(linked.totals).toEqual({ assets: 0, timeSeries: 0, activities: 0, files: 0 });
  });
});

function makeDataset(partial: Partial<CdfDataset>): CdfDataset {
  return { assets: [], timeSeries: [], activities: [], files: [], ...partial };
}

function idsOf(items: LinkedAsset['timeSeries'] | LinkedAsset['activities'] | LinkedAsset['files'] | undefined): string[] {
  return (items ?? []).map((item) => item.ref.externalId);
}
