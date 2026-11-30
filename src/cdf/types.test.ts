import { describe, expect, it } from 'vitest';

import { parseRefKey, refKey } from './types';

describe(refKey.name, () => {
  it('joins space and external ID with a colon', () => {
    expect(refKey({ space: 'sp', externalId: 'a1' })).toBe('sp:a1');
  });
});

describe(parseRefKey.name, () => {
  it('splits a key back into space and external ID', () => {
    expect(parseRefKey('sp:a1')).toEqual({ space: 'sp', externalId: 'a1' });
  });

  it('keeps colons that belong to the external ID', () => {
    expect(parseRefKey('sp:WMT:23-KA-9101')).toEqual({ space: 'sp', externalId: 'WMT:23-KA-9101' });
  });

  it('round-trips with refKey', () => {
    const ref = { space: 'cdf_cdm', externalId: 'pi:160269' };
    expect(parseRefKey(refKey(ref))).toEqual(ref);
  });

  it.each(['', 'nocolon', ':noSpace', 'noExternalId:'])('returns null for the malformed key "%s"', (key) => {
    expect(parseRefKey(key)).toBeNull();
  });
});
