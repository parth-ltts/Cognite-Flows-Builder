import { describe, expect, it } from 'vitest';

import {
  getViewProperties,
  readBoolean,
  readRef,
  readRefArray,
  readString,
  readStringArray,
  readTimestamp,
} from './propertyReaders';
import { ASSET_VIEW, FILE_VIEW } from './views';

import { makeNode, ref } from '@/__mocks__/cdfNodes';

describe(getViewProperties.name, () => {
  it('returns the properties stored for the requested view', () => {
    // Arrange
    const node = makeNode(ASSET_VIEW, 'a1', { name: 'Pump' });

    // Act / Assert
    expect(getViewProperties(node, ASSET_VIEW)).toEqual({ name: 'Pump' });
  });

  it('returns an empty bag for a different view or version', () => {
    // Arrange
    const node = makeNode(ASSET_VIEW, 'a1', { name: 'Pump' });

    // Act / Assert
    expect(getViewProperties(node, FILE_VIEW)).toEqual({});
    expect(getViewProperties(node, { ...ASSET_VIEW, version: 'v2' })).toEqual({});
  });

  it('returns an empty bag when the node has no properties', () => {
    // Arrange
    const node = { ...makeNode(ASSET_VIEW, 'a1'), properties: undefined };

    // Act / Assert
    expect(getViewProperties(node, ASSET_VIEW)).toEqual({});
  });
});

describe(readString.name, () => {
  it('reads strings and rejects other types', () => {
    expect(readString({ k: 'v' }, 'k')).toBe('v');
    expect(readString({ k: 5 }, 'k')).toBeNull();
    expect(readString({}, 'k')).toBeNull();
  });
});

describe(readBoolean.name, () => {
  it('reads booleans and rejects other types', () => {
    expect(readBoolean({ k: false }, 'k')).toBe(false);
    expect(readBoolean({ k: 'true' }, 'k')).toBeNull();
    expect(readBoolean({}, 'k')).toBeNull();
  });
});

describe(readTimestamp.name, () => {
  it('parses ISO strings to epoch milliseconds', () => {
    expect(readTimestamp({ k: '2024-01-01T00:00:00.000Z' }, 'k')).toBe(Date.UTC(2024, 0, 1));
  });

  it('passes numbers through', () => {
    expect(readTimestamp({ k: 1_700_000_000_000 }, 'k')).toBe(1_700_000_000_000);
  });

  it('returns null for invalid dates, other types and missing values', () => {
    expect(readTimestamp({ k: 'not a date' }, 'k')).toBeNull();
    expect(readTimestamp({ k: true }, 'k')).toBeNull();
    expect(readTimestamp({}, 'k')).toBeNull();
  });
});

describe(readStringArray.name, () => {
  it('keeps only the strings of an array', () => {
    expect(readStringArray({ k: ['a', 1, 'b', null] }, 'k')).toEqual(['a', 'b']);
  });

  it('returns an empty array for non-arrays and missing values', () => {
    expect(readStringArray({ k: 'a' }, 'k')).toEqual([]);
    expect(readStringArray({}, 'k')).toEqual([]);
  });
});

describe(readRef.name, () => {
  it('reads a direct relation reference', () => {
    expect(readRef({ k: { space: 's', externalId: 'x' } }, 'k')).toEqual(ref('x', 's'));
  });

  it('rejects malformed references', () => {
    expect(readRef({ k: { space: 's' } }, 'k')).toBeNull();
    expect(readRef({ k: { space: 1, externalId: 'x' } }, 'k')).toBeNull();
    expect(readRef({ k: ['s', 'x'] }, 'k')).toBeNull();
    expect(readRef({ k: 'x' }, 'k')).toBeNull();
    expect(readRef({}, 'k')).toBeNull();
  });
});

describe(readRefArray.name, () => {
  it('reads a list of references and skips malformed entries', () => {
    // Arrange
    const props = { k: [ref('a'), { space: 1 }, null, ref('b')] };

    // Act / Assert
    expect(readRefArray(props, 'k')).toEqual([ref('a'), ref('b')]);
  });

  it('returns an empty array for non-arrays and missing values', () => {
    expect(readRefArray({ k: ref('a') }, 'k')).toEqual([]);
    expect(readRefArray({}, 'k')).toEqual([]);
  });
});
