import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TruncationNote } from './TruncationNote';

import { MAX_RELATED } from '@/cdf/RelatedService';

describe(TruncationNote.name, () => {
  it('renders nothing when every related item is shown', () => {
    // Act
    const { container } = render(<TruncationNote truncated={false} />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('tells the user that some related items are not shown, and how many are shown at most', () => {
    // Act
    render(<TruncationNote truncated />);

    // Assert
    expect(screen.getByText(`Some related items are not shown: each list holds at most ${MAX_RELATED}.`)).toBeInTheDocument();
  });
});
