import { describe, expect, it } from 'vitest';

import { truncate } from './truncate';

describe(truncate.name, () => {
  it('keeps everything when the list is within the limit', () => {
    // Arrange
    const items = [1, 2, 3];

    // Act
    const result = truncate(items, 3);

    // Assert
    expect(result).toEqual({ items: [1, 2, 3], hidden: 0 });
  });

  it('keeps the first items and counts the hidden ones when over the limit', () => {
    // Act
    const result = truncate([1, 2, 3, 4, 5], 2);

    // Assert
    expect(result).toEqual({ items: [1, 2], hidden: 3 });
  });

  it('handles an empty list', () => {
    expect(truncate([], 5)).toEqual({ items: [], hidden: 0 });
  });

  it('does not modify the input', () => {
    // Arrange
    const items = [1, 2, 3];

    // Act
    truncate(items, 1);

    // Assert
    expect(items).toEqual([1, 2, 3]);
  });
});
