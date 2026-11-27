import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Timestamp } from './Timestamp';

const AT = Date.UTC(2024, 0, 2, 3, 4);

describe(Timestamp.name, () => {
  it('reads as the full UTC timestamp', () => {
    // Act
    const { container } = render(<Timestamp value={AT} />);

    // Assert
    expect(container.textContent).toBe('2024-01-02 03:04 UTC');
  });

  it('keeps the date and the time each on one line, so it can only wrap between them', () => {
    // Act
    const { container } = render(<Timestamp value={AT} />);

    // Assert
    const parts = [...container.querySelectorAll('span.whitespace-nowrap')].map((part) => part.textContent);
    expect(parts).toEqual(['2024-01-02', '03:04 UTC']);
  });

  it('shows a dash when there is no time', () => {
    // Act
    render(<Timestamp value={null} />);

    // Assert
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
