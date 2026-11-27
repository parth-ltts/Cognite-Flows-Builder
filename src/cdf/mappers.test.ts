import { describe, expect, it } from 'vitest';

import { mapActivity, mapAsset, mapFile, mapTimeSeries } from './mappers';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

import { makeEdge, makeNode, ref } from '@/__mocks__/cdfNodes';

describe(mapAsset.name, () => {
  it('maps the CogniteAsset properties', () => {
    // Arrange
    const node = makeNode(ASSET_VIEW, 'pump-1', {
      name: 'Pump 1',
      description: 'Main pump',
      tags: ['rotating', 'critical'],
      parent: ref('plant'),
      root: ref('plant'),
      path: [ref('plant')],
      assetClass: ref('class-pump'),
      type: ref('type-pump'),
      sourceId: 'SRC-1',
    });

    // Act
    const asset = mapAsset(node);

    // Assert
    expect(asset).toEqual({
      ref: ref('pump-1'),
      key: 'sp.test:pump-1',
      name: 'Pump 1',
      description: 'Main pump',
      tags: ['rotating', 'critical'],
      createdTime: 1_000,
      lastUpdatedTime: 2_000,
      parent: ref('plant'),
      root: ref('plant'),
      path: [ref('plant')],
      assetClass: ref('class-pump'),
      type: ref('type-pump'),
      sourceId: 'SRC-1',
    });
  });

  it('uses null and empty defaults when properties are missing', () => {
    // Arrange
    const node = makeNode(ASSET_VIEW, 'bare');

    // Act
    const asset = mapAsset(node);

    // Assert
    expect(asset).toMatchObject({ name: null, description: null, tags: [], parent: null, path: [] });
  });

  it('ignores properties that belong to a different view', () => {
    // Arrange
    const node = makeNode(FILE_VIEW, 'wrong-view', { name: 'not an asset name' });

    // Act
    const asset = mapAsset(node);

    // Assert
    expect(asset?.name).toBeNull();
  });

  it('returns null for edges', () => {
    expect(mapAsset(makeEdge())).toBeNull();
  });
});

describe(mapTimeSeries.name, () => {
  it('maps the CogniteTimeSeries properties including asset relations', () => {
    // Arrange
    const node = makeNode(TIME_SERIES_VIEW, 'ts-1', {
      name: 'Pressure',
      type: 'numeric',
      isStep: true,
      unit: ref('bar', 'cdf_cdm_units'),
      sourceUnit: 'bar',
      assets: [ref('pump-1'), ref('pump-2')],
    });

    // Act
    const series = mapTimeSeries(node);

    // Assert
    expect(series).toMatchObject({
      key: 'sp.test:ts-1',
      name: 'Pressure',
      valueType: 'numeric',
      isStep: true,
      unit: ref('bar', 'cdf_cdm_units'),
      sourceUnit: 'bar',
      assets: [ref('pump-1'), ref('pump-2')],
    });
  });

  it('keeps the state value type of state time series', () => {
    // Arrange
    const node = makeNode(TIME_SERIES_VIEW, 'ts-state', { type: 'state' });

    // Act
    const series = mapTimeSeries(node);

    // Assert
    expect(series?.valueType).toBe('state');
  });

  it('drops an unknown value type and malformed asset references', () => {
    // Arrange
    const node = makeNode(TIME_SERIES_VIEW, 'ts-2', { type: 'weird', assets: [ref('ok'), { space: 1 }] });

    // Act
    const series = mapTimeSeries(node);

    // Assert
    expect(series?.valueType).toBeNull();
    expect(series?.assets).toEqual([ref('ok')]);
  });

  it('returns null for edges', () => {
    expect(mapTimeSeries(makeEdge())).toBeNull();
  });
});

describe(mapActivity.name, () => {
  it('maps relations to assets and time series and parses timestamps', () => {
    // Arrange
    const node = makeNode(ACTIVITY_VIEW, 'act-1', {
      name: 'Inspection',
      assets: [ref('pump-1')],
      timeSeries: [ref('ts-1')],
      startTime: '2024-01-01T00:00:00.000Z',
      endTime: '2024-01-02T00:00:00.000Z',
      scheduledStartTime: 'not a date',
    });

    // Act
    const activity = mapActivity(node);

    // Assert
    expect(activity).toMatchObject({
      key: 'sp.test:act-1',
      assets: [ref('pump-1')],
      timeSeries: [ref('ts-1')],
      startTime: Date.UTC(2024, 0, 1),
      endTime: Date.UTC(2024, 0, 2),
      scheduledStartTime: null,
      scheduledEndTime: null,
    });
  });

  it('returns null for edges', () => {
    expect(mapActivity(makeEdge())).toBeNull();
  });
});

describe(mapFile.name, () => {
  it('maps the CogniteFile properties', () => {
    // Arrange
    const node = makeNode(FILE_VIEW, 'file-1', {
      name: 'manual.pdf',
      mimeType: 'application/pdf',
      directory: '/manuals',
      isUploaded: true,
      uploadedTime: '2024-03-01T00:00:00.000Z',
      category: ref('cat-manual'),
      assets: [ref('pump-1')],
    });

    // Act
    const file = mapFile(node);

    // Assert
    expect(file).toMatchObject({
      key: 'sp.test:file-1',
      name: 'manual.pdf',
      mimeType: 'application/pdf',
      directory: '/manuals',
      isUploaded: true,
      uploadedTime: Date.UTC(2024, 2, 1),
      category: ref('cat-manual'),
      assets: [ref('pump-1')],
    });
  });

  it('returns null for edges', () => {
    expect(mapFile(makeEdge())).toBeNull();
  });
});
