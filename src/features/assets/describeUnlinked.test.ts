import { describe, expect, it } from 'vitest';

import { describeUnlinked } from './describeUnlinked';

describe(describeUnlinked.name, () => {
  it('says nothing when everything is linked to an asset', () => {
    expect(describeUnlinked({ timeSeries: 0, activities: 0, files: 0 })).toBeNull();
  });

  it('mentions only what is not linked, leaving out the zeros', () => {
    expect(describeUnlinked({ timeSeries: 0, activities: 0, files: 15 })).toBe('Not linked to any asset: 15 files.');
  });

  it('lists two kinds with "and"', () => {
    expect(describeUnlinked({ timeSeries: 5, activities: 0, files: 15 })).toBe('Not linked to any asset: 5 time series and 15 files.');
  });

  it('lists three kinds with commas and a final "and"', () => {
    expect(describeUnlinked({ timeSeries: 5, activities: 2, files: 15 })).toBe(
      'Not linked to any asset: 5 time series, 2 activities and 15 files.'
    );
  });

  it('uses the singular for one', () => {
    expect(describeUnlinked({ timeSeries: 1, activities: 1, files: 1 })).toBe(
      'Not linked to any asset: 1 time series, 1 activity and 1 file.'
    );
  });

  it('formats large counts with thousands separators', () => {
    expect(describeUnlinked({ timeSeries: 1234, activities: 0, files: 0 })).toBe('Not linked to any asset: 1,234 time series.');
  });
});
